import React,{useState,useEffect} from 'react';
import {collection,doc,onSnapshot,serverTimestamp,writeBatch} from 'firebase/firestore';
import {db} from './firebase.js';
import {defaults,parseProfile,toForm} from './employee.js';

export default function Employees({roster,rosterState,currentUid}){
 const [advanced,Advanced]=useState(false); const [profiles,S]=useState({}),[state,State]=useState('loading'),[search,Q]=useState(''),[filter,F]=useState('all'),[edit,Edit]=useState(null),[form,Form]=useState(defaults),[uid,Uid]=useState(''),[busy,Busy]=useState(false),[notice,N]=useState('');
 useEffect(()=>{let alive=true;const stop=onSnapshot(collection(db,'employeeProfiles'),{includeMetadataChanges:true},snap=>{if(!alive)return;if(snap.metadata.fromCache){S({});State('loading');return;}S(Object.fromEntries(snap.docs.map(d=>[d.id,d.data()])));State('ready');},()=>{if(alive){S({});State('error')}});return()=>{alive=false;stop()};},[]);
 const members=roster.map(m=>({...m,profile:profiles[m.id]}));
 const shown=members.filter(m=>(filter==='all'||(filter==='active'?m.active:!m.active))&&[m.displayName,m.profile?.jobTitle,m.profile?.email,m.email].join(' ').toLowerCase().includes(search.toLowerCase()));
 const selected=members.find(m=>m.id===edit);
 const protectedRole=selected?.role==='admin'||edit===currentUid;
 function begin(m){Advanced(false);N('');Edit(m?m.id:'new');Uid(m?m.id:'');Form(m?toForm(m.profile,m):{...defaults});}
 function field(k,v){Form(f=>({...f,[k]:v}));}
 async function save(e){e.preventDefault();if(busy||edit==='new')return;N('');Busy(true);try{
  if(state!=='ready'||rosterState!=='ready')throw Error('Directory must be connected before saving.');
  const id=uid.trim();if(!/^[A-Za-z0-9_-]{1,128}$/.test(id))throw Error('Enter the Firebase Authentication user UID.');
  if(edit==='new'&&members.some(m=>m.id===id))throw Error('This account already exists in the directory.');
  if(edit==='new'&&id===currentUid)throw Error('Use your existing administrator profile.');
  const profile=parseProfile(form);const batch=writeBatch(db);
  if(!protectedRole){batch.set(doc(db,'users',id),{displayName:profile.displayName,email:profile.email,role:form.role,active:form.status==='separated'?false:form.active,updatedAt:serverTimestamp()});}
  batch.set(doc(db,'employeeProfiles',id),{...profile,updatedAt:serverTimestamp(),updatedBy:currentUid});
  await batch.commit();N('Employee profile saved.');Edit(null);
 }catch(err){N(err.code==='permission-denied'?'Save blocked. Publish Stage 1 Firestore rules or check your permissions.':err.code?'Could not save. Check your connection and try again.':err.message);}finally{Busy(false);}}
 return <><p className="eyebrow">STAGE 1 · EMPLOYEE MANAGEMENT</p><h1>Employees</h1>
 <div className="cards employee-stats">{[['Team members',members.length],['Active access',members.filter(m=>m.active).length],['Inactive access',members.filter(m=>!m.active).length]].map(([label,n])=><div className="metric" key={label}><span className="metric-label">{label}</span><strong>{rosterState==='ready'?n:'—'}</strong></div>)}</div>
 <p role="status">{notice}</p>
 {state==='error'&&<p className="warning">Employee profiles are unavailable. Stage 1 Firestore rules may not have been published.</p>}
 {edit!==null?<section><h2>{edit==='new'?'Add employee':'Edit employee'}</h2><p className="muted">{edit==='new'?'Enter the employee’s basic details. Direct login creation requires the secure account service, which is not connected yet.':'Update the employee’s details.'}</p>
 <form onSubmit={save}><fieldset disabled={busy} className="employee-fields">
 
 <label>Full name<input required maxLength={120} value={form.displayName} onChange={e=>field('displayName',e.target.value)}/></label>
 <label>Work email<input required type="email" maxLength={254} value={form.email} onChange={e=>field('email',e.target.value)}/></label>
 <label>Job title<input maxLength={120} placeholder="e.g. Account representative" value={form.jobTitle} onChange={e=>field('jobTitle',e.target.value)}/></label>
 <div className="employee-grid"><label>Employment type<select value={form.employmentType} onChange={e=>field('employmentType',e.target.value)}><option value="full-time">Full-time</option><option value="part-time">Part-time</option><option value="other">Other</option></select></label>
 <label>Start date<input type="date" required value={form.startDate} onChange={e=>field('startDate',e.target.value)}/></label></div><label>Hourly base pay ($) — optional<input type="number" min="0" max="10000" step=".01" value={form.hourlyPay} onChange={e=>field('hourlyPay',e.target.value)}/></label><div className="employee-summary"><strong>{form.weeklyHours} hrs/week · {form.workdays} days</strong><small>Default work schedule</small></div><button type="button" className="row employee-advanced" aria-expanded={advanced} onClick={()=>Advanced(!advanced)}><span><strong>Additional settings</strong><small>Schedule, status and permissions</small></span><span className="chevron">{advanced?'−':'+'}</span></button><div hidden={!advanced}><label>End date (optional)<input type="date" value={form.endDate} onChange={e=>field('endDate',e.target.value)}/></label>
 <label>Employment status<select value={form.status} onChange={e=>field('status',e.target.value)}><option value="active">Active</option><option value="leave">On leave</option><option value="separated">Separated</option></select></label>
 <h2>Schedule &amp; base pay</h2><div className="employee-grid"><label>Weekly hours<input type="number" required min="0" max="168" step="0.25" value={form.weeklyHours} onChange={e=>field('weeklyHours',e.target.value)}/></label><label>Workdays per week<input type="number" required min="1" max="7" step="1" value={form.workdays} onChange={e=>field('workdays',e.target.value)}/></label></div>
 <div className="result"><p>Scheduled hours per day: {Number(form.workdays)>0?(Number(form.weeklyHours)/Number(form.workdays)).toFixed(2):'—'}<br/>Annual scheduled hours: {(Number(form.weeklyHours)*52).toLocaleString('en-US')}</p></div>
 <p className="muted">Effective-dated contracts and commission plans will be developed separately.</p>
 <h2>App access</h2>{protectedRole?<p>Administrator role and access are protected from editing here.</p>:<><label>Role<select value={form.role} onChange={e=>field('role',e.target.value)}><option value="employee">Employee</option><option value="manager">Manager</option></select></label><label className="employee-check"><input type="checkbox" checked={form.active&&form.status!=='separated'} disabled={form.status==='separated'} onChange={e=>field('active',e.target.checked)}/> Allow workspace access</label><p className="muted">Managers have standard employee access until manager permissions are implemented. Separation disables workspace access; it does not delete the account.</p></>}
 </div>{edit==='new'&&<p className="warning">Account creation is not connected. No Firebase UID is needed for the new onboarding workflow, but saving a new employee is unavailable until the account service is enabled.</p>}<div className="employee-actions"><button disabled={edit==='new'||state!=='ready'||rosterState!=='ready'}>{busy?'Saving…':edit==='new'?'Create employee':'Save changes'}</button><button type="button" className="quiet" onClick={()=>{Edit(null);N('')}}>Cancel</button></div></fieldset></form></section>:<section><div className="employee-heading"><h2>Team directory</h2><button disabled={state!=='ready'||rosterState!=='ready'} onClick={()=>begin(null)}>+ Add employee</button></div><label>Search<input type="search" placeholder="Name, title or email" value={search} onChange={e=>Q(e.target.value)}/></label><div className="segments">{['all','active','inactive'].map(x=><button key={x} aria-pressed={filter===x} onClick={()=>F(x)}>{x}</button>)}</div><p className="muted">{rosterState==='ready'?shown.length+' matching member(s)':'Loading directory…'}</p>{shown.map(m=><button className="row" key={m.id} onClick={()=>begin(m)}><span className="tile-icon">{m.displayName.slice(0,1).toUpperCase()}</span><span><strong>{m.displayName}</strong><small>{m.profile?.jobTitle||m.role} · {m.active?'Access active':'Access inactive'}</small><small>{m.profile?m.profile.weeklyMinutes/60+' hrs/week · '+m.profile.status:'Profile not completed'}</small></span><span className="chevron">›</span></button>)}</section>}
 <article><h2>Recommended agency defaults</h2><p>37.5 hours per week · 5 workdays · 7.5 hours per day · 1,950 scheduled hours annually. Individual profiles can override these defaults. No employee wage has been assumed.</p></article></>;
}
