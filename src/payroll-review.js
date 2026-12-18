import {dateOK,totals} from './workspace-core.js';
const add=(s,n)=>new Date(Date.parse(s+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export const weekStart=(date,weekday)=>{const d=new Date(date+'T12:00:00Z');return add(date,-((d.getUTCDay()-weekday+7)%7))};
export function weeklyReview(state,from,to,weekday){
 if(!dateOK(from)||!dateOK(to)||from>to||!Number.isInteger(weekday)||weekday<0||weekday>6)throw Error('Choose a valid period and payroll workweek start.');
 if((Date.parse(to)-Date.parse(from))/86400000>366)throw Error('Choose a period of one year or less.');
 const weeks=[];for(let start=weekStart(from,weekday);start<=to;start=add(start,7)){const end=add(start,6),a=start<from?from:start,b=end>to?to:end,t=totals(state,a,b);const all=totals(state,start,end),pending=[...state.shifts,...state.pto,...state.sales].filter(x=>['pending','open'].includes(x.status)&&x.date>=a&&x.date<=b).length;
 weeks.push({start,end,from:a,to:b,partial:a!==start||b!==end,...t,weeklyHours:all.minutes/60,overtimeReview:all.minutes>2400,pending});}
 return weeks;
}
export function aggregate(items,from,to){
 const out={minutes:0,ptoMinutes:0,base:0,commission:0,gross:0,revenue:0,missingRevenue:0,burden:0,cost:0,contribution:0,annual:0};
 for(const s of items){const t=totals(s,from,to);for(const k of Object.keys(out))if(k!=='contribution')out[k]+=t[k]}
 out.contribution=out.missingRevenue?null:out.revenue-out.gross-out.burden-out.cost;return out;
}
export function planSummary(name,p){
 return ['COMPENSATION PLAN SUMMARY — FOR REVIEW',name,'Effective: '+p.effective,'Hourly wage: $'+(p.hourlyCents/100).toFixed(2),'Employee commission schedule:',...(p.lifeTier?['Monthly life application tiers: 0–6%, one percentage point per approved application, capped at six; Auto six-month premium, other qualifying P&C annual premium; retroactive monthly estimate subject to payroll review.']:[]),...Object.entries(p.rates).filter(([k])=>!p.lifeTier||!['Auto','Homeowners','Renters','Commercial','Other Fire'].includes(k)).map(([k,v])=>k+': '+(v==='month'?'One month equivalent':(v/100).toFixed(2)+'% of annualized premium')),'This summary is not a signed employment agreement. Eligibility, payment timing, adjustments, chargebacks, overtime and all other applicable written terms must be confirmed separately.'].join('\n');
}
