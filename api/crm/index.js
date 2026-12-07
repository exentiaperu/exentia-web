'use strict';
const {requireSession}=require('../auth-local/index');
const {token,store}=require('./storage');
const {clean,fail}=require('./model');
const page=require('./page');
const headers={'Cache-Control':'no-store, private','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"};
module.exports=async function(context,req){
 const view=context.bindingData.view||'panel',method=req.method.toUpperCase();
 const reply=(status,body,type='application/json; charset=utf-8')=>context.res={status,headers:{...headers,'Content-Type':type},body};
 try{
 if(!await requireSession(req)){if(view==='panel'&&method==='GET'){context.res={status:302,headers:{...headers,Location:'/acceso.html'}};return;}return reply(403,{error:'Sesión requerida'});}
 if(view==='panel'&&method==='GET')return reply(200,page,'text/html; charset=utf-8');
 if(view==='integration'&&method==='GET'){const t=await token();return reply(200,await require('./integration').integration(t,await store(t).list()));}
 if(view!=='records')return reply(404,{error:'No encontrado'});
 if(method==='POST'&&(!['https://exentia.pe','https://white-plant-055c05310-26.centralus.1.azurestaticapps.net'].includes(req.headers.origin)||!(req.headers['content-type']||'').toLowerCase().startsWith('application/json')))return reply(403,{error:'Solicitud no autorizada'});
 const db=store(await token());
 if(method==='GET')return reply(200,{records:await db.list()});
 if(method!=='POST')return reply(405,{error:'Método no permitido'});
 const b=req.body;if(!b||typeof b!=='object'||JSON.stringify(b).length>16000)fail('Solicitud inválida');
 if(b.action==='delete'&&(!b.id||b.confirm!==true))fail('Confirma la eliminación');
 if(!b.id)return reply(201,{record:await db.create(clean(b))});
 const {q,etag}=await db.read(b.id);if(b.revision!==q.revision)fail('Registro actualizado: recarga',409);
 if(b.action==='delete'){await db.remove(q.id,etag);return reply(200,{deleted:true});}
 return reply(200,{record:await db.update(clean(b,q),etag)});
 }catch(e){if(e.status&&e.status<500)return reply(e.status,{error:e.message});context.log.error('CRM operation failed');return reply(503,{error:'Servicio no disponible. No se confirma el guardado.'});}
};