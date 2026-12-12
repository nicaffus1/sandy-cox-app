export default { async fetch(request,env) {
  const url=new URL(request.url);
  if(url.pathname==='/api/health' && request.method==='GET')return Response.json({status:'ok',runtime:true},{headers:{'Cache-Control':'no-store'}});
  if(url.pathname.startsWith('/api/'))return Response.json({error:'Not found'},{status:404,headers:{'Cache-Control':'no-store'}});
  return env.ASSETS.fetch(request);
}};
