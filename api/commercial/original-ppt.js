'use strict';
const JSZip=require('jszip');
const {randomUUID}=require('node:crypto');
const {token}=require('./storage');
const {proposalFile:oldFile}=require('./documents');
const DRIVE='b!lbAeJClRUEamecANjS478Zx4BazCRhhGhZTnqssFFzAZxw6dqz_sRrhp4IHH_BrU',ITEM='01EYOQQF3E6N5PTPJSBRFK7UAAB65RPAVK',MIME='application/vnd.openxmlformats-officedocument.presentationml.presentation';
const esc=x=>String(x??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const fmt=(v,c)=>(c==='USD'?'US$ ':'S/ ')+Number(v||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const fee=(v,c)=>fmt(v,c)+' + IGV';
function fail(m){throw Object.assign(Error(m),{status:503})}
function replacements(q){
 const d=q.data,g=q.kind==='group',members=g?d.members:[d],c=d.currency,sum=k=>members.reduce((s,m)=>s+Number(m[k]||0),0);
 const labor=members.filter(m=>m.pricing.mode!=='none'),account=members.filter(m=>m.formulario.servicio!=='Planillas y laboral'),f=members[0].formulario;
 const annual=d.annual||0,acc=sum('acc'),pay=sum('payroll'),extra=sum('laborExtra'),terms=[];
 if(g)terms.push('Tarifa grupal condicionada a permanencia. Detalle por empresa en cotización.');
 else if(d.pct)terms.push('Beneficio comercial: '+fmt(d.normal-d.net,c)+'.');
 if(!g&&d.promo)terms.push('Promoción '+d.promoMonths+' meses: '+fee(d.promotional,c)+'.');
 if(d.setup)terms.push('Implementación: '+fee(d.setup,c)+'.');
 if(d.regularization)terms.push('Regularización: '+fee(d.regularization,c)+'.');
 return {SERVICE:account.length?'OUTSOURCING CONTABLE':'GESTIÓN DE PLANILLAS',CLIENT:d.empresa,REFERENCE:q.number?q.number+' · Rev. '+String(q.revision).padStart(2,'0'):'VISTA PREVIA · SIN NUMERACIÓN',SOFTWARE:g?'el sistema acordado':f.software||'el sistema acordado',EEFF:g?'Según alcance individual.':f.eeff==='No contratado'?'No incluidos en esta propuesta.':'Periodicidad: '+(f.eeff||'trimestral')+'.',LABOR_TERMS:g?'Hasta 5 trabajadores por empresa; adicionales según tarifa pactada.':labor.length?'Base hasta 5 trabajadores. Desde el sexto: '+fee(d.unit,c)+' por trabajador/mes, según alcance.':'No contratado.',MONTHLY:'Honorario mensual: '+fee(d.net,c),ACCOUNTING:account.length?fee(acc,c):'No contratado',ACCOUNTING_DETAIL:'Honorario recurrente mensual.',COMMERCIAL_TERMS:terms.join(' ')||'Honorarios expresados más IGV.',PAYROLL:labor.length?(pay?fee(pay,c):'Incluido'):'No contratado',PAYROLL_DETAIL:g?'Según alcance por empresa.':labor.length?((d.pricing.mode==='included'?'Base incluida. ':'Hasta 5 trabajadores. ')+(extra?'Adicionales: '+fee(extra,c)+'.':'')):'No incluido en esta propuesta.',ANNUAL:annual?fee(annual,c):'No contratado',ANNUAL_DETAIL:annual?'Una mensualidad adicional. Facturación anual.':'No incluido.',remove:account.length?(labor.length?[]:[8]):[2,3,4,5,6,7]};
}
async function fill(bytes,q){
 let z;try{z=await JSZip.loadAsync(bytes)}catch(e){fail('La plantilla recibida no es un PowerPoint válido.')}const v=replacements(q),names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n));
 if(names.length!==11)fail('La plantilla madre no coincide con la versión aprobada.');
 const presentation=await z.file('ppt/presentation.xml').async('string');const size=/<p:sldSz\b[^>]*\bcx="(\d+)"[^>]*\bcy="(\d+)"/.exec(presentation);const seen=new Set();for(const name of names){let xml=await z.file(name).async('string');xml=xml.replace(/\{\{([A-Z_]+)\}\}/g,(_,k)=>{if(!(k in v))fail('Campo de plantilla desconocido: '+k);seen.add(k);return esc(v[k])});if(size&&xml.includes('</p:spTree>')){const w=Number(size[1]),h=Number(size[2]),unit=Math.round(h*.009),x=w-unit*9,y=unit*3;const shape=(id,off,height,color)=>'<p:sp><p:nvSpPr><p:cNvPr id="'+id+'" name="EXENTIA corporate mark '+id+'"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm rot="1200000"><a:off x="'+(x+off*unit)+'" y="'+(y+(5-height)*unit)+'"/><a:ext cx="'+unit+'" cy="'+height*unit+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="'+color+'"/></a:solidFill><a:ln w="9000"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></p:spPr></p:sp>';const ids=[...xml.matchAll(/<p:cNvPr\b[^>]*\bid="(\d+)"/g)].map(m=>Number(m[1]));const id=Math.max(0,...ids)+1;xml=xml.replace('</p:spTree>',shape(id,0,3,'1478EE')+shape(id+1,2,4,'0863CB')+shape(id+2,4,5,'0755B7')+'</p:spTree>');}z.file(name,xml)}
 for(const k of Object.keys(v).filter(k=>k!=='remove'))if(!seen.has(k))fail('Falta campo en la plantilla madre: '+k);
 if(v.remove.length){const p='ppt/presentation.xml';let xml=await z.file(p).async('string');for(const n of v.remove)xml=xml.replace(new RegExp('<p:sldId\\b[^>]*\\br:id="rId'+(n+1)+'"[^>]*/>','g'),'');z.file(p,xml)}
 return z.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
}
async function graph(t,url,options={}){try{return await fetch(url,{...options,headers:{Authorization:'Bearer '+t,...options.headers},signal:AbortSignal.timeout(25000)})}catch(e){fail('No se pudo conectar con Microsoft 365. Reintenta la descarga; tus datos permanecen guardados.')}}
async function originalFile(q,type){
 if(type==='quote')return oldFile(q,type);
 if(!['pptx','presentation'].includes(type))throw Object.assign(Error('Formato no disponible'),{status:400});
 const t=await token(),site=process.env.EXENTIA_SITE_ID;
 if(!site)fail('Conexión SharePoint no configurada.');
 const source='https://graph.microsoft.com/v1.0/sites/'+encodeURIComponent(site).replace(/%2C/g,',')+'/drive/root:/EXENTIA/Cotizaciones/EXENTIA_Plantilla_Madre_v4.pptx:/content';
 let r=await graph(t,source);
 if(!r.ok){r=await graph(t,'https://graph.microsoft.com/v1.0/drives/'+encodeURIComponent(DRIVE)+'/items/'+encodeURIComponent(ITEM)+'/content');}
 if(!r.ok)fail('No se pudo leer la plantilla original en la carpeta de cotizaciones (Microsoft 365: '+r.status+'). La cotización permanece guardada.');
 const bytes=await fill(Buffer.from(await r.arrayBuffer()),q),name=String(q.data.empresa||'cliente').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9_-]+/g,'-').slice(0,60)+'-Propuesta';
 if(type==='pptx')return {bytes,mime:MIME,filename:name+'.pptx'};
 const base='https://graph.microsoft.com/v1.0/sites/'+encodeURIComponent(site).replace(/%2C/g,',')+'/drive/root:/EXENTIA/Cotizaciones/'+encodeURIComponent('V4-PREVIEW-'+randomUUID()+'.pptx');let uploaded=false;
 try{const put=await graph(t,base+':/content',{method:'PUT',headers:{'Content-Type':MIME},body:bytes});if(!put.ok)fail('No se pudo preparar la presentación PDF; descarga el PPTX.');uploaded=true;const pdf=await graph(t,base+':/content?format=pdf');if(!pdf.ok)fail('Microsoft 365 no pudo convertir la presentación; descarga el PPTX original.');const result=Buffer.from(await pdf.arrayBuffer());if(result.subarray(0,5).toString()!=='%PDF-')fail('Conversión PDF no válida; descarga el PPTX.');return {bytes:result,mime:'application/pdf',filename:name+'.pdf'};}finally{if(uploaded){try{await graph(t,base,{method:'DELETE'})}catch(_){}}}
}
async function originalPackage(q){if(!q.number)throw Object.assign(Error('Emite primero'),{status:400});const z=new JSZip();for(const k of ['quote','pptx','presentation']){const f=await originalFile(q,k);z.file(f.filename,f.bytes)}return z.generateAsync({type:'nodebuffer',compression:'DEFLATE'})}
module.exports={fill,replacements,originalFile,originalPackage};
