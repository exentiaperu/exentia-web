'use strict';
const {randomUUID}=require('node:crypto');
const engine=require('./pricing');
const round=x=>Math.round(x*100)/100;
const err=message=>{throw Object.assign(new Error(message),{status:400})};
const string=(v,len=180)=>String(v??'').trim().slice(0,len);
const nonneg=(v,name,max=1e9)=>{const n=Number(v??0);if(!Number.isFinite(n)||n<0||n>max)err('Valor inválido: '+name);return n};
const key=s=>/^[a-f0-9-]{36}$/.test(String(s));
const numeric=['ingresosBrutosPrevMonto','ingresosNetosPrevMonto','ingresosActualMonto','uitTributariaMonto','ingresosConfirmados','itanAplica','obligacionesExtra','ventas','compras','ventasMonto','movbanco','bancos','trabajadores','sedes','cierre','reuniones','importaciones','importMonto','exportaciones','exportMonto','noDomic','detPagar','detCobrar','retenciones','percepciones','monedaOps','vinculadas','otrosReg','sku','movInventario','activos','altasActivos','centros','comisiones','horasExtra','variables','nocturnos','altas','bajas','subsidios','reportes','atrasados','fiscalizaciones','entregables','partes','periodos','honorarioAbogada'];
const textual=['empresa','ruc','contacto','correo','tipo','servicio','software','docs','payMode','frecuencia','asistencia','regLaboral','eeff','automatizacion','responsable','obs','urgencia','alcance','gestionLegal','regimen','direccion','representante','dni','inicio','fin','condPago','representanteExentia','dniExentia'];
function cleanForm(d){if(!d||typeof d!=='object')err('Falta diagnóstico');const o={};numeric.forEach(k=>{const amount=k.endsWith('Monto')||k==='honorarioAbogada';o[k]=nonneg(d[k],k,amount?1e10:1000000);if(!amount&&!Number.isInteger(o[k]))err('Ingresa cantidad entera: '+k)});textual.forEach(k=>o[k]=string(d[k],['obs','alcance','condPago','direccion'].includes(k)?1000:180));for(const k of ['estadoRuc','condicionRuc','actividadEconomica','inicioActividades','marcoContable'])o[k]=string(d[k],180);for(const k of ['ejercicio','ventasNetasDJ','activosNetos','activosNetosReporte','inventarioMonto','ppeMonto'])o[k]=d[k]===''||d[k]==null?null:nonneg(d[k],k,1e10);for(const k of ['ingresosBrutosPrevMonto','ingresosNetosPrevMonto','ingresosActualMonto'])if(d[k]===''||d[k]==null)o[k]=null;if(o.ingresosBrutosPrevMonto===null)o.ingresosConfirmados=0;o.rec=(Array.isArray(d.rec)?d.rec:[]).map(x=>string(x,90)).slice(0,30);o.pun=(Array.isArray(d.pun)?d.pun:[]).map(x=>string(x,90)).slice(0,20);if(!o.empresa)err('Ingresa la empresa');if(o.ruc&&!/^\d{11}$/.test(o.ruc))err('RUC debe contener 11 dígitos');if(['comisiones','horasExtra','variables','nocturnos'].some(k=>o[k]>o.trabajadores))err('Particularidades superan la cantidad de trabajadores');if(!['none','separate','included'].includes(o.payMode))o.payMode='none';return o}
function individual(body){
 if(body.formulario?.perfilCliente)return require('./formalization').estimate(body);
 const f=cleanForm(body.formulario), p=engine(f), tier=Number(body.tier??1);
 if(/^10\d{9}$/.test(f.ruc)&&f.tipo!=='puntual'&&f.servicio!=='Planillas y laboral')err('Para RUC 10 con negocio utiliza el cotizador Persona natural, con los mínimos comerciales por régimen. Las cotizaciones emitidas se conservan en el historial.');
 if(![0,1,2].includes(tier))err('Selecciona tarifa válida');
 if(f.tipo==='puntual')err('Utiliza el diagnóstico de servicios puntuales original; la nueva emisión corresponde a servicios recurrentes.');
 if(p.mode!=='none'&&!f.trabajadores)err('Indica la cantidad de trabajadores');
 const pct=nonneg(body.discount,'descuento',10), promo=nonneg(body.promo,'promoción',10), months=nonneg(body.promoMonths,'meses de promoción',12);
 if(![0,5,10].includes(pct)||pct&&tier!==0||pct&&promo)err('Descuento excepcional solo 5% o 10% sobre mínimo, sin acumular');
 if(promo&&(!Number.isInteger(months)||months<1||months>6))err('Promoción de 1 a 6 meses');
 const currency=body.currency==='USD'?'USD':'PEN', fx=currency==='USD'?nonneg(body.fx,'tipo de cambio',20):1;if(currency==='USD'&&fx<.1)err('Tipo de cambio acordado requerido');
 const acc=round(p.ac[tier]/fx), payroll=round(p.charged[tier]/fx), normal=round(acc+payroll);
 const net=round(normal*(1-pct/100)), promotional=round(net*(1-promo/100)), floor=round(p.floor/fx);
 const setup=round(nonneg(body.setup,'implementación')), regularization=round(nonneg(body.regularization,'regularización'));
 const labels={importaciones:'importaciones o exportaciones',monedaOps:'operaciones en moneda extranjera',noDomic:'operaciones con no domiciliados',centros:'centros de costos',activos:'activos fijos',sku:'productos o SKU',vinculadas:'operaciones con vinculadas'};const warnings=[...p.tax.warnings,...p.missing.map(x=>'Falta cantidad: '+(labels[x]||x))];if(p.detEstimated)warnings.push('Detracciones del cliente: volumen referencial estimado internamente; no requiere detalle de facturas para cotizar.');
 if(f.atrasados>0&&!regularization)warnings.push('Regularización pendiente de cotizar');
 if(f.fiscalizaciones>0)warnings.push('Fiscalización vigente: definir alcance extraordinario');
 if(net<floor||promotional<floor)warnings.push('Honorario por debajo del piso estimado; revisar alcance.');
 if(pct&&!p.allowed.includes(pct))warnings.push('Descuento excepcional fuera del límite estimado.');
 return {empresa:f.empresa,ruc:f.ruc,contacto:f.contacto,formulario:f,pricing:p,tier,currency,fx,acc,payroll,baseLabor:round(p.laborBase[tier]/fx),laborExtra:round(p.extraCharge/fx),unit:round(p.unit/fx),normal,net,pct,promo,promoMonths:promo?months:0,promotional,floor,setup,regularization,warnings,annual:p.tax.annual?net:0,igv:round(net*.18),total:round(net*1.18),vigencia:Math.max(1,Math.floor(nonneg(body.vigencia??15,'vigencia',365))),duracion:Math.max(1,Math.floor(nonneg(body.duracion??12,'duración',60)))};
}
function group(body,records){
 const ids=body.members, prior=body.parent?records.find(q=>q.id===body.parent&&q.kind==='group'):null;if(!Array.isArray(ids)||ids.length<(prior?1:2)||ids.length>30||new Set(ids.map(x=>x.id)).size!==ids.length)err(prior?'Selecciona al menos una empresa restante':'Selecciona entre 2 y 30 empresas distintas');
 const requested=ids.map(x=>records.find(q=>q.id===x.id)).filter(Boolean), identity=x=>x.ruc||x.empresa.toLowerCase(), removed=!!prior&&prior.data.members.some(old=>!requested.some(q=>identity(q.data)===identity(old))), withdrawal=removed?prior.data.withdrawal:body.withdrawal==='scale'?'scale':'restore', capFor=n=>n<2?0:n===2?5:n===3?7:n===4?8:10;
 const members=ids.map(m=>{const q=records.find(x=>x.id===m.id);if(!q||q.kind!=='individual')err('Cotización individual no encontrada');if(q.data.formalizacion)err('Las propuestas de persona natural no se integran en grupos económicos');if(q.data.pct||q.data.promo)err('Usa una tarifa ordinaria, sin otros descuentos');const asked=nonneg(m.discount,'descuento grupal',10), previous=prior?.data.members.find(old=>identity(old)===identity(q.data)), p=removed?(withdrawal==='restore'?0:Math.min(asked,previous?.groupDiscount??0,capFor(ids.length))):asked, net=round(q.data.normal*(1-p/100));return {...q.data,source:q.id,groupDiscount:p,net,annual:q.data.annual?net:0,igv:round(net*.18),total:round(net*1.18)}});
 if(new Set(members.map(m=>m.currency)).size!==1)err('Todas las empresas deben usar la misma moneda');
 if(new Set(members.map(m=>m.ruc||m.empresa.toLowerCase())).size!==members.length)err('No dupliques empresas');
 const sum=k=>round(members.reduce((a,b)=>a+b[k],0)),normal=sum('normal'),net=sum('net'), cap=capFor(members.length), effective=normal?round((normal-net)/normal*100):0;
 const warnings=members.flatMap(m=>[...m.warnings.map(w=>m.empresa+': '+w),...(m.net<m.floor?[m.empresa+': bajo el piso estimado']:[])]);
 if(effective>cap)warnings.push('Descuento grupal mayor al orientativo de '+cap+'%; requiere revisión');
 return {empresa:string(body.empresa)||'Grupo empresarial',members,currency:members[0].currency,normal,net,annual:sum('annual'),igv:sum('igv'),total:sum('total'),effective,cap,withdrawal,withdrawalApplied:removed,warnings,setup:sum('setup'),regularization:sum('regularization'),vigencia:15,duracion:12};
}
function create(body,records,clock=new Date()) {
 const kind=body.kind==='group'?'group':'individual', data=kind==='group'?group(body,records):individual(body), issue=body.action==='issue';
 const prior=body.parent?records.find(q=>q.id===body.parent):null;
 if(prior&&!!prior.data.formalizacion!==!!data.formalizacion)err('No se puede cambiar el tipo de cotización de origen');
 if(body.parent&&(!prior||prior.kind!==kind))err('No se encontró la versión de origen');
 if(issue){if(kind==='individual'&&data.formulario.inicio&&data.formulario.fin&&data.formulario.fin<data.formulario.inicio)err('La fecha de término no puede ser anterior al inicio');if(data.warnings.some(w=>w.includes('piso estimado')||w.includes('fuera del límite')||w.includes('Falta cantidad')))err('Completa el diagnóstico o ajusta el precio antes de emitir.');if(!body.reviewed)err('Confirma que revisaste los supuestos y el alcance.');}
 const id=body.requestId&&key(body.requestId)?body.requestId:randomUUID(),createdAt=clock.toISOString(),year=new Intl.DateTimeFormat('es-PE',{year:'numeric',timeZone:'America/Lima'}).format(clock);
 // The storage layer allocates the final annual number atomically.
 const lineageNumber=prior?.number||prior?.lineageNumber||null, lineageRevision=prior?.number?prior.revision:prior?.lineageRevision??null;
 const number=issue?lineageNumber:null;
 const previousTerms=prior?.number?{reference:prior.number,revision:prior.revision,net:prior.data.net,currency:prior.data.currency,empresa:prior.data.empresa,members:prior.data.members?.map(x=>({empresa:x.empresa,ruc:x.ruc,net:x.net,currency:x.currency}))||null}:prior?.previousTerms||null;
 return {schema:2,id,kind,issueYear:issue?year:null,parent:prior?.id||null,version:prior?prior.version+1:1,number,previousTerms,lineageNumber:issue?number:lineageNumber,lineageRevision:issue?(lineageRevision===null?0:lineageRevision+1):lineageRevision,revision:issue?(lineageRevision===null?0:lineageRevision+1):null,estado:issue?'Emitida':'Borrador',createdAt,data};
}
module.exports={engine,individual,group,create,round,key};
