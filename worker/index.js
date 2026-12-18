import {cleanContact} from '../src/agency-tools.js';
import {day} from '../src/workspace-core.js';
import {parseProfile} from '../src/employee.js';
import {empty,apply,employeeView} from '../src/workspace-core.js';
const project='sandy-cox-app';
const api='https://identitytoolkit.googleapis.com/v1/projects/'+project;
const root='projects/'+project+'/databases/(default)/documents';
const fs='https://firestore.googleapis.com/v1/'+root;
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
class Fault extends Error{constructor(status,message){super(message);this.status=status}}
const b64=a=>btoa(String.fromCharCode(...a)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const enc=s=>b64(new TextEncoder().encode(s));
async function access(env){
 let a;try{a=JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);if(a.project_id!==project||!a.client_email||!a.private_key)throw Error();}catch{throw new Fault(503,'Account service credential is not configured correctly.')}
 const now=Math.floor(Date.now()/1000), head=enc(JSON.stringify({alg:'RS256',typ:'JWT'})),claims=enc(JSON.stringify({iss:a.client_email,scope:'https://www.googleapis.com/auth/cloud-platform',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+300}));
 const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(a.private_key.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
 const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,new TextEncoder().encode(head+'.'+claims));
 const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:head+'.'+claims+'.'+b64(new Uint8Array(sig))})});
 if(!r.ok)throw new Fault(503,'Account service authorization failed.');return (await r.json()).access_token;
}
async function call(url,token,body,method='POST'){const r=await fetch(url,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});return {ok:r.ok,status:r.status,data:await r.json().catch(()=>({}))}}
export async function authorize(request,env,adminOnly=true){
 const match=/^Bearer ([^\s]+)$/.exec(request.headers.get('Authorization')||'');if(!match)throw new Fault(401,'Sign in again.');
 const token=await access(env);
 const lookup=await call(api+'/accounts:lookup',token,{idToken:match[1]});
 const u=lookup.data.users?.[0];if(!lookup.ok||!u?.localId||u.disabled)throw new Fault(401,'Sign in again.');
 const role=await call(fs+'/users/'+encodeURIComponent(u.localId),token,undefined,'GET');
 const memberRole=role.data.fields?.role?.stringValue;
 if(!role.ok||!['admin','employee','manager'].includes(memberRole)||role.data.fields?.active?.booleanValue!==true||(adminOnly&&memberRole!=='admin'))throw new Fault(403,'Active authorized membership required.');
 return {token,uid:u.localId,role:memberRole,adminVersion:role.data.updateTime};
}
const value=x=>x===null?{nullValue:null}:typeof x==='boolean'?{booleanValue:x}:typeof x==='number'?{integerValue:String(x)}:{stringValue:x};
const fields=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,value(v)]));
export function validateNew(form){if(!form||!['employee','manager'].includes(form.role)||typeof form.active!=='boolean')throw new Fault(400,'Invalid employee access settings.');try{return parseProfile(form)}catch(e){throw new Fault(400,e.message)}}
async function create(request,env){
 const {token,uid,adminVersion}=await authorize(request,env);
 let form;try{form=await request.json()}catch{throw new Fault(400,'Invalid employee details.')}
 const p=validateNew(form);p.email=p.email.toLowerCase();
 let contact;try{if(form.contact)contact=cleanContact(form.contact,day(Date.now()))}catch(e){throw new Fault(400,e.message)}
 const password=crypto.randomUUID()+crypto.randomUUID()+'Aa9!';
 const created=await call(api+'/accounts',token,{email:p.email,password,displayName:p.displayName,emailVerified:false});
 if(!created.ok){if(created.data.error?.message?.includes('EMAIL_EXISTS'))throw new Fault(409,'A sign-in account already exists for this email. Contact your administrator before retrying.');throw new Fault(502,'Could not create the sign-in account.')}
 const id=created.data.localId;if(!id)throw new Fault(502,'Account creation did not return an identifier.');
 const member={displayName:p.displayName,email:p.email,role:form.role,active:form.active&&p.status!=='separated'};
 const make=(path,obj)=>({update:{name:root+'/'+path,fields:fields(obj)},currentDocument:{exists:false},updateTransforms:[{fieldPath:'updatedAt',setToServerValue:'REQUEST_TIME'}]});
 const writes=[{verify:root+'/users/'+uid,currentDocument:{updateTime:adminVersion}},make('users/'+id,member),make('employeeProfiles/'+id,{...p,updatedBy:uid})];
 if(contact)writes.push(make('workspaceLedgers/'+id,{payload:JSON.stringify({...empty(),contact})}));
 let commit;
 try{commit=await call('https://firestore.googleapis.com/v1/projects/'+project+'/databases/(default)/documents:commit',token,{writes});}catch{throw new Fault(503,'Account created but record save could not be confirmed. Contact support before retrying.')}
 if(!commit.ok){if(commit.status>=500)throw new Fault(503,'Record save could not be confirmed. Contact support before retrying.');const removed=await call(api+'/accounts:delete',token,{localId:id}).catch(()=>null);throw new Fault(502,removed?.ok?'Employee record could not be saved. Account creation was rolled back.':'Employee record could not be saved. Contact support before retrying.');}
 return json({uid:id,email:p.email},201);
}
async function workspace(request,env,url){
 const actor=await authorize(request,env,false),target=url.searchParams.get('uid')||actor.uid;
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(target)||(target!==actor.uid&&actor.role!=='admin'))throw new Fault(403,'Access denied.');
 const path='workspaceLedgers/'+target;
 const member=target===actor.uid?null:await call(fs+'/users/'+target,actor.token,undefined,'GET');
 if(member&&!member.ok)throw new Fault(404,'Employee not found.');
 const record=await call(fs+'/'+path,actor.token,undefined,'GET');
 if(!record.ok&&record.status!==404)throw new Fault(503,'Could not load workspace.');
 const state=record.ok?JSON.parse(record.data.fields.payload.stringValue):empty();
 const profile=await call(fs+'/employeeProfiles/'+target,actor.token,undefined,'GET');
 const hourlyCents=profile.ok?Number(profile.data.fields?.hourlyCents?.integerValue??NaN):null;
 const profileFields=profile.ok?profile.data.fields||{}:{};const basic=Object.fromEntries(['displayName','email','jobTitle','startDate','endDate','employmentType','status','weeklyMinutes','workdays','hourlyCents'].filter(k=>profileFields[k]).map(k=>[k,profileFields[k].stringValue??(profileFields[k].integerValue==null?null:Number(profileFields[k].integerValue))]));
 const view=s=>({profile:basic,state:actor.role==='admin'?s:employeeView(s),profileHourlyCents:Number.isFinite(hourlyCents)?hourlyCents:null});
 if(request.method==='GET')return json(view(state));
 if(request.method!=='POST')return json({error:'Method not allowed.'},405);
 if(request.headers.get('Origin')!==url.origin)throw new Fault(403,'Invalid origin.');
 const raw=await request.text();if(raw.length>16000)throw new Fault(413,'Request too large.');
 let action;try{action=JSON.parse(raw)}catch{throw new Fault(400,'Invalid request.')}
 if(!action||!action.type)throw new Fault(400,'Invalid operation.');
 if(action.type==='agentMetrics'&&(actor.role!=='admin'||target!==actor.uid))throw new Fault(403,'Agent metrics require your administrator account.');
 if(target!==actor.uid&&['clockIn','clockOut','requestPto','cancelPto','sale'].includes(action.type))throw new Fault(403,'Employees must submit their own records.');
 let updated;try{updated=apply(state,action,actor,Date.now(),crypto.randomUUID())}catch(e){throw new Fault(400,e.message)}
 const payload=JSON.stringify(updated);
 if(new TextEncoder().encode(payload).length>750000)throw new Fault(409,'Record storage limit reached. Contact support for archival before adding records.');
 const writes=[{verify:root+'/users/'+actor.uid,currentDocument:{updateTime:actor.adminVersion}},{update:{name:root+'/'+path,fields:{payload:{stringValue:payload}}},currentDocument:record.ok?{updateTime:record.data.updateTime}:{exists:false}}];
 if(member)writes.unshift({verify:root+'/users/'+target,currentDocument:{updateTime:member.data.updateTime}});
 const result=await call(fs+':commit',actor.token,{writes});
 if(!result.ok)throw new Fault(result.status===409||result.status===400?409:503,'Record could not be saved. Refresh before retrying.');
 return json(view(updated));
}
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(url.pathname==='/api/health'&&request.method==='GET')return json({status:'ok',runtime:true});
 if(url.pathname==='/api/workspace'){
  try{return await workspace(request,env,url)}catch(e){return json({error:e instanceof Fault?e.message:'Workspace service unavailable.'},e instanceof Fault?e.status:503)}
 }
 if(url.pathname==='/api/employees'&&request.method==='POST'){
  if(request.headers.get('Origin')!==url.origin)return json({error:'Invalid origin.'},403);
  try{return await create(request,env)}catch(e){return json({error:e instanceof Fault?e.message:'Account service unavailable.'},e instanceof Fault?e.status:503)}
 }
 if(url.pathname.startsWith('/api/'))return json({error:'Not found'},404);
 return env.ASSETS.fetch(request);
}};
