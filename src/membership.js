export function membershipStatus(data){if(!data)return 'missing';if(data.active!==true)return 'inactive';return ['admin','manager','employee'].includes(data.role)?'active':'invalid';}
