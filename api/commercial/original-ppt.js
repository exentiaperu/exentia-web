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

const SOCIALS=[
 ['Facebook','f','https://www.facebook.com/1528270507029002','EXENTIA Consulting Group'],
 ['Instagram','IG','https://www.instagram.com/exentia.pe/','@exentia.pe'],
 ['LinkedIn','in','https://www.linkedin.com/company/exentiaperu/','EXENTIA Consulting Group'],
 ['TikTok','♪','https://www.tiktok.com/@exentiaperu','@exentiaperu']
];
async function addSocialSlide(z,size){
 const pp='ppt/presentation.xml',rp='ppt/_rels/presentation.xml.rels',cp='[Content_Types].xml',sp='ppt/slides/slide12.xml',sr='ppt/slides/_rels/slide12.xml.rels';
 if(!size||!z.file(rp)||!z.file(cp)||!z.file('ppt/slides/_rels/slide11.xml.rels'))fail('La plantilla no permite añadir la diapositiva de contacto.');
 let p=await z.file(pp).async('string'),rels=await z.file(rp).async('string'),ct=await z.file(cp).async('string'),last=await z.file('ppt/slides/_rels/slide11.xml.rels').async('string');
 const layout=[...last.matchAll(/<Relationship\b[^>]*\/>/g)].map(m=>m[0]).find(t=>t.includes('/slideLayout"'));
 const target=layout&&/\bTarget="([^"]+)"/.exec(layout)?.[1];
 if(!target||!p.includes('</p:sldIdLst>')||!rels.includes('</Relationships>')||!ct.includes('</Types>')||z.file(sp))fail('No se pudo identificar la estructura de la plantilla de contacto.');
 const rid='rId'+(Math.max(0,...[...rels.matchAll(/\bId="rId(\d+)"/g)].map(m=>+m[1]))+1);
 const sid=Math.max(255,...[...p.matchAll(/<p:sldId\b[^>]*\bid="(\d+)"/g)].map(m=>+m[1]))+1;
 const W=+size[1],H=+size[2],x=v=>Math.round(v*W),y=v=>Math.round(v*H),fs=v=>Math.round(v*H/6858000*100);let id=1;
 const box=(name,l,t,w,h,fill,lines,link)=>'<p:sp><p:nvSpPr><p:cNvPr id="'+(++id)+'" name="'+esc(name)+'">'+(link?'<a:hlinkClick r:id="'+link+'"/>':'')+'</p:cNvPr><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="'+x(l)+'" y="'+y(t)+'"/><a:ext cx="'+x(w)+'" cy="'+y(h)+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'+(fill?'<a:solidFill><a:srgbClr val="'+fill+'"/></a:solidFill>':'<a:noFill/>')+'<a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr wrap="none" anchor="ctr" lIns="'+x(.012)+'" rIns="'+x(.008)+'" tIns="0" bIns="0"/><a:lstStyle/>'+(lines.length?lines:[['',12,'FFFFFF',false]]).map(([s,pt,col,b,align])=>'<a:p><a:pPr algn="'+(align||'l')+'"/><a:r><a:rPr lang="es-PE" sz="'+fs(pt)+'" b="'+(b?1:0)+'"><a:solidFill><a:srgbClr val="'+col+'"/></a:solidFill><a:latin typeface="Arial"/>'+'</a:rPr><a:t>'+esc(s)+'</a:t></a:r></a:p>').join('')+'</p:txBody></p:sp>';
 // Vector icons use native DrawingML paths, avoiding font-dependent symbols.
 const iconPaths=[
 'M14 22V13H17L17.5 9H14V7Q14 5 16 5H18V2H15Q10 2 10 7V9H7V13H10V22Z',
 'M7 2H17Q22 2 22 7V17Q22 22 17 22H7Q2 22 2 17V7Q2 2 7 2Z M7 5Q5 5 5 7V17Q5 19 7 19H17Q19 19 19 17V7Q19 5 17 5Z M12 7Q17 7 17 12Q17 17 12 17Q7 17 7 12Q7 7 12 7Z M12 10Q10 10 10 12Q10 14 12 14Q14 14 14 12Q14 10 12 10Z M17 6L19 6L19 8L17 8Z',
 'M3 9H7V22H3Z M3 2H7V6H3Z M10 9H14V11Q16 8 19 9Q23 9 23 15V22H19V15Q19 12 16 13Q14 13 14 16V22H10Z',
 'M14 2H18Q18 7 23 8V12Q20 12 18 10V17Q18 23 12 23Q6 23 6 17Q6 11 12 11V15Q10 15 10 17Q10 19 12 19Q14 19 14 17Z'
 ];
 const vector=(name,l,t,w,h,path,color,link)=>{if(!/^[MLQVHZ0-9.\s-]+$/.test(path))throw Error('Unsupported vector path command');const tokens=path.match(/[MLQVHZ]|-?\d+(?:\.\d+)?/g);let i=0,cmd='',cx=0,cy=0,xml='';const pt=(a,b)=>'<a:pt x="'+Math.round(a*1000)+'" y="'+Math.round(b*1000)+'"/>';while(i<tokens.length){if(/^[MLQVHZ]$/.test(tokens[i]))cmd=tokens[i++];if(cmd==='Z'){xml+='<a:close/>';cmd='';continue;}if(cmd==='M'||cmd==='L'){cx=+tokens[i++];cy=+tokens[i++];const tag=cmd==='M'?'moveTo':'lnTo';xml+='<a:'+tag+'>'+pt(cx,cy)+'</a:'+tag+'>';if(cmd==='M')cmd='L';}else if(cmd==='H'||cmd==='V'){if(cmd==='H')cx=+tokens[i++];else cy=+tokens[i++];xml+='<a:lnTo>'+pt(cx,cy)+'</a:lnTo>';}else if(cmd==='Q'){const a=+tokens[i++],b=+tokens[i++];cx=+tokens[i++];cy=+tokens[i++];xml+='<a:quadBezTo>'+pt(a,b)+pt(cx,cy)+'</a:quadBezTo>';}else throw Error('Invalid icon path');}return '<p:sp><p:nvSpPr><p:cNvPr id="'+(++id)+'" name="'+esc(name)+'">'+(link?'<a:hlinkClick r:id="'+link+'"/>':'')+'</p:cNvPr><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="'+x(l)+'" y="'+y(t)+'"/><a:ext cx="'+x(w)+'" cy="'+y(h)+'"/></a:xfrm><a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="l" t="t" r="r" b="b"/><a:pathLst><a:path w="24000" h="24000">'+xml+'</a:path></a:pathLst></a:custGeom><a:solidFill><a:srgbClr val="'+color+'"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>';};
 let shapes='';
 [0,1,2].forEach(i=>{shapes+=vector('Marca EXENTIA '+i,.055+i*.019,.065-i*.008,.025,.075+i*.008,'M7 24L0 24L15 0L22 0Z',['168BFF','0871E5','0054B5'][i]);});
 shapes+=box('Marca',.125,.055,.82,.075,null,[['EXENTIA  /  CONSULTING GROUP',17,'AFCBE8',true]])+box('Título',.055,.18,.89,.12,null,[['Conectemos.',40,'FFFFFF',true]])+box('Subtítulo',.055,.30,.89,.07,null,[['Síguenos y conoce nuestras novedades y servicios.',20,'D6E5F5',false]]);
 SOCIALS.forEach(([name,mark,url,handle],i)=>{const l=.065+(i%2)*.45,t=.42+Math.floor(i/2)*.19,rel='rId'+(i+2);shapes+=box(name+' tarjeta',l,t,.435,.145,'FFFFFF',[],rel)+vector(name+' icono',l+.025,t+.033,.045,.08,iconPaths[i],['1877F2','C13584','0A66C2','101827'][i],rel)+box(name,l+.09,t,.335,.145,null,[[name,20,'0B1F3A',true],[handle,13,'475569',false]],rel)});
 shapes+=box('Web',.055,.86,.19,.08,null,[['exentia.pe',17,'FFFFFF',true]],'rId6')+box('Correo',.25,.86,.69,.08,null,[['contacto@exentia.pe',17,'FFFFFF',true]],'rId7');
 const ns='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 z.file(sp,'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="'+ns+'" showMasterSp="0"><p:cSld name="Redes y contacto"><p:bg><p:bgPr><a:solidFill><a:srgbClr val="0B1F3A"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'+shapes+'</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>');
 z.file(sr,'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+ns+'/slideLayout" Target="'+esc(target)+'"/>'+[...SOCIALS.map(a=>a[2]),'https://exentia.pe/','mailto:contacto@exentia.pe'].map((url,i)=>'<Relationship Id="rId'+(i+2)+'" Type="'+ns+'/hyperlink" Target="'+esc(url)+'" TargetMode="External"/>').join('')+'</Relationships>');
 z.file(pp,p.replace('</p:sldIdLst>','<p:sldId id="'+sid+'" r:id="'+rid+'"/></p:sldIdLst>'));
 z.file(rp,rels.replace('</Relationships>','<Relationship Id="'+rid+'" Type="'+ns+'/slide" Target="slides/slide12.xml"/></Relationships>'));
 z.file(cp,ct.replace('</Types>','<Override PartName="/ppt/slides/slide12.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>'));
}

