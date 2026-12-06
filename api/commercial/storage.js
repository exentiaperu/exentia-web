'use strict';
const {key}=require('./model');
async function token(){
 const {EXENTIA_TENANT_ID:tenant,EXENTIA_CLIENT_ID:client,EXENTIA_CLIENT_SECRET:secret}=process.env;
 if(!tenant||!client||!secret)throw Error('Conexión SharePoint no configurada');
 const r=await fetch('https://login.microsoftonline.com/'+encodeURIComponent(tenant)+'/oauth2/v2.0/token',{method:'POST',body:new URLSearchParams({client_id:client,client_secret:secret,scope:'https://graph.microsoft.com/.default',grant_type:'client_credentials'}),signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('No se pudo conectar con Microsoft 365');
 return (await r.json()).access_token;
}
function store(t,fetcher=fetch){
 const site=process.env.EXENTIA_SITE_ID;if(!site)throw Error('Sitio no configurado');
 const base='https://graph.microsoft.com/v1.0/sites/'+encodeURIComponent(site).replace(/%2C/g,',')+'/drive/root:/EXENTIA/Cotizaciones';
 const request=(url,options={})=>fetcher(url,{...options,headers:{Authorization:'Bearer '+t,...options.headers},signal:AbortSignal.timeout(15000)});
 const path=name=>base+'/'+encodeURIComponent(name)+':/content';
 const recordName=id=>{if(!key(id))throw Object.assign(Error('Identificador inválido'),{status:400});return 'V2-REG-'+id+'.json'};
 async function read(id){const r=await request(path(recordName(id)));if(r.status===404)throw Object.assign(Error('Registro no encontrado'),{status:404});if(!r.ok)throw Error('No se pudo leer registro');const q=await r.json();if(q.schema!==2||q.id!==id)throw Error('Registro inválido');return q}
 async function list(){
   let url=base+':/children?$select=name,id&$top=200',ids=[];
   while(url){const u=new URL(url);if(u.origin!=='https://graph.microsoft.com')throw Error('Paginación inválida');const r=await request(url);if(!r.ok)throw Error('No se pudo consultar historial');const j=await r.json();for(const f of j.value||[]){const m=String(f.name).match(/^V2-REG-([a-f0-9-]{36})\.json$/);if(m)ids.push(m[1]);}url=j['@odata.nextLink']||null;}
   const all=[];for(let i=0;i<ids.length;i+=8)all.push(...await Promise.all(ids.slice(i,i+8).map(read)));return all.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
 }
 async function write(q){const r=await request(path(recordName(q.id)),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(q)});if(!r.ok)throw Error('No se pudo guardar la nueva versión');return q}
 function packName(id){if(!key(id))throw Object.assign(Error('Identificador inválido'),{status:400});return 'V2-PACK-'+id+'.zip'}
 async function getPack(id){const r=await request(path(packName(id)));if(r.status===404)return null;if(!r.ok)throw Error('No se pudo leer paquete');return Buffer.from(await r.arrayBuffer())}
 async function putPack(id,bytes){const r=await request(path(packName(id)),{method:'PUT',headers:{'Content-Type':'application/zip'},body:bytes});if(!r.ok)throw Error('No se pudo guardar el paquete');return bytes}
 return {read,list,write,getPack,putPack};
}
module.exports={token,store};