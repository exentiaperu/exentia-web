'use strict';
const {token}=require('../commercial/storage');
const {fail}=require('./model');
const prefix='CRM-LEAD-';
function store(t,fetcher=fetch){
 const site=process.env.EXENTIA_SITE_ID;if(!site)throw Error('Configuración no disponible');
 const root='https://graph.microsoft.com/v1.0/sites/'+encodeURIComponent(site).replace(/%2C/g,',')+'/drive/root:/EXENTIA/Cotizaciones';
 const req=(url,opts={})=>{if(new URL(url).origin!=='https://graph.microsoft.com')throw Error('URL inválida');return fetcher(url,{...opts,headers:{Authorization:'Bearer '+t,...opts.headers},signal:AbortSignal.timeout(15000)})};
 const name=id=>{if(!/^[a-f0-9-]{36}$/.test(id))fail('ID inválido');return prefix+id+'.json'};
 const path=id=>root+'/'+name(id);
 async function read(id){
 const meta=await req(path(id)+':?$select=id,eTag,name');if(meta.status===404)fail('Registro no encontrado',404);if(!meta.ok)throw Error('Lectura no disponible');
 const m=await meta.json();if(!m.eTag||!m.id)throw Error('Versión no disponible');
 const content=await req(path(id)+':/content');if(!content.ok)throw Error('Lectura no disponible');
 const q=await content.json();if(q.id!==id||q.schema!==1)throw Error('Registro inválido');
 const check=await req(path(id)+':?$select=eTag');if(!check.ok)throw Error('Versión no disponible');if((await check.json()).eTag!==m.eTag)fail('Registro modificado durante lectura; recarga',409);return {q,etag:m.eTag};
 }
 async function list(){let url=root+':/children?$select=name&$top=200',ids=[];while(url){const r=await req(url);if(!r.ok)throw Error('Listado no disponible');const j=await r.json();for(const x of j.value||[]){const m=x.name.match(/^CRM-LEAD-([a-f0-9-]{36})\.json$/);if(m)ids.push(m[1]);}url=j['@odata.nextLink']||null;}const out=[];for(let i=0;i<ids.length;i+=6)out.push(...(await Promise.all(ids.slice(i,i+6).map(read))).map(x=>x.q));return out.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));}
 async function create(q){const r=await req(path(q.id)+':/content',{method:'PUT',headers:{'Content-Type':'application/json','If-None-Match':'*'},body:JSON.stringify(q)});if(!r.ok)throw Error('No se pudo crear');return q}
 async function update(q,etag){const r=await req(path(q.id)+':/content',{method:'PUT',headers:{'Content-Type':'application/json','If-Match':etag},body:JSON.stringify(q)});if([409,412].includes(r.status))fail('Otro cambio fue guardado; recarga antes de editar',409);if(!r.ok)throw Error('No se pudo guardar');return q}
 async function remove(id,etag){const r=await req(path(id)+':',{method:'DELETE',headers:{'If-Match':etag}});if([409,412].includes(r.status))fail('Registro modificado; recarga',409);if(r.status===404)fail('Registro no encontrado',404);if(r.status!==204)throw Error('Eliminación no confirmada');}
 return {list,read,create,update,remove};
}
module.exports={token,store};