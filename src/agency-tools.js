export const contactKeys=['legalName','preferredName','dob','personalEmail','phone','address','city','state','zip'];
const fail=(ok,m)=>{if(!ok)throw Error(m)};
export const isoDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
export function cleanContact(input,today){
 fail(input&&typeof input==='object','Enter contact details.');
 const out={};for(const k of contactKeys){const v=input[k]??'';fail(typeof v==='string'&&v.length<=250,'Invalid '+k);out[k]=v.trim()}
 fail(!out.dob||(isoDate(out.dob)&&out.dob<=today),'Enter a valid birth date.');
 fail(!out.personalEmail||/^\S+@\S+\.\S+$/.test(out.personalEmail),'Enter a valid personal email.');
 return out
}
export const monthRange=month=>{fail(typeof month==='string'&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(month),'Select a valid month.');const [y,m]=month.split('-').map(Number);return [month+'-01',new Date(Date.UTC(y,m,0)).toISOString().slice(0,10)]};
export const locked=(s,date)=>Boolean(s.closedMonths?.[date?.slice(0,7)]);
export function assertMonthOpen(s,date){fail(!locked(s,date),'This month is finalized. Ask an administrator to reopen it.')}
export function pendingActions(s){return ['shifts','pto','sales'].flatMap(collection=>s[collection].filter(x=>x.status==='pending'||x.status==='open').map(x=>({collection,id:x.id,date:x.date,status:x.status,product:x.product,minutes:x.minutes,start:x.start,end:x.end,ref:x.ref})))}
export function validateGoal(a){fail(/^20\d{2}-(0[1-9]|1[0-2])$/.test(a.month),'Choose a valid month.');const out={};for(const k of ['auto','fire','life','health','leads']){const v=a[k];fail(Number.isSafeInteger(v)&&v>=0&&v<=100000,'Enter whole-number goals.');out[k]=v}return out}
export function production(s,month){const a=s.sales.filter(x=>x.status==='approved'&&x.date.startsWith(month));const count=products=>a.filter(x=>products.includes(x.product)).length;return {auto:count(['Auto']),fire:count(['Homeowners','Renters','Commercial','Other Fire']),life:count(['Term Life','Whole Life']),health:count(['Supplemental Health','Hospital Income','Disability Income','Medicare Supplement']),leads:s.leadMetrics?.[month]?.leads??null,conversions:s.leadMetrics?.[month]?.conversions??null}}
export function simulate({hours,hourly,autoSixMonth,otherPC,lifeApps,otherCommission,agencyRevenue,employerPercent,expenses}){
 const vals=[hours,hourly,autoSixMonth,otherPC,lifeApps,otherCommission,agencyRevenue,employerPercent,expenses];fail(vals.every(x=>Number.isFinite(x)&&x>=0)&&Number.isInteger(lifeApps)&&employerPercent<=100,'Enter valid nonnegative estimates.');
 const tier=Math.min(6,lifeApps),base=Math.round(hours*hourly),pc=Math.round((autoSixMonth+otherPC)*tier/100),gross=base+pc+otherCommission,burden=Math.round(gross*employerPercent/100);return {tier,base,pc,gross,burden,contribution:agencyRevenue-gross-burden-expenses}
}
export function parseRosterCSV(text){
 fail(typeof text==='string'&&text.length<=500000,'Choose a smaller employee CSV.');
 const rows=[];let row=[],cell='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else if(quoted||cell==='')quoted=!quoted;else throw Error('Invalid CSV quote.')}else if(!quoted&&c===','){row.push(cell);cell=''}else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell=''}else cell+=c}fail(!quoted,'Unclosed CSV quote.');row.push(cell);if(row.some(x=>x.trim()))rows.push(row);
 fail(rows.length>=2&&rows.length<=201,'CSV must contain 1–200 employee rows.');
 const normalized=x=>x.toLowerCase().replace(/^\ufeff/,'').replace(/[^a-z0-9]/g,'');
 const aliases={name:['fullname','name','employeename','legalname'],first:['firstname','legalfirstname'],last:['lastname','legallastname'],preferredName:['preferredname'],email:['workemail','email','employeeemail'],startDate:['startdate','hiredate','employmentstartdate'],dob:['dob','dateofbirth','birthdate','birthday'],personalEmail:['personalemail'],phone:['phone','phonenumber','mobilephone'],address:['address','address1','streetaddress'],city:['city'],state:['state'],zip:['zip','zipcode','postalcode'],jobTitle:['jobtitle','title']};
 const idx=Object.fromEntries(Object.entries(aliases).map(([k,v])=>[k,rows[0].findIndex(h=>v.includes(normalized(h)))]));fail(idx.email>=0&&(idx.name>=0||idx.first>=0&&idx.last>=0),'CSV needs work email and name columns.');
 const date=x=>{if(!x||isoDate(x))return x;const m=x.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);return m?m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0'):x};
 const seen=new Set();return rows.slice(1).map((r,i)=>{const read=k=>idx[k]<0?'':(r[idx[k]]||'').trim();const email=read('email').toLowerCase(),name=read('name')||[read('first'),read('last')].filter(Boolean).join(' ');fail(/^\S+@\S+\.\S+$/.test(email)&&name&&!seen.has(email),'Invalid or duplicate name/email on row '+(i+2));seen.add(email);const startDate=date(read('startDate')),dob=date(read('dob'));fail(!startDate||isoDate(startDate),'Invalid start date on row '+(i+2));fail(!dob||isoDate(dob),'Invalid birthday on row '+(i+2));return {displayName:name,email,startDate,jobTitle:read('jobTitle'),contact:{legalName:name,preferredName:read('preferredName'),dob,personalEmail:read('personalEmail'),phone:read('phone'),address:read('address'),city:read('city'),state:read('state'),zip:read('zip')}}})
}
