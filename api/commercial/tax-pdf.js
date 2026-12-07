'use strict';
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\u00a0/g,' ');
const num=s=>Number(String(s).replace(/,/g,''));
const money='([0-9][0-9,]*(?:\\.[0-9]+)?)';

const CASILLAS_2025={'461':['ventasServicios','ventas netas o ingresos por servicios|ventas netas o ingresos|ventas o ingresos'],'462':['descuentosVentas','descuentos|rebajas|bonificaciones'],'463':['ventasNetasDJ','ventas netas'],'464':['costoVentas','costo de ventas'],'473':['ingresosFinancieros','ingresos financieros gravados'],'475':['otrosIngresosGravados','otros ingresos gravados'],'476':['otrosIngresosNoGravados','otros ingresos no gravados'],'477':['enajenacionActivos','enajenacion de valores|enajenacion de bienes'],'382':['ppeMonto','propiedades,? planta y equipo']};
function readCasillas(pages,year){
 const result={},conflicts=new Set();
 if(year!==2025)return result;
 for(let i=0;i<pages.length;i++){
  for(const line of normalize(pages[i]).split('\n')){
   for(const [code,[key,label]] of Object.entries(CASILLAS_2025)){
    const amount='(\\(?-?[0-9][0-9,]*(?:\\.[0-9]{1,2})?\\)?)';
    const match=line.match(new RegExp('(?:'+label+')[^0-9\\n]{0,100}\\b'+code+'\\b\\s*[:|]?\\s*'+amount+'\\s*$','i'))||line.match(new RegExp('^\\s*'+code+'\\s*[:|]?\\s*(?:'+label+')[^0-9\\n]{0,100}'+amount+'\\s*$','i'));
    if(!match)continue;
    const raw=match[1],value=Number(raw.replace(/[,()]/g,''))*(raw.startsWith('(')?-1:1);
    if(!Number.isFinite(value)||!Number.isSafeInteger(Math.round(value*100)))continue;
    if(result[key]&&result[key].value!==value)conflicts.add(key);else result[key]={value,page:i+1,source:'dj',code};
   }
  }
 }
 for(const key of conflicts)delete result[key];
 return result;
}

