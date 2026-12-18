import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail} from 'firebase/auth';
import {doc,collection,onSnapshot} from 'firebase/firestore';
import {auth,configured,db} from './firebase.js';
import {membershipStatus} from './membership.js';
import {commission,monthlyEquivalent} from './calc.js';
import Employees from './Employees.jsx';
import Workspace from './Workspace.jsx';
import {EmployeeHome,AdminHome,ProfileDetails} from './AgencyUI.jsx';
import './style.css';

const employeeTabs=[['Home','Home','Home'],['Time','Time','Time'],['Sales','Sales','Sales'],['Earnings','Pay','Earnings'],['Account','Profile','Account']];
const adminTabs=[['Home','Dashboard','Home'],['Admin','Team','Account'],['Production','Production','Sales'],['Compensation','Compensation','Earnings'],['Payroll','Payroll','Time']];
const paths={Home:'M3 10 12 3l9 7v10H15v-7H9v7H3Z',PTO:'M7 3v4m10-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2ZM8 15l3 3 5-5',Time:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l4 2',Sales:'M3 20h18M5 16l5-5 4 3 7-9m-6 0h6v6',Earnings:'M12 2v20m5-15H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H7',More:'M5 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm7 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm7 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z',Calculator:'M6 2h12v20H6ZM9 6h6M9 11h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1',Account:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21v-2a8 8 0 0 1 16 0v2',Admin:'M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6Z'};
function Icon({name}){return <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]||paths.More}/></svg>}
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
const modules={PTO:['Time off','Available balance','Request history','Request time off'],Time:['Time clock','Current shift','Weekly timesheet','Clock in / out'],Sales:['Production','Monthly premium','Sales history','Add a sale'],Earnings:['Your earnings','Estimated commission','Pay history','View earnings']};
function App(){
 const [user,U]=useState(null),[ready,R]=useState(!configured),[email,E]=useState(''),[password,P]=useState(''),[notice,N]=useState(''),[tab,T]=useState('Home'),[premium,A]=useState('200'),[freq,F]=useState('12'),[rate,B]=useState(''),[mode,M]=useState('percent'),[theme,S]=useState(()=>{try{return localStorage.getItem('sc-theme')||'system'}catch{return 'system'}});
 const [ops,Ops]=useState({view:'Time',uid:null,seq:0});
 const [passwordBusy,SetPasswordBusy]=useState(false);
 async function requestPassword(){const address=email.trim();if(!/^\S+@\S+\.\S+$/.test(address)){N('Enter your work email first.');return;}if(passwordBusy)return;SetPasswordBusy(true);N('');try{await sendPasswordResetEmail(auth,address);N('If your account is eligible, check your inbox and spam for a secure password setup link.');}catch(e){N(['auth/user-not-found','auth/invalid-credential'].includes(e.code)?'If your account is eligible, check your inbox and spam for a secure password setup link.':e.code==='auth/too-many-requests'?'Too many requests. Try again later.':'Unable to request a password link. Check your connection and try again.');}finally{SetPasswordBusy(false);}}
 const [member,SetMember]=useState(null),[memberState,SetMemberState]=useState('loading');
 const [roster,SetRoster]=useState([]),[rosterState,SetRosterState]=useState('idle');
 useEffect(()=>auth?onAuthStateChanged(auth,u=>{SetMember(null);SetMemberState(u?'loading':'signedout');SetRoster([]);SetRosterState('idle');U(u);R(true);T(u?'Home':'Account')}):undefined,[]);
 useEffect(()=>{
   if(!user||!db)return;
   let alive=true;
   const stop=onSnapshot(doc(db,'users',user.uid),{includeMetadataChanges:true},snap=>{
     if(!alive)return;
     if(snap.metadata.fromCache){SetMember(null);SetMemberState('loading');return;}
     const data=snap.exists()?snap.data():null;
     const status=membershipStatus(data);
     SetMember(status==='active'?{uid:user.uid,role:data.role,displayName:typeof data.displayName==='string'?data.displayName:'Employee'}:null);
     SetMemberState(status);
   },()=>{if(alive){SetMember(null);SetMemberState('error')}});
   return ()=>{alive=false;stop()};
 },[user]);
 const currentMember=member?.uid===user?.uid&&memberState==='active'?member:null;
 const isAdmin=currentMember?.role==='admin';
 useEffect(()=>{
   SetRoster([]);SetRosterState('idle');
   if(!isAdmin||!db)return;
   let alive=true;SetRosterState('loading');
   const stop=onSnapshot(collection(db,'users'),{includeMetadataChanges:true},snap=>{
     if(!alive)return;
     if(snap.metadata.fromCache){SetRoster([]);SetRosterState('loading');return;}
     SetRoster(snap.docs.map(d=>({id:d.id,displayName:typeof d.data().displayName==='string'?d.data().displayName:'Unnamed member',role:d.data().role,email:typeof d.data().email==='string'?d.data().email:'',active:d.data().active===true})));
     SetRosterState('ready');
   },()=>{if(alive){SetRoster([]);SetRosterState('error')}});
   return ()=>{alive=false;stop()};
 },[isAdmin,user?.uid]);
 useEffect(()=>{document.documentElement.dataset.theme=theme;try{localStorage.setItem('sc-theme',theme)}catch{}},[theme]);
 function go(x){T(x);window.scrollTo(0,0)}
 function openOps(view,uid=null){Ops(v=>({view,uid,seq:v.seq+1}));go(['Sales','Goals'].includes(view)?'Production':['Time','PTO','Payroll','Audit'].includes(view)?'Payroll':'Compensation')}
 const tabs=isAdmin?adminTabs:employeeTabs;
 let estimate=null;try{if(premium!==''&&(mode==='month'||rate!==''))estimate=mode==='month'?monthlyEquivalent(Math.round(Number(premium)*100),Number(freq)):commission(Math.round(Number(premium)*100),Number(freq),Math.round(Number(rate)*100))}catch{}
 const active=tab==='PTO'?'Time':tab==='Calculator'?'Compensation':tab;
 const date=new Intl.DateTimeFormat('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:'America/Chicago'}).format(new Date());
 return <><header><div className="brand"><div className="logo"><img src="/logo.svg" alt="" /></div><div><strong>Sandy Cox</strong><small>AGENCY WORKSPACE</small></div></div><button className="profile" aria-label="Account" onClick={()=>go('Account')}><Icon name="Account"/></button></header>
 <main id="main-content">
 <div className="preview"><span className="dot"/> {currentMember?(isAdmin?'Administrator workspace · verified membership':'Employee workspace · verified membership'):'Sign in to access your workspace'}</div>
 {tab==='Home'?<><section className="hero"><p className="eyebrow">{date}</p><h1>{currentMember?'Welcome, '+currentMember.displayName:<>Your workday,<br/>simplified.</>}</h1><p>Time, time off and production — together.</p>{!currentMember&&<button className="hero-action" onClick={()=>go('Account')}>Sign in to your workspace →</button>}</section>{currentMember&&(isAdmin?<AdminHome key={user.uid} roster={roster} rosterState={rosterState} go={go} openOps={openOps}/>:<EmployeeHome key={user.uid} user={user} go={go}/>)}</>
 :tab==='Account'?<><section className="login"><p className="eyebrow">ACCOUNT</p><h1>{user?'Your account':'Welcome back'}</h1>{!ready?<p>Checking your session…</p>:user?<><p>Signed in as {user.email}.</p><p role="status">{currentMember?'Verified '+currentMember.role+' account':memberState==='loading'?'Verifying membership…':memberState==='error'?'Membership cannot be verified. Check that the Firestore access rules have been published.':memberState==='inactive'?'Your membership is inactive. Contact the administrator.':'No valid employee membership found. Contact the administrator.'}</p>{isAdmin&&<button className="quiet" onClick={()=>go('Home')}>Dashboard</button>}{!isAdmin&&currentMember&&<button className="quiet" onClick={()=>go('PTO')}>My time off</button>}<button onClick={()=>signOut(auth)}>Sign out</button></>:!configured?<div className="warning">Firebase configuration is required to enable sign-in.</div>:<form onSubmit={async e=>{e.preventDefault();N('');try{await signInWithEmailAndPassword(auth,email,password);P('');go('Home')}catch{N('Unable to sign in. Check your credentials or contact your administrator.')}}}><label>Email<input type="email" autoComplete="username" required value={email} onChange={e=>E(e.target.value)}/></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>P(e.target.value)}/></label><button>Sign in</button><button type="button" className="quiet" disabled={passwordBusy} onClick={requestPassword}>{passwordBusy?'Requesting link…':'First time signing in? Set up password'}</button><button type="button" className="quiet" disabled={passwordBusy} onClick={requestPassword}>Forgot password?</button><p className="muted">Enter your work email above to request a secure link and choose your own password. No administrator email request is needed.</p></form>}<p role="status">{notice}</p><p className="muted">Invitation and membership verification are required before employee data can be accessed.</p></section>{currentMember&&<><ProfileDetails key={user.uid} uid={user.uid} admin={isAdmin}/><section><h2>Appearance</h2><div className="segments">{['system','light','dark'].map(x=><button key={x} aria-pressed={theme===x} onClick={()=>S(x)}>{x}</button>)}</div></section></>}</>
 :tab==='Admin'?isAdmin?<Employees key={user.uid} roster={roster} rosterState={rosterState} currentUid={user.uid} openOps={openOps}/>:<section><h1>Access restricted</h1><p>Verified administrator membership is required.</p><button onClick={()=>go('Account')}>Account</button></section>
 :tab==='More'?<><h1>More</h1>{isAdmin&&<button className="row" onClick={()=>go('Admin')}><span className="tile-icon"><Icon name="Admin"/></span><span><strong>Administrator dashboard</strong><small>Agency and employee management</small></span><span className="chevron">›</span></button>}{isAdmin&&<button className="row" onClick={()=>go('Operations')}><span className="tile-icon"><Icon name="Admin"/></span><span><strong>Agency operations</strong><small>Approvals, plans, profitability and payroll review</small></span><span className="chevron">›</span></button>}<p>Tools and workspace preferences.</p>{[['Calculator','Commission calculator','Explore hypothetical earnings'],['Account','Account','Sign in and manage your session']].map(([key,label,desc])=><button className="row" key={key} onClick={()=>go(key)}><span className="tile-icon"><Icon name={key}/></span><span><strong>{label}</strong><small>{desc}</small></span><span className="chevron">›</span></button>)}<article><h2>Appearance</h2><div className="segments">{['system','light','dark'].map(x=><button key={x} aria-pressed={theme===x} onClick={()=>S(x)}>{x}</button>)}</div></article><p className="muted">Sandy Cox App · Independent agency workspace</p></>
 :tab==='Calculator'?<><button className="quiet back" onClick={()=>go('More')}>← More</button><h1>Commission calculator</h1><article><p>Enter a hypothetical rate. This does not represent an approved compensation plan.</p><label>Premium ($)<input type="number" min="0" step=".01" value={premium} onChange={e=>A(e.target.value)}/></label><label>Frequency<select value={freq} onChange={e=>F(e.target.value)}><option value="12">Monthly</option><option value="2">Six-month</option><option value="1">Annual</option></select></label><label>Calculation<select value={mode} onChange={e=>M(e.target.value)}><option value="percent">Percent of annual premium</option><option value="month">One month equivalent</option></select></label>{mode==='percent'&&<label>Hypothetical commission rate (%)<input type="number" min="0" max="100" step=".01" value={rate} onChange={e=>B(e.target.value)}/></label>}<div className="result"><p className="eyebrow">ESTIMATED COMMISSION</p><h1>{estimate===null?'—':money(estimate)}</h1></div></article></>
 :currentMember&&(!['Operations','Production','Compensation','Payroll'].includes(tab)||isAdmin)?<Workspace key={user.uid+tab+ops.seq} tab={tab} user={user} admin={isAdmin} roster={roster} go={go} initialView={ops.view} initialUid={ops.uid}/>:<section><h1>Sign in required</h1><p>Verified membership is required to access agency records.</p><button onClick={()=>go('Account')}>Open account</button></section>}
 </main><nav className="bottom" aria-label="Main navigation"><div className="nav-inner">{tabs.map(([x,label,icon])=><button key={x} aria-current={active===x?'page':undefined} className={active===x?'selected':''} onClick={()=>{Ops(v=>({view:x==='Production'?'Sales':x==='Compensation'?'Plans':'Payroll',uid:null,seq:v.seq+1}));go(x)}}><span className="glyph"><Icon name={icon}/></span><span>{label}</span></button>)}</div></nav></>
}
createRoot(document.getElementById('root')).render(<App/>);
if(import.meta.env.PROD&&'serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
