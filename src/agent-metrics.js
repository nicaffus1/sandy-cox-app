export const metricFields=[
 ['eligiblePremium','Eligible annual Auto & Fire premium','money'],
 ['autoPif','Auto PIF net gain','signed'],['firePif','Fire PIF net gain','signed'],
 ['autoProduction','Auto production'],['fireProduction','Fire production'],
 ['lifePaid','Net paid-for Life policies'],['lifeCredits','Life premium credits'],['healthProduction','Health production'],
 ['ipsMoney','IPS new money','money'],['scorePoints','Scorecard points'],['scoreGoal','Scorecard points goal'],
 ['scoreBonus','Scorecard bonus estimate / confirmed amount','money'],['travelCredits','Total travel credits'],['lifeTravelCredits','Life travel credits'],
 ['autoVc','Auto earned VC','percent'],['fireVc','Fire earned VC','percent'],['lifeVc','Life policies earned VC','percent'],['creditsVc','Life credits earned VC','percent'],['ipsVc','IPS earned VC','percent'],['priorVc','Prior-year earned VC','percent'],['cesReduction','Applicable CES reduction','percent']
];
export function vcProjection(m,settings){
 if(!m||!settings)return null;
 const keys=['autoVc','fireVc','lifeVc','creditsVc','ipsVc'];
 if(keys.some(k=>m[k]==null)||m.priorVc==null||m.eligiblePremium==null||m.pcEligibility==='unknown'||!m.pcEligibility)return null;
 const caps=keys.map(k=>settings[k]);if(caps.some(x=>!Number.isSafeInteger(x)||x<0||x>10000)||!Number.isSafeInteger(settings.totalCap)||settings.totalCap<0||settings.totalCap>10000)return null;
 if(keys.some((k,i)=>m[k]>caps[i])||m.priorVc>settings.totalCap)return null;
 const eligible=keys.slice(0,2).reduce((n,k)=>n+m[k],0)+(m.pcEligibility==='met'?keys.slice(2).reduce((n,k)=>n+m[k],0):0);
 const earned=Math.min(settings.totalCap,eligible),applied=Math.max(earned,(earned+m.priorVc)/2);
 return {earned,applied,annual:Math.round(m.eligiblePremium*applied/10000),cesImpact:m.cesReduction==null?null:Math.round(m.eligiblePremium*m.cesReduction/10000)};
}
export function scoreProgress(m){return m?.scoreGoal>0&&m.scorePoints!=null?{points:m.scorePoints,goal:m.scoreGoal,remaining:Math.max(0,m.scoreGoal-m.scorePoints),percent:100*m.scorePoints/m.scoreGoal}:null}
