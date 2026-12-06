'use strict';
const {requireSession}=require('../auth-local/index');
const {token,store}=require('../commercial/storage');
const {create,individual,group,key}=require('../commercial/model');
const headers={'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive'};
const fileReply=(context,file,attachment=false)=>{context.res={status:200,headers:{...headers,'Content-Type':file.mime,'Content-Disposition':(attachment||file.mime!=='application/pdf'?'attachment':'inline')+'; filename="'+file.filename+'"'},body:file.bytes,isRaw:true}};
const reply=(context,status,body)=>{context.res={status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'},body}};
module.exports=async(context,req)=>{try{
 if(!await requireSession(req))return reply(context,403,{ok:false,error:'Sesión EXENTIA requerida'});
 const method=String(req.method||'GET').toUpperCase(),b=req.body||{};
 if(method==='POST'&&(req.headers.origin!=='https://exentia.pe'||!(req.headers['content-type']||'').toLowerCase().startsWith('application/json')))return reply(context,403,{ok:false,error:'Solicitud no autorizada'});
 if(method==='POST'&&b.action==='estimate'&&b.kind!=='group')return reply(context,200,{ok:true,data:individual(b)});
 if(method==='POST'&&b.action==='preview'&&b.kind!=='group'){const q={kind:'individual',data:individual(b),number:null,revision:null,createdAt:new Date().toISOString()};return fileReply(context,await require('../commercial/original-ppt').originalFile(q,b.format==='pptx'?'pptx':'presentation'))}
 const s=store(await token());
 if(method==='GET'&&req.query?.id&&req.query?.file){const q=await s.read(req.query.id);if(!q.number&&req.query.file==='quote')return reply(context,400,{ok:false,error:'Emite la cotización formal primero'});return fileReply(context,await require('../commercial/original-ppt').originalFile(q,req.query.file),req.query.download==='1')}
 if(method==='POST'&&b.action==='accept'){const q=await s.read(b.id);if(!q.number||!b.confirmed)return reply(context,400,{ok:false,error:'Confirma la aceptación de la propuesta formal'});const evidence=String(b.evidence||'').trim().slice(0,500);if(!evidence)return reply(context,400,{ok:false,error:'Indica cómo se confirmó la aceptación'});return reply(context,200,{ok:true,acceptance:await s.accept(q,{evidence})})}
 if(method==='GET'&&req.query?.id&&req.query?.contracts==='1'){const q=await s.read(req.query.id);return reply(context,200,{ok:true,contracts:await s.contracts(q.id)});}
 if(method==='GET'&&req.query?.id&&req.query?.contract){const q=await s.read(req.query.id),data=await s.getContract(q.id,req.query.contract);if(!data)return reply(context,404,{ok:false,error:'Contrato no encontrado'});context.res={status:200,headers:{...headers,'Content-Type':'application/zip','Content-Disposition':'attachment; filename="EXENTIA-Contratos-'+q.id+'.zip"'},body:data,isRaw:true};return;}
 if(method==='GET'&&req.query?.id&&req.query?.package==='1'){const q=await s.read(req.query.id);if(!q.number)return reply(context,400,{ok:false,error:'No emitida'});const data=await s.getPack(q.id);if(!data)return reply(context,404,{ok:false,error:'Genera el paquete primero'});context.res={status:200,headers:{...headers,'Content-Type':'application/zip','Content-Disposition':'attachment; filename="EXENTIA-'+q.id+'.zip"'},body:data,isRaw:true};return;}
 if(method==='GET'&&req.query?.id)return reply(context,200,{ok:true,record:await s.read(req.query.id)});
 if(method==='GET'){const records=await s.list();let acceptedIds=[],acceptanceWarning='';try{acceptedIds=await s.acceptedIds()}catch(e){acceptanceWarning='Cotizaciones recuperadas. No fue posible consultar las aceptaciones; reintenta antes de generar el contrato.'}return reply(context,200,{ok:true,records,acceptedIds,acceptanceWarning});}
 if(method!=='POST')return reply(context,405,{ok:false,error:'Método no permitido'});
 if(b.action==='contract'){const q=await s.read(b.id);if(!q.number)return reply(context,400,{ok:false,error:'Emite primero'});if(!await s.acceptance(q.id))return reply(context,400,{ok:false,error:'Registra primero la aceptación del cliente'});const {contractPackage}=require('../commercial/documents');const cid=require('node:crypto').randomUUID();const pack=await contractPackage(q,b);await s.putContract(q.id,cid,pack);return reply(context,200,{ok:true,download:'/api/commercial-v2?id='+q.id+'&contract='+cid});}
 if(b.action==='package'){const q=await s.read(b.id);if(!q.number)return reply(context,400,{ok:false,error:'Emite primero'});if(q.kind==='group'&&q.data.members.length>30)return reply(context,400,{ok:false,error:'Grupo demasiado amplio'});const pack=await require('../commercial/original-ppt').originalPackage(q);await s.putPack(q.id,pack);return reply(context,200,{ok:true,id:q.id,download:'/api/commercial-v2?id='+q.id+'&package=1'});}
 if(!['estimate','preview','save','issue'].includes(b.action))return reply(context,400,{ok:false,error:'Acción inválida'});
 const ids=[...new Set([...(b.parent?[b.parent]:[]),...(b.kind==='group'&&Array.isArray(b.members)?b.members.map(x=>x.id):[])])];
 if(ids.length>31||ids.some(id=>!key(id)))return reply(context,400,{ok:false,error:'Referencias inválidas'});
 const prior=await Promise.all(ids.map(id=>s.read(id)));
 if(b.action==='estimate')return reply(context,200,{ok:true,data:group(b,prior)});
 if(b.action==='preview')return fileReply(context,await require('../commercial/original-ppt').originalFile({kind:'group',data:group(b,prior),number:null,revision:null,createdAt:new Date().toISOString()},b.format==='pptx'?'pptx':'presentation'));
 let q=create(b,prior);if(b.action==='issue')q=await s.issue(q);else await s.write(q);return reply(context,201,{ok:true,record:q});
 }catch(e){context.log.error('commercial-v2: '+String(e.message));return reply(context,e.status||500,{ok:false,error:e.status?e.message:'No se pudo completar la operación. Ninguna cotización histórica fue modificada.'})}};
