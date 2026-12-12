export const products=['Auto','Homeowners','Renters','Commercial','Other Fire','Term Life','Whole Life','Supplemental Health','Hospital Income','Disability Income','Medicare Supplement','Bank','Other'];
export const empty=()=>({shifts:[],pto:[],sales:[],plans:[],allowances:{},costs:[],audit:[]});
const formatter=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'});
export const day=t=>{const p=Object.fromEntries(formatter.formatToParts(new Date(t)).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
export function splitShift(start,end){const segments=[];while(start<end){const date=day(start);let boundary=end;if(day(end-1)!==date){let lo=start+1,hi=end;while(lo<hi){const mid=Math.floor((lo+hi)/2);if(day(mid)===date)lo=mid+1;else hi=mid}boundary=lo}segments.push({start,end:boundary,date});start=boundary}return segments}
export const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const notes=s=>typeof s==='string'&&s.length<=250;
export const planAt=(s,date)=>s.plans.filter(p=>p.effective<=date).sort((a,b)=>b.effective.localeCompare(a.effective))[0]||null;
export const commissionFor=(annual,rate)=>rate==null?null:rate==='month'?Math.round(annual/12):Math.round(annual*rate/10000);
export const pcProducts=['Auto','Homeowners','Renters','Commercial','Other Fire'];
export const lifeProducts=['Term Life','Whole Life'];
export const lifeCount=(s,month)=>s.sales.filter(x=>x.status==='approved'&&lifeProducts.includes(x.product)&&x.date.slice(0,7)===month).length;
export const lifeTier=(s,month)=>Math.min(6,lifeCount(s,month));
export const tierBasis=x=>x.product==='Auto'?Math.round(x.annual/2):x.annual;
export function recalcTier(s){for(const x of s.sales){if(x.status==='approved'&&x.tiered===true){x.tier=lifeTier(s,x.date.slice(0,7));x.commission=Math.round(tierBasis(x)*x.tier/100)}}return s}
export const tierProgress=(s,month)=>{const sales=s.sales.filter(x=>x.status==='approved'&&x.tiered===true&&x.date.slice(0,7)===month),tier=lifeTier(s,month),basis=sales.reduce((n,x)=>n+tierBasis(x),0);return {count:lifeCount(s,month),tier,basis,commission:sales.reduce((n,x)=>n+x.commission,0),next:tier<6?sales.reduce((n,x)=>n+Math.round(tierBasis(x)*(tier+1)/100)-x.commission,0):0}};
export const ptoBalance=(s,year)=>s.allowances[year]===undefined?null:s.allowances[year]-s.pto.filter(x=>x.date.startsWith(year)&&x.status==='approved').reduce((n,x)=>n+x.minutes,0);
export function apply(state,action,actor,now,id){
 const s=structuredClone(state),a=action,today=day(now),admin=actor.role==='admin',requireAdmin=()=>check(admin,'Administrator access required.');
 const append=(arr,obj)=>s[arr].push({id,...obj,createdAt:now,createdBy:actor.uid});
 const find=(arr)=>{const r=s[arr].find(x=>x.id===a.id);check(r,'Record not found.');return r};
 const overlap=(start,end,ignore)=>s.shifts.some(x=>x.id!==ignore&&x.status!=='rejected'&&x.start<end&&(x.end===null||x.end>start));
 switch(a.type){
 case 'clockIn':check(!s.shifts.some(x=>x.end===null),'Already clocked in.');check(!overlap(now,now+1),'Overlapping shift.');append('shifts',{start:now,end:null,date:today,status:'open',note:''});break;
 case 'clockOut':{const x=s.shifts.find(x=>x.end===null);check(x,'Not clocked in.');check(now>x.start,'Clock-out must follow clock-in.');check(now-x.start<=7*86400000,'Shift exceeds seven days. Ask an administrator to correct it.');const pieces=splitShift(x.start,now);Object.assign(x,pieces[0],{status:'pending'});pieces.slice(1).forEach((piece,i)=>s.shifts.push({id:id+'-'+i,...piece,status:'pending',note:'Split at local midnight',createdAt:now,createdBy:actor.uid}));break}
 case 'voidShift':{requireAdmin();const x=find('shifts');check(x.status==='open'||x.status==='pending','Only open or pending shifts can be corrected.');check(notes(a.note)&&a.note.trim(),'Enter a correction reason.');if(x.end===null)x.end=now;x.status='rejected';x.note=a.note;x.reviewedBy=actor.uid;x.reviewedAt=now;break}
 case 'manualShift':{requireAdmin();check(integer(a.start,0,now)&&integer(a.end,a.start+1,now)&&a.end-a.start<=24*3600000&&day(a.start)===day(a.end-1)&&notes(a.note)&&a.note.trim(),'Enter a same-day shift and reason.');check(!overlap(a.start,a.end),'Overlapping shift.');append('shifts',{start:a.start,end:a.end,date:day(a.start),status:'pending',note:a.note});break}
 case 'requestPto':check(dateOK(a.date)&&a.date>=today&&integer(a.minutes,1,1440)&&notes(a.note),'Enter a valid future date and hours.');check(!s.pto.some(x=>x.date===a.date&&['pending','approved'].includes(x.status)),'A request already exists for this date.');append('pto',{date:a.date,minutes:a.minutes,note:a.note,status:'pending'});break;
 case 'cancelPto':{const x=find('pto');check(x.status==='pending','Only pending requests can be cancelled.');x.status='cancelled';break}
 case 'allowance':requireAdmin();check(/^\d{4}$/.test(a.year)&&integer(a.minutes,0,525600),'Invalid annual PTO allocation.');check(a.minutes>=(s.allowances[a.year]||0)-(ptoBalance(s,a.year)||0),'Allocation cannot be below approved PTO.');s.allowances[a.year]=a.minutes;break;
 case 'plan':{requireAdmin();check(dateOK(a.effective)&&integer(a.hourlyCents,0,1000000)&&integer(a.burdenBps,0,10000),'Invalid compensation plan.');check(!s.plans.some(p=>p.effective===a.effective),'A plan already exists for that effective date.');check(a.lifeTier===undefined||typeof a.lifeTier==='boolean','Invalid tier plan.');check(!a.lifeTier||a.effective.endsWith('-01'),'Tier plans must start on the first day of a month.');const rates={},agency={};for(const product of products){const r=a.rates?.[product],g=a.agency?.[product];check(r==null||r==='month'||integer(r,0,10000),'Invalid employee rate.');check(g==null||integer(g,0,10000),'Invalid agency rate.');if(r!=null)rates[product]=r;if(g!=null)agency[product]=g}append('plans',{effective:a.effective,hourlyCents:a.hourlyCents,burdenBps:a.burdenBps,rates,agency,lifeTier:a.lifeTier===true});break}
 case 'sale':{check(products.includes(a.product)&&dateOK(a.date)&&a.date<=today&&integer(a.annual,1,1000000000)&&notes(a.ref)&&a.ref.trim(),'Enter a valid sale and internal reference.');check(!s.sales.some(x=>x.ref.toLowerCase()===a.ref.trim().toLowerCase()&&x.status!=='rejected'),'Duplicate sale reference.');append('sales',{date:a.date,product:a.product,annual:a.annual,ref:a.ref.trim(),status:'pending'});break}
 case 'review':{requireAdmin();check(['shifts','pto','sales'].includes(a.collection)&&['approved','rejected'].includes(a.status),'Invalid review.');const x=find(a.collection);check(x.status==='pending','Only pending records may be reviewed.');if(a.status==='approved'){const p=planAt(s,x.date);if(a.collection==='pto'){const balance=ptoBalance(s,x.date.slice(0,4));check(balance!==null&&balance>=x.minutes,'Insufficient configured PTO.');check(p,'Set an effective compensation plan first.');x.hourlyCents=p.hourlyCents;x.burdenBps=p.burdenBps}if(a.collection==='shifts'){check(p,'Set an effective compensation plan first.');check(day(x.start)===day(x.end-1),'Overnight shift requires administrator correction.');x.hourlyCents=p.hourlyCents;x.burdenBps=p.burdenBps}if(a.collection==='sales'){check(p&&(p.rates[x.product]!=null||(p.lifeTier&&pcProducts.includes(x.product))),'Configure an employee commission rate first.');x.tiered=Boolean(p.lifeTier&&pcProducts.includes(x.product));x.commission=x.tiered?0:commissionFor(x.annual,p.rates[x.product]);x.agencyRevenue=commissionFor(x.annual,p.agency[x.product]);x.burdenBps=p.burdenBps}}x.status=a.status;x.reviewedAt=now;x.reviewedBy=actor.uid;break}
 case 'reopen':{requireAdmin();check(['shifts','pto','sales'].includes(a.collection)&&notes(a.note)&&a.note.trim(),'Enter a correction reason.');const x=find(a.collection);check(x.status==='approved','Only approved records can be reopened.');x.status='pending';x.correction=a.note;x.correctedBy=actor.uid;x.correctedAt=now;delete x.commission;delete x.tiered;delete x.tier;delete x.agencyRevenue;delete x.hourlyCents;delete x.burdenBps;break}
 case 'cost':requireAdmin();check(dateOK(a.date)&&integer(a.cents,0,1000000000)&&notes(a.note)&&a.note.trim(),'Enter a cost and description.');append('costs',{date:a.date,cents:a.cents,note:a.note});break;
 default:throw Error('Unknown operation.');
 }
 recalcTier(s);
 s.audit.push({id,type:a.type,actor:actor.uid,at:now,record:a.id||id,...(['reopen','voidShift'].includes(a.type)?{reason:a.note}:{})});return s;
}
export function totals(s,from,to){
 const inRange=x=>x.date>=from&&x.date<=to,approved=x=>x.status==='approved',shifts=s.shifts.filter(x=>approved(x)&&inRange(x)),pto=s.pto.filter(x=>approved(x)&&inRange(x)),sales=s.sales.filter(x=>approved(x)&&inRange(x));
 const minutes=shifts.reduce((n,x)=>n+(x.end-x.start)/60000,0),ptoMinutes=pto.reduce((n,x)=>n+x.minutes,0);
 const base=shifts.reduce((n,x)=>n+Math.round((x.end-x.start)/3600000*x.hourlyCents),0)+pto.reduce((n,x)=>n+Math.round(x.minutes/60*x.hourlyCents),0);
 const commission=sales.reduce((n,x)=>n+x.commission,0),revenue=sales.reduce((n,x)=>n+(x.agencyRevenue??0),0),missingRevenue=sales.filter(x=>x.agencyRevenue==null).length;
 const burden=shifts.reduce((n,x)=>n+Math.round((x.end-x.start)/3600000*x.hourlyCents*(x.burdenBps??0)/10000),0)+pto.reduce((n,x)=>n+Math.round(x.minutes/60*x.hourlyCents*x.burdenBps/10000),0)+sales.reduce((n,x)=>n+Math.round(x.commission*(x.burdenBps??0)/10000),0);
 const cost=s.costs.filter(inRange).reduce((n,x)=>n+x.cents,0);
 return {minutes,ptoMinutes,base,commission,gross:base+commission,revenue,missingRevenue,burden,cost,contribution:missingRevenue?null:revenue-base-commission-burden-cost,annual:sales.reduce((n,x)=>n+x.annual,0)};
}
export function employeeView(s){return {...s,plans:s.plans.map(({agency,burdenBps,...p})=>p),sales:s.sales.map(({agencyRevenue,burdenBps,...x})=>x),shifts:s.shifts.map(({burdenBps,...x})=>x),pto:s.pto.map(({burdenBps,...x})=>x),costs:[],audit:[]}}
export const csvCell=x=>'"'+String(x??'').replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';