async function fill(bytes,q){
 let z;try{z=await JSZip.loadAsync(bytes)}catch(e){fail('La plantilla recibida no es un PowerPoint válido.')}const v=replacements(q),names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n));
 if(names.length!==11)fail('La plantilla madre no coincide con la versión aprobada.');
 const presentation=await z.file('ppt/presentation.xml').async('string');const size=/<p:sldSz\b[^>]*\bcx="(\d+)"[^>]*\bcy="(\d+)"/.exec(presentation);const seen=new Set();for(const name of names){let xml=await z.file(name).async('string');xml=xml.replace(/\{\{([A-Z_]+)\}\}/g,(_,k)=>{if(!(k in v))fail('Campo de plantilla desconocido: '+k);seen.add(k);return esc(v[k])});if(size&&xml.includes('</p:spTree>')){const w=Number(size[1]),h=Number(size[2]),unit=Math.round(h*.009),x=w-unit*9,y=unit*3;const shape=(id,off,height,color)=>'<p:sp><p:nvSpPr><p:cNvPr id="'+id+'" name="EXENTIA corporate mark '+id+'"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm rot="1200000"><a:off x="'+(x+off*unit)+'" y="'+(y+(5-height)*unit)+'"/><a:ext cx="'+unit+'" cy="'+height*unit+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="'+color+'"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>';const ids=[...xml.matchAll(/<p:cNvPr\b[^>]*\bid="(\d+)"/g)].map(m=>Number(m[1]));const id=Math.max(0,...ids)+1;xml=xml.replace('</p:spTree>',shape(id,0,3,'FFFFFF')+shape(id+1,2,4,'FFFFFF')+shape(id+2,4,5,'FFFFFF')+'</p:spTree>');}z.file(name,xml)}
 for(const k of Object.keys(v).filter(k=>k!=='remove'))if(!seen.has(k))fail('Falta campo en la plantilla madre: '+k);
 if(v.remove.length){const p='ppt/presentation.xml';let xml=await z.file(p).async('string');for(const n of v.remove)xml=xml.replace(new RegExp('<p:sldId\\b[^>]*\\br:id="rId'+(n+1)+'"[^>]*/>','g'),'');z.file(p,xml)}
 await addSocialSlide(z,size);
 return z.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
}
// Adapt the actual approved master by stable shape IDs, preserving media, layout and typography.
function formalShapes(q){
 const d=q.data,f=d.formulario,formal=require('./formalization'),personal=f.perfilCliente==='sin-negocio',nr=f.regimen==='NRUS';
 const service=personal?'DECLARACIÓN ANUAL PERSONAL':d.net?'SERVICIO CONTABLE Y TRIBUTARIO':'FORMALIZACIÓN DE NEGOCIO';
 const ref=q.number?q.number+' · Rev. '+String(q.revision??0).padStart(2,'0'):'VISTA PREVIA · SIN NUMERACIÓN';
 const title=personal?'Rentas personales | FV 709':f.regimen==='Por definir'?'Régimen por evaluar':f.regimen;
 const lines=formal.scope(d).join(' ').replace(/\s+/g,' ').trim(),chunks=[];let part='';
 for(const word of lines.split(' ')){if(part.length+word.length+1>150&&part){chunks.push(part);part=''}part+=(part?' ':'')+word}if(part)chunks.push(part);
 const m={1:{7:service,9:personal?'Asesoría profesional para cumplir tus obligaciones personales.':'Acompañamiento tributario y contable según el alcance de tu negocio.',13:d.empresa,14:ref},2:{4:personal?'Una gestión profesional de tu declaración anual.':'Servicios ajustados a la realidad y obligaciones de tu negocio.',7:'Tu necesidad',8:personal?'Declaración anual de rentas personales.':(f.perfilCliente==='sin-ruc'?'Emprendimiento por formalizar.':'Persona natural con negocio.'),11:'Alcance acordado',12:'Servicios incluidos según la cotización formal.',15:'Acompañamiento',16:'Coordinación, información y atención según alcance.',17:'Información clara',18:'Una sola coordinación',19:'Cumplimiento oportuno',21:'La propuesta detalla los servicios, honorarios y condiciones que acordaremos contigo.'},3:{2:'02',3:'ALCANCE DEL SERVICIO',4:personal?'Preparación de la declaración anual de rentas personales.':'Detalle de los servicios profesionales incluidos.',5:'Servicio 01',6:chunks[0]||'Según cotización formal.',8:chunks[1]?'Servicio 02':'',9:chunks[1]||'',11:chunks[2]?'Servicio 03':'',12:chunks[2]||'',14:chunks[3]?'Servicio 04':'',15:chunks[3]||'',17:chunks[4]?'Servicio 05':'',18:chunks[4]||'',20:chunks.length>5?'El alcance completo se detalla en la cotización formal.':'Los servicios adicionales requieren aprobación previa.'},5:{2:'03',3:personal?'DECLARACIÓN ANUAL':'CUMPLIMIENTO TRIBUTARIO',4:'Obligaciones según régimen y alcance contratado.',5:'Perfil',6:formal.profile(d),8:'Régimen / servicio',9:title,11:personal?'Información':nr?'Cuota mensual':'Declaraciones',12:personal?'Revisión de la información personal proporcionada.':nr?'Revisión de obligaciones y cuota del Nuevo RUS, si está contratada.':'Declaraciones mensuales según obligaciones y alcance pactado.',14:personal?'Presentación':'Registros',15:personal?'Según la documentación y alcance acordados.':nr?'El Nuevo RUS no exige libros contables ni FV 621.':'SIRE y registros electrónicos cuando correspondan y estén incluidos.',17:'Coordinación',18:'Entrega de información y aprobación del cliente según el servicio.',20:'No se incluyen obligaciones ni trámites ajenos al alcance acordado.'},9:{2:'04',3:'CONDICIONES COMERCIALES',4:'Propuesta válida por '+d.vigencia+' días calendario desde la emisión.',7:'Forma de pago',8:(f.condPago||'Según coordinación y alcance.').slice(0,85),11:'Inicio del servicio',12:(f.inicioServicio||'Previa aceptación y coordinación.').slice(0,85),15:'Servicios extra',16:'Se cotizan y aprueban por separado.',17:'El cliente entrega información completa y oportuna; EXENTIA atiende el alcance pactado.',18:'Las condiciones completas y las exclusiones figuran en la cotización formal.'},10:{2:'05',3:'INVERSIÓN',4:'Honorarios profesionales expresados en soles, más IGV.',6:d.net?'SERVICIO MENSUAL':personal?'DJ ANUAL PERSONAL':'SERVICIOS INICIALES',7:fee(d.net||d.setup||d.annual,'PEN'),8:'Total: '+fmt((d.net||d.setup||d.annual)*1.18,'PEN'),9:d.net?'Facturación mensual.':'Honorario por servicio.',10:'SERVICIOS INICIALES',11:d.net&&d.setup?fee(d.setup,'PEN'):'No contratado',12:d.net&&d.setup?'Pago único.':'Sin cobro adicional.',14:'DECLARACIÓN ANUAL',15:d.net&&d.annual?fee(d.annual,'PEN'):'Según alcance',16:d.net&&d.annual?'Honorario independiente.':personal?'Incluida arriba.':'Sin cargo separado.'},11:{4:personal?'Te acompañamos para cumplir tus obligaciones con claridad y oportunidad.':'Te acompañamos para que tu negocio cumpla, crezca y tome mejores decisiones.',6:'Una sola coordinación. Un mismo estándar. Acompañamiento profesional.',10:'Más que cumplir obligaciones.'}};
 return {map:m,keep:[1,2,3,5,9,10,11]};
}
function replaceShapeText(xml,id,value){
 let found=false;
 const out=xml.replace(/<p:sp(?:\s[^>]*)?>[\s\S]*?<\/p:sp>/g,shape=>{
  if(!new RegExp('<p:cNvPr\\b[^>]*\\bid="'+id+'"').test(shape))return shape;
  let first=true;found=true;
  return shape.replace(/<a:t(?:\s[^>]*)?>[\s\S]*?<\/a:t>/g,()=>{if(!first)return '<a:t></a:t>';first=false;return '<a:t>'+esc(value)+'</a:t>'});
 });
 if(!found)fail('La plantilla madre cambió: no se encontró el campo '+id);
 return out;
}
async function fillFormal(bytes,q){
 let z;try{z=await JSZip.loadAsync(bytes)}catch(e){fail('La plantilla madre no es un PowerPoint válido.')}
 const names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n));if(names.length!==11)fail('La plantilla madre no coincide con la versión aprobada.');
 const pp='ppt/presentation.xml',rp='ppt/_rels/presentation.xml.rels';let p=await z.file(pp).async('string');const rels=await z.file(rp).async('string'),size=/<p:sldSz\b[^>]*\bcx="(\d+)"[^>]*\bcy="(\d+)"/.exec(p);
 const {map,keep}=formalShapes(q),byRel=new Map();for(const tag of rels.match(/<Relationship\b[^>]*\/>/g)||[]){const id=/\bId="([^"]+)"/.exec(tag)?.[1],n=/\bTarget="(?:\/ppt\/)?slides\/slide(\d+)\.xml"/.exec(tag)?.[1];if(id&&n)byRel.set(id,Number(n));}
 let count=0;p=p.replace(/<p:sldId\b[^>]*\/>/g,tag=>{const id=/\br:id="([^"]+)"/.exec(tag)?.[1];if(!keep.includes(byRel.get(id)))return '';count++;return tag});if(count!==keep.length)fail('No se pudo identificar el orden de la plantilla madre.');
 z.file(pp,p);for(const n of keep){const path='ppt/slides/slide'+n+'.xml';let xml=await z.file(path).async('string');for(const [id,value] of Object.entries(map[n]||{}))xml=replaceShapeText(xml,id,value);if(/\{\{[A-Z_]+\}\}/.test(xml))fail('Quedaron campos sin personalizar en la diapositiva '+n);z.file(path,xml);}
 await addSocialSlide(z,size);return z.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
}

