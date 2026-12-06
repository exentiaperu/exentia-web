'use strict';
const {requireSession}=require('../auth-local/index');
const {token,store}=require('../commercial/storage');
const {create,individual,group,key}=require('../commercial/model');
const headers={'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive'};
const reply=(context,status,body)=>{context.res={status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'},body}};
module.exports=async(context,req)=>{try{
 if(!await requireSession(req))return reply(context,403,{ok:false,error:'Sesión EXENTIA requerida'});
 const method=String(req.method||'GET').toUpperCase(),b=req.body||{};
 if(method==='POST'&&(req.headers.origin!=='https://exentia.pe'||!(req.headers['content-type']||'').toLowerCase().startsWith('application/json')))return reply(context,403,{ok:false,error:'Solicitud no autorizada'});
 if(method==='POST'&&b.action==='estimate'&&b.kind!=='group')return reply(context,200,{ok:true,data:individual(b)});
 const s=store(await token());
 if(method==='GET'&&req.query?.id&&req.query?.contracts==='1'){const q=await s.read(req.query.id);return reply(context,200,{ok:true,contracts:await s.contracts(q.id)});}
 if(method==='GET'&&req.query?.id&&req.query?.contract){const q=await s.read(req.query.id),data=await s.getContract(q.id,req.query.contract);if(!data)return reply(context,404,{ok:false,error:'Contrato no encontrado'});context.res={status:200,headers:{...headers,'Content-Type':'application/zip','Content-Disposition':'attachment; filename="EXENTIA-Contratos-'+q.id+'.zip"'},body:data,isRaw:true};return;}
 if(method==='GET'&&req.query?.id&&req.query?.package==='1'){const q=await s.read(req.query.id);if(!q.number)return reply(context,400,{ok:false,error:'No emitida'});const data=await s.getPack(q.id);if(!data)return reply(context,404,{ok:false,error:'Genera el paquete primero'});context.res={status:200,headers:{...headers,'Content-Type':'application/zip','Content-Disposition':'attachment; filename="EXENTIA-'+q.id+'.zip"'},body:data,isRaw:true};return;}
 if(method==='GET'&&req.query?.id)return reply(context,200,{ok:true,record:await s.read(req.query.id)});
 if(method==='GET')return reply(context,200,{ok:true,records:await s.list()});
 if(method!=='POST')return reply(context,405,{ok:false,error:'Método no permitido'});
 if(b.action==='contract'){const q=await s.read(b.id);if(!q.number)return reply(context,400,{ok:false,error:'Emite primero'});const {contractPackage}=require('../commercial/documents');const cid=require('node:crypto').randomUUID();const pack=await contractPackage(q,b);await s.putContract(q.id,cid,pack);return reply(context,200,{ok:true,download:'/api/commercial-v2?id='+q.id+'&contract='+cid});}
 if(b.action==='package'){const q=await s.read(b.id);if(!q.number)return reply(context,400,{ok:false,error:'Emite primero'});if(q.kind==='group'&&q.data.members.length>30)return reply(context,400,{ok:false,error:'Grupo demasiado amplio'});let pack=await s.getPack(q.id);if(!pack){pack=await require('../commercial/documents').packageFor(q);await s.putPack(q.id,pack)}return reply(context,200,{ok:true,id:q.id,download:'/api/commercial-v2?id='+q.id+'&package=1'});}
 if(!['estimate','save','issue'].includes(b.action))return reply(context,400,{ok:false,error:'Acción inválida'});
 const ids=[...new Set([...(b.parent?[b.parent]:[]),...(b.kind==='group'&&Array.isArray(b.members)?b.members.map(x=>x.id):[])])];
 if(ids.length>31||ids.some(id=>!key(id)))return reply(context,400,{ok:false,error:'Referencias inválidas'});
 const prior=await Promise.all(ids.map(id=>s.read(id)));
 if(b.action==='estimate')return reply(context,200,{ok:true,data:group(b,prior)});
 let q=create(b,prior);if(b.action==='issue')q=await s.issue(q);else await s.write(q);return reply(context,201,{ok:true,record:q});
 }catch(e){context.log.error('commercial-v2: '+String(e.message));return reply(context,e.status||500,{ok:false,error:e.status?e.message:'No se pudo completar la operación. Ninguna cotización histórica fue modificada.'})}};