function inspect(pages,kind){const fields={},facts={},warnings=[];const add=(key,value,page)=>{if(value!==undefined&&value!==null&&value!=='')fields[key]={value,page,source:kind}};const fact=(key,value,page)=>{if(value!==undefined&&value!==null)facts[key]={value,page,source:kind}};const pick=(text,re)=>text.match(re)?.[1];const page1=normalize(pages[0]);const ruc=pick(page1,/(?:Numero de RUC|RUC)\s*[:\-]?\s*(\d{11})\b/i)||pick(page1,/\b(\d{11})\s*[-–]\s*[A-Z]/);add('ruc',ruc,1);
if(kind==='ruc'){
if(!/FICHA\s+RUC|COMPROBANTE DE INFORMACION REGISTRADA|CONSULTA RUC/i.test(page1))throw Error('No se reconoce la ficha RUC');
for(let i=0;i<pages.length;i++){const t=normalize(pages[i]);const line=(re)=>pick(t,re)?.trim();const name=line(/(?:Razon Social|Apellidos y Nombres|Nombre o Razon Social)\s*:\s*([^\n]+)/i)||line(/\b\d{11}\s*[-–]\s*([^\n]+)/);if(name)add('empresa',name,i+1);
for(const [key,re] of [['estadoRuc',/Estado del Contribuyente\s*:\s*([^\n]+)/i],['condicionRuc',/Condicion del Contribuyente\s*:\s*([^\n]+)/i],['actividadEconomica',/(?:Actividad Economica Principal|Principal)\s*:\s*([^\n]+)/i],['inicioActividades',/Fecha de Inicio de Actividades\s*:\s*([^\n]+)/i],['direccion',/Domicilio Fiscal\s*:\s*([^\n]+)/i]]){const v=line(re);if(v)add(key,v,i+1);}
const active=t.split('\n').filter(l=>/RENTA.*(?:ACTIVO|AFECTO)\s*$/i.test(l)&&!/INACTIVO|NO AFECTO/i.test(l));for(const l of active){const regime=/MYPE TRIBUTARIO/i.test(l)?'RMT':/REGIMEN GENERAL/i.test(l)?'Régimen General':/REGIMEN ESPECIAL/i.test(l)?'RER':/NUEVO RUS/i.test(l)?'NRUS':null;if(regime)add('regimen',regime,i+1);}
}
}else if(kind==='reporte'){if(!/REPORTE TRIBUTARIO/i.test(page1))throw Error('No se reconoce el reporte tributario');const original=pages[0];const name=original.match(/REPORTE TRIBUTARIO[^\n]*\n(?:[^\n]*Emitido el[^\n]*\n)?([\s\S]{5,230}?)\s*RUC\s*:/i)?.[1]?.replace(/Emitido el[^\n]*/g,'').replace(/\s+/g,' ').trim();if(name&&!/SUNAT|INFORMACION/i.test(name))add('empresa',name,1);
for(let i=0;i<pages.length;i++){const t=normalize(pages[i]);const a=pick(t,/Numero de trabajadores dependientes\s*:?\s*(\d+)\s*(?:\n|$)/i);if(a!==undefined)add('trabajadores',Number(a),i+1);const c=pick(t,new RegExp('Total Activos Netos\\s+'+money+'\\s*(?:\\n|$)','i'));if(c!==undefined)fact('activosNetos',num(c),i+1);if(/Actividad de Comercio Exterior[^\n]*IMPORTADOR/i.test(t))fact('comercioExterior','Importador/exportador',i+1);if(/Present[oó] declaraci[oó]n\s+Si/i.test(t))fact('antecedenteITAN',true,i+1);
for(const [key,label] of [['ingresosActualMonto','Ingresos netos acumulados del ejercicio corriente'],['ingresosNetosPrevMonto','Ingresos netos del ejercicio anterior'],['ingresosBrutosPrevMonto','Ingresos brutos del ejercicio anterior']]){const v=pick(t,new RegExp('(?:^|\\n)\\s*'+label+'\\s*:?\\s*'+money+'\\s*(?:\\n|$)','i'));if(v!==undefined)add(key,num(v),i+1);}
}
}else{if(!/FORMULARIO\s+710\s+RENTA ANUAL/i.test(page1))throw Error('No se reconoce el Formulario 710');const year=Number(pick(page1,/RENTA ANUAL\s+(20\d{2})/i));fact('ejercicio',year||null,1);for(let i=0;i<pages.length;i++){const t=normalize(pages[i]);for(const [label,code,key] of [['Ventas netas','463','ventasNetasDJ'],['TOTAL ACTIVO NETO','390','activosNetos'],['Mercaderias','368','inventarioMonto'],['Propiedades, planta y equipo','382','ppeMonto'],['TOTAL IMPUESTO A LA RENTA','113','impuesto'],['Renta neta imponible[^\\n]*','110','rentaImponible']]){const v=pick(t,new RegExp(label+'[ \\t]+'+code+'[ \\t]+'+money+'[ \\t]*(?:\\n|$)','i'));if(v!==undefined)fact(key,num(v),i+1);}for(const [key,label] of [['ingresosBrutosPrevMonto','Ingresos brutos del ejercicio'],['ingresosNetosPrevMonto','Ingresos netos del ejercicio']]){const v=pick(t,new RegExp('(?:^|\\n)\\s*'+label+'[ \\t]*:?[ \\t]*'+money+'[ \\t]*(?:\\n|$)','i'));if(v!==undefined)fact(key,num(v),i+1);}const niif=pick(t,/Opcion utilizada para elaborar contabilidad\s+([^\n]+)/i);if(niif&&/^(?:NIIF(?: completas| para (?:las )?PYMES)?|Normas Internacionales de Informacion Financiera(?: para PYMES)?|PCGA)$/i.test(niif.trim()))fact('marcoContable',niif.trim(),i+1);}
if(year===2025){const cells=readCasillas(pages,year);delete facts.ventasNetasDJ;for(const [key,v] of Object.entries(cells))facts[key]=v;const sales=cells.ventasNetasDJ, gross=cells.ventasServicios, discounts=cells.descuentosVentas;if(sales&&gross&&discounts&&Math.abs(gross.value-Math.abs(discounts.value)-sales.value)>1){delete facts.ventasNetasDJ;warnings.push('Casillas 461, 462 y 463 no concilian; verificar ventas netas.');}}
const u={2024:5150,2025:5350,2026:5500}[year],base=facts.rentaImponible?.value,ir=facts.impuesto?.value;if(u&&base>0&&ir!==undefined){const rmt=Math.min(base,15*u)*.1+Math.max(0,base-15*u)*.295,rg=base*.295;if(Math.abs(rmt-ir)<=1&&Math.abs(rg-ir)>1){fact('regimenSugerido','RMT',facts.impuesto.page);warnings.push('RMT inferido del impuesto histórico; confirma régimen vigente.')}else if(Math.abs(rg-ir)<=1&&Math.abs(rmt-ir)>1){fact('regimenSugerido','Régimen General',facts.impuesto.page);warnings.push('Régimen General inferido; confirma régimen vigente.')}}}
if(kind==='dj'){for(const [k,v] of Object.entries(facts)){if(['activosNetos','inventarioMonto','ppeMonto','marcoContable','ejercicio','ventasNetasDJ','ingresosBrutosPrevMonto','ingresosNetosPrevMonto'].includes(k))add(k,v.value,v.page);}}
if(kind==='reporte'&&facts.activosNetos)fact('activosNetosReporte',facts.activosNetos.value,facts.activosNetos.page);
if(!ruc)warnings.push('No se pudo identificar el RUC; revisar documento.');return {fields,facts,warnings,kind};}
async function parsePdf(base64,kind){if(!['dj','reporte','ruc'].includes(kind)||typeof base64!=='string'||base64.length>14000000)throw Object.assign(Error('PDF inválido o superior a 10 MB'),{status:400});const bytes=Buffer.from(base64,'base64');if(bytes.subarray(0,5).toString()!=='%PDF-')throw Object.assign(Error('Adjunta un PDF válido'),{status:400});const pages=[];try{await require('pdf-parse')(bytes,{max:40,pagerender:async p=>{const t=await p.getTextContent({normalizeWhitespace:false,disableCombineTextItems:false});let last=null,line='';for(const item of t.items){const y=item.transform[5];line+=(last!==null&&Math.abs(y-last)>2?'\n':' ')+item.str;last=y;}pages.push(line);return line;}});if(!pages.join('').trim())throw Error('PDF sin texto seleccionable');return inspect(pages,kind);}catch(e){throw Object.assign(Error('No se pudo interpretar el PDF. Verifica el tipo de documento o completa manualmente.'),{status:400});}}
function combine(docs,expectedRuc=''){
const valid=docs.filter(d=>d&&d.fields&&d.facts),ids=[...new Set(valid.map(d=>d.fields.ruc?.value).filter(Boolean))];
if(ids.length>1||expectedRuc&&ids.some(x=>x!==expectedRuc))throw Error('Los documentos corresponden a un RUC diferente. No se aplicaron datos.');
const fields={},conflicts={},warnings=[],candidates={};
for(const d of valid){const id=d.fields.ruc?.value;if(!id){warnings.push('Documento sin RUC identificable: confirma su titular antes de utilizarlo.');continue;}for(const [key,v] of Object.entries(d.fields)){(candidates[key]??=[]).push(v);}if(d.kind==='reporte'&&d.facts.activosNetosReporte)(candidates.activosNetosReporte??=[]).push(d.facts.activosNetosReporte);warnings.push(...(d.warnings||[]));}
for(const [key,vs] of Object.entries(candidates)){const distinct=new Set(vs.map(v=>normalize(v.value).toUpperCase().replace(/\s+/g,' ').trim()));if(distinct.size===1){fields[key]=vs[0];continue;}if(key==='empresa'&&vs.some(v=>v.source==='ruc')){fields[key]=vs.find(v=>v.source==='ruc');continue;}conflicts[key]=vs;}
return {fields,conflicts,warnings};
}
module.exports={inspect,parsePdf,combine,readCasillas};