async function graph(t,url,options={},deadline=Date.now()+20000){
 const remaining=deadline-Date.now();
 if(remaining<=0)fail('Microsoft 365 excedió el tiempo disponible para preparar el documento.');
 try{return await fetch(url,{...options,headers:{Authorization:'Bearer '+t,...options.headers},signal:AbortSignal.timeout(Math.min(remaining,25000))})}
 catch(e){fail('No se pudo conectar con Microsoft 365. Reintenta la descarga; tus datos permanecen guardados.')}
}
async function originalFile(q,type){
 if(type==='quote')return oldFile(q,type);
 if(!['pptx','presentation'].includes(type))throw Object.assign(Error('Formato no disponible'),{status:400});
 let stage='autenticación';
 try{
 const t=await token(),site=process.env.EXENTIA_SITE_ID,deadline=Date.now()+30000;
 if(!site)fail('Conexión SharePoint no configurada.');
 let bytes,name;
 {
 stage='lectura plantilla';
 const source='https://graph.microsoft.com/v1.0/sites/'+encodeURIComponent(site).replace(/%2C/g,',')+'/drive/root:/EXENTIA/Cotizaciones/EXENTIA_Plantilla_Madre_v4.pptx:/content';
 let r=await graph(t,source,{},deadline);
 if(!r.ok){r=await graph(t,'https://graph.microsoft.com/v1.0/drives/'+encodeURIComponent(DRIVE)+'/items/'+encodeURIComponent(ITEM)+'/content',{},deadline);}
 if(!r.ok)fail('No se pudo leer la plantilla original en la carpeta de cotizaciones (Microsoft 365: '+r.status+'). La cotización permanece guardada.');
 stage='personalización PPTX';bytes=await (q.data.formalizacion?fillFormal:fill)(Buffer.from(await r.arrayBuffer()),q);name=String(q.data.empresa||'cliente').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9_-]+/g,'-').slice(0,60)+'-Propuesta';}
 if(type==='pptx')return {bytes,mime:MIME,filename:name+'.pptx'};
 const base='https://graph.microsoft.com/v1.0/sites/'+encodeURIComponent(site).replace(/%2C/g,',')+'/drive/root:/EXENTIA/Cotizaciones/'+encodeURIComponent('V4-PREVIEW-'+randomUUID()+'.pptx');let attempted=false;
 try{
 stage='carga temporal';attempted=true;
 const put=await graph(t,base+':/content',{method:'PUT',headers:{'Content-Type':MIME},body:bytes},deadline);if(!put.ok)fail('No se pudo preparar la presentación PDF (Microsoft 365: '+put.status+').');
 stage='conversión PDF';
 const item=await put.json().catch(()=>({}));const drive=item.parentReference?.driveId;const itemUrl=item.id&&drive?'https://graph.microsoft.com/v1.0/drives/'+encodeURIComponent(drive)+'/items/'+encodeURIComponent(item.id):null;
 const pdf=await graph(t,itemUrl?itemUrl+'/content?format=pdf':base+':/content?format=pdf',{},deadline);if(!pdf.ok)fail('Microsoft 365 no pudo convertir la presentación (HTTP '+pdf.status+').');const result=Buffer.from(await pdf.arrayBuffer());if(result.subarray(0,5).toString()!=='%PDF-')fail('Conversión PDF no válida.');return {bytes:result,mime:'application/pdf',filename:name+'.pdf',presentationMode:'original'};
 }finally{if(attempted){try{await graph(t,base,{method:'DELETE'},Date.now()+2000)}catch(_){console.warn('[EXENTIA PPT] No se confirmó limpieza del archivo temporal.')}}}
 }catch(e){
 // Only presentations have an independent rendering path. Never substitute the
 // editable corporate PPTX or change stored quotes, their terms or numbering.
 console.warn('[EXENTIA PPT] Fallo en etapa: '+stage+'; código: '+(e?.status||'conexión/generación'));
 if(type!=='presentation')throw e;
 const file=await oldFile({...q,alternatePresentation:true},'presentation');
 return {...file,filename:file.filename.replace(/\.pdf$/i,'-Alternativa.pdf'),presentationMode:'alternate'};
 }
}
async function originalPackage(q){if(!q.number)throw Object.assign(Error('Emite primero'),{status:400});const z=new JSZip();for(const k of ['quote','pptx','presentation']){const f=await originalFile(q,k);z.file(f.filename,f.bytes)}return z.generateAsync({type:'nodebuffer',compression:'DEFLATE'})}
module.exports={fill,fillFormal,formalShapes,replaceShapeText,replacements,originalFile,originalPackage};
