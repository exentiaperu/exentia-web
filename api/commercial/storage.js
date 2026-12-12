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
 async function names(){
 let url=base+':/children?$select=name,id&$top=200',out=[];
 while(url){if(new URL(url).origin!=='https://graph.microsoft.com')throw Error('Paginación inválida');const r=await request(url);if(!r.ok)throw Error('No se pudo consultar historial');const j=await r.json();out.push(...(j.value||[]).map(x=>String(x.name)));url=j['@odata.nextLink']||null;}return out;
 }
 const seqName=/^V2-SEQ-(\d{4})-(\d{3,})-R(\d+)\.json$/;
 const isNumbered=n=>seqName.test(n)||/^V2-OLDREV-[A-Za-z0-9-]+-R\d+\.json$/.test(n);
 async function readName(name){const r=await request(path(name));if(r.status===404)return null;if(!r.ok)throw Error('No se pudo leer registro');const q=await r.json();if(q.schema!==2||!key(q.id))throw Error('Registro inválido');return q}
 async function read(id){
 const direct=await readName(recordName(id));if(direct){if(direct.id!==id)throw Error('Registro inválido');return direct}
 const ns=(await names()).filter(isNumbered);
 for(let i=0;i<ns.length;i+=8){const found=(await Promise.all(ns.slice(i,i+8).map(readName))).find(q=>q?.id===id);if(found)return found;}
 throw Object.assign(Error('Registro no encontrado'),{status:404});
 }
 async function list(){
 const ns=(await names()).filter(n=>/^V2-REG-[a-f0-9-]{36}\.json$/.test(n)||isNumbered(n));
 const all=[];for(let i=0;i<ns.length;i+=8)all.push(...(await Promise.all(ns.slice(i,i+8).map(readName))).filter(Boolean));return [...new Map(all.map(q=>[q.id,q])).values()].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
 }
 async function write(q){const r=await request(path(recordName(q.id)),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(q)});if(!r.ok)throw Error('No se pudo guardar la nueva versión');return q}
 async function changeDraft(id,expected,next){
 const name=recordName(id),meta=await request(base+'/'+encodeURIComponent(name)+':?$select=id,eTag');
 if(!meta.ok)throw Object.assign(Error('Borrador no encontrado'),{status:404});
 const item=await meta.json();if(!item.id||!item.eTag)throw Error('No se pudo verificar versión del borrador');
 const old=await readName(name);if(!old||old.number||old.estado!=='Borrador'||old.updatedAt!==expected&&!(old.updatedAt==null&&expected===old.createdAt))throw Object.assign(Error('El borrador cambió o ya no está editable. Recarga.'),{status:409});
 const all=await list();if(all.some(x=>x.parent===id||x.data?.members?.some(m=>m.source===id)))throw Object.assign(Error('Este registro está vinculado a otra cotización. Consérvalo o duplica.'),{status:409});
 const url='https://graph.microsoft.com/v1.0/sites/'+encodeURIComponent(site).replace(/%2C/g,',')+'/drive/items/'+encodeURIComponent(item.id);
 const res=await request(next?url+'/content':url,{method:next?'PUT':'DELETE',headers:{'If-Match':item.eTag,...(next?{'Content-Type':'application/json'}:{})},...(next?{body:JSON.stringify(next)}:{})});
 if([409,412].includes(res.status))throw Object.assign(Error('El registro cambió. Recarga antes de continuar.'),{status:409});if(!res.ok)throw Error('No se pudo modificar el borrador');return next;
 }
 function deletionName(number){return 'V6-DELETE-'+require('node:crypto').createHash('sha256').update(String(number)).digest('hex')+'.json'}
 async function deleted(q){const n=q.number||q.lineageNumber;return n?!!await readName(deletionName(n)):false}
 async function readActive(id){const q=await read(id);if(await deleted(q))throw Object.assign(Error('Cotización eliminada'),{status:404});return q}
 async function listActive(){const [all,ns]=await Promise.all([list(),names()]);const markers=new Set(ns.filter(n=>/^V6-DELETE-[a-f0-9]{64}\.json$/.test(n)));return all.filter(q=>!(q.number||q.lineageNumber)||!markers.has(deletionName(q.number||q.lineageNumber)))}
 async function deleteQuote(id,expected){
 const q=await readActive(id);
 if(!q.number)return changeDraft(id,expected,null);
 if((q.updatedAt||q.createdAt)!==expected)throw Object.assign(Error('La cotización cambió. Recarga.'),{status:409});
 const all=await list(),line=all.filter(x=>x.number===q.number),ids=new Set(line.map(x=>x.id));
 if(line.some(x=>(x.revision??0)>(q.revision??0)))throw Object.assign(Error('Elimina desde la última revisión.'),{status:409});
 const ns=await names();
 if(ns.some(n=>[...ids].some(i=>n==='V3-ACCEPT-'+i+'.json'||n.startsWith('V2-CONTRACT-'+i+'-')))||all.some(x=>x.number!==q.number&&x.data?.members?.some(m=>ids.has(m.source))))throw Object.assign(Error('La cotización tiene una aceptación, contrato o grupo vinculado y debe conservarse.'),{status:409});
 const marker={schema:2,id:q.id,number:q.number,deletedAt:new Date().toISOString()};
 if(!await createExclusive(deletionName(q.number),marker)&&!await deleted(q))throw Error('No se confirmó la eliminación');
 return marker;
 }
 async function archive(id){const q=await read(id);const n='V6-ARCHIVE-'+id+'.json';const existing=await readName(n);if(existing)return existing;const item={schema:2,id,archivedAt:new Date().toISOString()};if(await createExclusive(n,item))return item;return readName(n);}
 async function archivedIds(){return (await names()).map(n=>n.match(/^V6-ARCHIVE-([a-f0-9-]{36})\.json$/)?.[1]).filter(Boolean);}
 async function createExclusive(name,q){
 const bytes=Buffer.from(JSON.stringify(q));const session=await request(base+'/'+encodeURIComponent(name)+':/createUploadSession',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({item:{'@microsoft.graph.conflictBehavior':'fail',name}})});
 if([409,412].includes(session.status))return false;
 if(!session.ok)throw Error('No se pudo reservar correlativo');
 const {uploadUrl}=await session.json();if(!uploadUrl||new URL(uploadUrl).protocol!=='https:')throw Error('Sesión de carga inválida');
 // Upload URL is preauthenticated: do not forward the Graph bearer token.
 const put=await fetcher(uploadUrl,{method:'PUT',headers:{'Content-Length':String(bytes.length),'Content-Range':'bytes 0-'+(bytes.length-1)+'/'+bytes.length},body:bytes,signal:AbortSignal.timeout(15000)});
 if([409,412].includes(put.status))return false;
 if(![200,201].includes(put.status))throw Error('Emisión no confirmada; reintenta la misma solicitud');
 return true;
 }
 async function issue(q){
 if(q.estado!=='Emitida')throw Error('Registro no emitible');if(await deleted(q))throw Object.assign(Error('Cotización eliminada; no se puede revisar.'),{status:409});
 for(let attempt=0;attempt<8;attempt++){
 const all=await list(),existing=all.find(x=>x.id===q.id);if(existing)return existing;
 let number=q.number, revision=q.revision;
 const year=q.issueYear;
 if(!number){
 const used=all.filter(x=>x.number).map(x=>String(x.number).match(/^(?:COT-)?(\d{4})-(\d+)$/)).filter(x=>x&&x[1]===year&&Number.isSafeInteger(Number(x[2])));
 const next=1+Math.max(0,...used.map(x=>Number(x[2])));number=year+'-'+String(next).padStart(3,'0');revision=0;
 }
 const parsed=String(number).match(/^(?:COT-)?(\d{4})-(\d+)$/);
 // Preserve references issued before the change; new revisions of UUID-era numbers remain on that lineage.
 const latest=all.filter(x=>x.number===number).reduce((v,x)=>Math.max(v,x.revision??0),-1);
 if(latest>=revision){if(q.number)throw Object.assign(Error('Ya existe una revisión posterior. Abre la última versión.'),{status:409});continue;}
 const item={...q,number,revision,lineageNumber:number,lineageRevision:revision};
 const name=parsed?'V2-SEQ-'+parsed[1]+'-'+parsed[2].padStart(3,'0')+'-R'+String(revision).padStart(3,'0')+'.json':'V2-OLDREV-'+String(number).replace(/[^A-Za-z0-9-]/g,'')+'-R'+String(revision).padStart(3,'0')+'.json';
 if(await createExclusive(name,item))return item;
 if(q.number)throw Object.assign(Error('La revisión ya fue emitida. Consulta el historial.'),{status:409});
 }
 throw Object.assign(Error('No se pudo asignar correlativo por concurrencia. Reintenta.'),{status:409});
 }
 function packName(id){if(!key(id))throw Object.assign(Error('Identificador inválido'),{status:400});return 'V3-PROP-'+id+'.zip'}
 async function getPack(id){const r=await request(path(packName(id)));if(r.status===404)return null;if(!r.ok)throw Error('No se pudo leer paquete');return Buffer.from(await r.arrayBuffer())}
 async function putPack(id,bytes){const r=await request(path(packName(id)),{method:'PUT',headers:{'Content-Type':'application/zip'},body:bytes});if(!r.ok)throw Error('No se pudo guardar el paquete');return bytes}
 function legalName(id,contractId){if(!key(id)||!key(contractId))throw Object.assign(Error('Identificador inválido'),{status:400});return 'V2-CONTRACT-'+id+'-'+contractId+'.zip'}
 async function getContract(id,cid){const r=await request(path(legalName(id,cid)));if(r.status===404)return null;if(!r.ok)throw Error('No se pudo leer contrato');return Buffer.from(await r.arrayBuffer())}
 async function putContract(id,cid,bytes){const r=await request(path(legalName(id,cid)),{method:'PUT',headers:{'Content-Type':'application/zip'},body:bytes});if(!r.ok)throw Error('No se pudo guardar contrato');return bytes}
 async function contracts(id){if(!key(id))throw Object.assign(Error('Identificador inválido'),{status:400});const prefix='V2-CONTRACT-'+id+'-';return (await names()).filter(n=>n.startsWith(prefix)&&n.endsWith('.zip')).map(n=>n.slice(prefix.length,-4)).filter(key)}
 function acceptName(id){if(!key(id))throw Object.assign(Error('Identificador inválido'),{status:400});return 'V3-ACCEPT-'+id+'.json'}
 async function acceptance(id){const r=await request(path(acceptName(id)));if(r.status===404)return null;if(!r.ok)throw Error('No se pudo consultar aceptación');return r.json()}
 async function accept(q,detail){const existing=await acceptance(q.id);if(existing)return existing;const data={quoteId:q.id,number:q.number,revision:q.revision,acceptedAt:new Date().toISOString(),...detail};if(await createExclusive(acceptName(q.id),{...data,schema:2,id:q.id}))return data;const winner=await acceptance(q.id);if(winner)return winner;throw Error('No se pudo registrar aceptación')}
 async function acceptedIds(){return (await names()).map(n=>n.match(/^V3-ACCEPT-([a-f0-9-]{36})\.json$/)?.[1]).filter(Boolean)}
 
 function metaName(id){if(!key(id))throw Object.assign(Error('Identificador inválido'),{status:400});return 'V5-LEGAL-'+id+'.json'}
 async function contractMeta(id){return readName(metaName(id))}
 async function saveContractMeta(c){if(!await createExclusive(metaName(c.id),{...c,schema:2}))throw Error('Registro contractual ya existe');return c}
 async function signature(id){const r=await request(path('V5-SIGN-'+id+'.json'));if(r.status===404)return null;if(!r.ok)throw Error('No se pudo consultar firma');return r.json()}
 async function markSigned(c,signedAt,evidence){const old=await signature(c.id);if(old)return old;const item={id:c.id,schema:2,signedAt,evidence};if(await createExclusive('V5-SIGN-'+c.id+'.json',item))return item;return signature(c.id)}
 async function contractIndex(){const ns=(await names()).filter(n=>/^V5-LEGAL-[a-f0-9-]{36}\.json$/.test(n)),out=[];for(let i=0;i<ns.length;i+=8){const batch=await Promise.all(ns.slice(i,i+8).map(readName));for(const c of batch.filter(Boolean)){const sig=await signature(c.id);out.push({...c,...(sig?{signedAt:sig.signedAt}:{}),...require('./contract-control').status({...c,signedAt:sig?.signedAt})})}}return out.sort((a,b)=>b.createdAt.localeCompare(a.createdAt))}
 async function corporateSignature(){const r=await request(path('EXENTIA-FIRMA-CORPORATIVA-v1.png'));if(!r.ok)throw Object.assign(Error('Firma corporativa no disponible'),{status:503});const bytes=Buffer.from(await r.arrayBuffer());if(bytes.length>4000000||bytes.length<24||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('Archivo de firma inválido');return bytes}
 return {corporateSignature,read,list,readActive,listActive,deleteQuote,write,changeDraft,archive,archivedIds,issue,getPack,putPack,getContract,putContract,contracts,acceptance,accept,acceptedIds,contractMeta,saveContractMeta,markSigned,contractIndex};
}
module.exports={token,store};