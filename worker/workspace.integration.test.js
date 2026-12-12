import {test} from 'node:test';import assert from 'node:assert/strict';import {generateKeyPairSync} from 'node:crypto';import worker from './index.js';import {empty} from '../src/workspace-core.js';
const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const env={FIREBASE_SERVICE_ACCOUNT:JSON.stringify({project_id:'sandy-cox-app',client_email:'test@example.invalid',private_key:privateKey.export({format:'pem',type:'pkcs8'})})};
const origin='https://example.invalid',root='projects/sandy-cox-app/databases/(default)/documents';
const response=(x,status=200)=>Response.json(x,{status});
test('worker integration: authenticated administrator writes, employee redaction, authorization and conflict handling',async t=>{
 let saved=null,version=0,forceConflict=false;const writes=[];const users={admin:{role:'admin',active:true},emp:{role:'employee',active:true},inactive:{role:'employee',active:false}};
 t.mock.method(globalThis,'fetch',async(url,init={})=>{
   url=String(url);const method=init.method||'GET';
   if(url==='https://oauth2.googleapis.com/token')return response({access_token:'test-access'});
   if(url.endsWith('/accounts:lookup')){const {idToken}=JSON.parse(init.body);return users[idToken]?response({users:[{localId:idToken,disabled:false}]}):response({error:{message:'INVALID_ID_TOKEN'}},400)}
   if(url.includes('/documents/users/')){const uid=url.split('/').at(-1),u=users[uid];return u?response({updateTime:'2026-01-01T00:00:00.000Z',fields:{role:{stringValue:u.role},active:{booleanValue:u.active}}}):response({},404)}
   if(url.includes('/documents/employeeProfiles/'))return response({fields:{hourlyCents:{integerValue:'2000'}}});
   if(url.endsWith('/documents/workspaceLedgers/emp')&&method==='GET')return saved?response({fields:{payload:{stringValue:JSON.stringify(saved)}},updateTime:'version'+version}):response({},404);
   if(url.endsWith('/documents:commit')){const body=JSON.parse(init.body);writes.push(body.writes);if(forceConflict)return response({},409);const update=body.writes.find(x=>x.update);assert.equal(update.update.name,root+'/workspaceLedgers/emp');assert.ok(body.writes.some(x=>x.verify===root+'/users/admin')||body.writes.some(x=>x.verify===root+'/users/emp'));assert.deepEqual(update.currentDocument,saved?{updateTime:'version'+version}:{exists:false});saved=JSON.parse(update.update.fields.payload.stringValue);version++;return response({writeResults:[]})}
   throw Error('Unexpected request '+url);
 });
 const request=(uid,target='emp',action=null,source=origin)=>worker.fetch(new Request(origin+'/api/workspace?uid='+target,{method:action?'POST':'GET',headers:{Authorization:'Bearer '+uid,...(action?{Origin:source,'Content-Type':'application/json'}:{})},...(action?{body:JSON.stringify(action)}:{})}),env);
 assert.equal((await request('fake')).status,401);
 assert.equal((await request('inactive','inactive')).status,403);
 assert.equal((await request('emp','admin')).status,403);
 assert.equal((await request('emp','emp',{type:'plan'})).status,400);
 assert.equal((await request('admin','emp',{type:'plan'},'https://evil.invalid')).status,403);
 const p=await request('admin','emp',{type:'plan',effective:'2020-01-01',hourlyCents:2000,burdenBps:1000,rates:{Auto:200},agency:{Auto:600}});
 assert.equal(p.status,200);assert.equal((await p.json()).state.plans[0].agency.Auto,600);
 assert.equal(writes[0].length,3);
 const emp=await request('emp');assert.equal(emp.status,200);const redacted=(await emp.json()).state;assert.equal(redacted.plans[0].agency,undefined);assert.equal(redacted.plans[0].burdenBps,undefined);assert.deepEqual(redacted.audit,[]);
 assert.equal((await request('admin','emp',{type:'clockIn'})).status,403);
 const clock=await request('emp','emp',{type:'clockIn'});assert.equal(clock.status,200);assert.equal((await clock.json()).state.shifts[0].status,'open');
 forceConflict=true;assert.equal((await request('admin','emp',{type:'allowance',year:'2026',minutes:600})).status,409);assert.equal(saved.allowances['2026'],undefined);
});
