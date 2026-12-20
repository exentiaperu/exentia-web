'use strict';
const {clean}=require('../crm/model');
const {store,token}=require('../crm/storage');
const services=new Set(['Contabilidad integral','Asesoría tributaria','Gestión de planillas','Estados financieros y reportes','Servicios especiales / SUNAT','Servicios legales','Constitución de empresas','Otro']);
const recent=new Map();
module.exports=async function(context,req){
 const reply=status=>{context.res={status,headers:{'Cache-Control':'no-store','Content-Type':'application/json'},body:{ok:status===201}}};
 const h=req.headers||{},b=req.body;
 if(req.method!=='POST'||!['https://exentia.pe','https://www.exentia.pe'].includes(h.origin)||!/^application\/json(;|$)/i.test(h['content-type']||''))return reply(403);
 if(!b||b.acepto!==true||b.website!==''||!services.has(b.servicio)||JSON.stringify(b).length>6000)return reply(400);
 for(const [k,max] of Object.entries({nombre:160,correo:254,telefono:40,mensaje:1200})){
  if(typeof b[k]!=='string'||b[k].length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(b[k]))return reply(400);
 }
 if(!b.nombre.trim()||/[\r\n]/.test(b.nombre)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.correo)||!/^[+0-9 ().-]*$/.test(b.telefono))return reply(400);
 const now=Date.now();
 for(const [k,t] of recent)if(t<=now)recent.delete(k);
 const key=b.correo.toLowerCase();
 if(recent.has(key)||recent.size>=30)return reply(429);
 recent.set(key,now+60000);
 try{
  const lead=clean({empresa:b.nombre,contacto:b.nombre,email:b.correo,telefono:b.telefono,servicio:b.servicio,origen:'Web',etapa:'Nuevo',accion:'Responder consulta web',nota:'Aceptó el aviso de privacidad de consultas v1. '+b.mensaje.trim()});
  await store(await token()).create(lead);
  return reply(201);
 }catch(e){context.log.error('No se confirmó el registro web');return reply(503)}
};