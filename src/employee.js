export const defaults={displayName:'',email:'',jobTitle:'',employmentType:'full-time',startDate:'',endDate:'',weeklyHours:'37.5',workdays:'5',hourlyPay:'',status:'active',role:'employee',active:true};
export function parseProfile(f){
 const displayName=f.displayName.trim(),email=f.email.trim(),jobTitle=f.jobTitle.trim();
 const hours=Number(f.weeklyHours),days=Number(f.workdays),cents=f.hourlyPay===''?null:Math.round(Number(f.hourlyPay)*100);
 const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 if(!displayName||displayName.length>120||!email||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||jobTitle.length>120)throw Error('Enter a valid name and email.');
 if(!validDate(f.startDate)||(f.endDate&&(!validDate(f.endDate)||f.endDate<f.startDate)))throw Error('Check employment dates.');
 if(f.weeklyHours===''||!Number.isFinite(hours)||hours<0||hours>168||!Number.isInteger(days)||days<1||days>7||hours>24*days)throw Error('Check weekly hours and workdays.');
 if(cents!==null&&(!Number.isSafeInteger(cents)||cents<0||cents>1000000))throw Error('Check hourly pay.');
 if(!['full-time','part-time','other'].includes(f.employmentType)||!['active','leave','separated'].includes(f.status)||!['employee','manager','admin'].includes(f.role))throw Error('Check employment settings.');
 if(f.status==='separated'&&!f.endDate)throw Error('Enter a separation date.');
 return {displayName,email,jobTitle,employmentType:f.employmentType,startDate:f.startDate,endDate:f.endDate,weeklyMinutes:Math.round(hours*60),workdays:days,hourlyCents:cents,status:f.status};
}
export function toForm(p,m){return {...defaults,...p,displayName:p?.displayName??m?.displayName??'',email:p?.email??m?.email??'',weeklyHours:p?String(p.weeklyMinutes/60):defaults.weeklyHours,workdays:p?String(p.workdays):defaults.workdays,hourlyPay:p?.hourlyCents==null?'':String(p.hourlyCents/100),role:m?.role??'employee',active:m?.active??true};}
