'use strict';
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\u00a0/g,' ');
const num=s=>Number(String(s).replace(/,/g,''));
const money='([0-9][0-9,]*(?:\\.[0-9]+)?)';

const {dictionary}=require('./tax-casillas-2025');
const aliases={359:'efectivo',361:'c(?:uen)?tas?\\.? por cobrar comerciales',362:'c(?:uen)?tas?\\.? por cobrar comerciales',363:'c(?:uen)?tas?\\.? por cobrar al personal|y directores',364:'c(?:uen)?tas?\\.? por cobrar diversas',365:'c(?:uen)?tas?\\.? por cobrar diversas',366:'serv',367:'estimaci',373:'materias? aux|materiales aux',377:'activos no c',383:'depreci',386:'deprec',387:'desvaloriz',402:'trib',403:'remuneraciones',404:'c(?:uen)?tas?\\.? por pagar comerciales',405:'c(?:uen)?tas?\\.? por pagar comerciales',406:'c(?:uen)?tas?\\.? por pagar accion',407:'c(?:uen)?tas?\\.? por pagar diversas',408:'c(?:uen)?tas?\\.? por pagar diversas',411:'pago diferido|pasivo diferido',419:'excedent',426:'total patrimonio y pasivo|total pasivo y patrimonio',461:'ventas netas o ing|ventas o ingresos',462:'desc',466:'resultado bruto',467:'resultado bruto',468:'gastos? de ventas',469:'gastos? de administracion',470:'resultado de operacion',471:'resultado de operacion',473:'ingresos financieros',477:'enaj',478:'costo enajen',484:'resultado antes de part',485:'resultado antes de part',487:'resultado antes del imp',489:'resultado antes del imp',351:'impuesto a la renta.*ingreso|ingreso por impuesto',490:'impuesto a la renta.*gasto|gasto por impuesto',492:'resultado d(?:el|e) ejercicio',493:'resultado d(?:el|e) ejercicio'};
const mapped={390:'activosNetos',382:'ppeMonto',461:'ventasServicios',462:'descuentosVentas',463:'ventasNetasDJ',464:'costoVentas',473:'ingresosFinancieros',475:'otrosIngresosGravados',476:'otrosIngresosNoGravados',477:'enajenacionActivos'};
function readCasillas(pages,year){
 const result={},conflicts=new Set();if(year!==2025)return result;
 for(let i=0;i<pages.length;i++){
 const text=normalize(pages[i]);if(!/estado de situacion financiera|estado de resultados|estado de ganancias|estados financieros|ventas netas|total activo neto/i.test(text))continue;
 for(const line of text.split('\n')){
 const matches=[...line.matchAll(/(?:^|\s)(\d{3})\s+(\(?-?\d[\d,]*(?:\.\d{1,2})?\)?)(?=\s|$)/g)];
 let start=0;
 for(const m of matches){const code=m[1],def=dictionary[code],label=line.slice(start,m.index).trim();start=m.index+m[0].length;if(!def)continue;
 const prefix=normalize(def.label).match(/^[\p{L}]+(?:\s+[\p{L}]+)?/u)?.[0]||'';
 const valid=new RegExp(aliases[code]||prefix,'i').test(label);if(!valid)continue;
 const raw=m[2],value=Number(raw.replace(/[,()]/g,''))*(raw.startsWith('(')?-1:1);if(!Number.isFinite(value))continue;
 const v={value:value===0?0:value,page:i+1,source:'dj',code,label:def.label};
 if(result[code]&&result[code].value!==v.value)conflicts.add(code);else result[code]=v;
 }}
 }
 for(const code of conflicts)delete result[code];
 return result;
}
function positionedLines(items){const rows=[];for(const item of items){if(!item.str.trim())continue;const [,,,,x,y]=item.transform;let row=rows.find(r=>Math.abs(r.y-y)<=2);if(!row){row={y,items:[]};rows.push(row)}row.items.push({x,text:item.str.trim()});}return rows.sort((a,b)=>b.y-a.y).map(r=>r.items.sort((a,b)=>a.x-b.x).map(t=>t.text).join(' ')).join('\n');}
// La CIR puede listar tributos con «Afecto desde» sin la palabra ACTIVO.
function regimenFicha(pages, warnings, today = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Lima'}).format(new Date())) {
  const codes = {'3121':'RMT','3111':'RER','3031':'Régimen General','4131':'NRUS'};
  const found = new Map();
  let table = false, ambiguous = false, hasEndColumn = false;
  for (const [i, page] of pages.entries()) {
    for (const raw of normalize(page).toUpperCase().split('\n')) {
      const line = raw.replace(/[|\t]/g,' ').replace(/\s+/g,' ').trim();
      if (/^(?:REGISTRO DE )?TRIBUTOS AFECTOS\b/.test(line)) {
        table = true;
        hasEndColumn = false;
        continue;
      }
      if (/^(?:REPRESENTANTES|ESTABLECIMIENTOS|PERSONAS VINCULADAS|DATOS DE |INFORMACION HISTORICA|HISTORICO|TRIBUTOS DE BAJA|BAJAS)\b/.test(line)) {
        table = false;
        continue;
      }
      if (table && /FECHA DE BAJA|AFECTO HASTA/.test(line)) hasEndColumn = true;
      if (/\b(?:INACTIVO|NO AFECTO|BAJA|RETENCION(?:ES)?|SUSPENDIDO|NO VIGENTE)\b/.test(line)) continue;
      if (hasEndColumn && /FECHA DE BAJA|AFECTO HASTA/.test(line)) continue;
      const explicit = /\b(?:ACTIVO|AFECTO|VIGENTE)$/.test(line);
      if (!table && !(explicit && /^(?:RENTA|NUEVO RUS|NRUS)\b/.test(line))) continue;
      const match = line.match(/^(?:0?(3121|3111|3031|4131)\b\s*[-:]?\s*)?(RENTA\b|NUEVO RUS\b|NRUS\b|RER\b|RMT\b|REGIMEN\b|(?=\d{2}\/\d{2}\/\d{4}))/);
      if (!match) continue;
      const code = codes[match[1]];
      if (!code && !match[2]) continue;
      const labels = [
        [/\b(?:MYPE TRIBUTARIO|RMT)\b/, 'RMT'],
        [/\b(?:REGIMEN ESPECIAL|RER)\b/, 'RER'],
        [/\b(?:REGIMEN GENERAL|RENTA\s*[-:]?\s*3(?:RA|ERA)?\.?\s*CATEG(?:ORIA)?\.?\s*[-:]?\s*CTA\.?\s*PROPIA)\b/, 'Régimen General'],
        [/\b(?:NUEVO RUS|NRUS|NUEVO REGIMEN UNICO SIMPLIFICADO)\b/, 'NRUS']
      ].filter(([re])=>re.test(line)).map(([,name])=>name);
      if (!code && !labels.length) continue;
      if (labels.length > 1 || (code && labels.length && code !== labels[0])) { ambiguous = true; continue; }
      const dates = [...line.matchAll(/\b(\d{2})[/-](\d{2})[/-](\d{4})\b/g)];
      if (!explicit && !dates.length) { ambiguous = true; continue; }
      if (dates.length > 1 && (hasEndColumn || !explicit)) { ambiguous = true; continue; }
      if (dates.length) {
        const [,d,m,y] = dates[0], iso = y+'-'+m+'-'+d;
        const date = new Date(iso+'T00:00:00Z');
        if (!Number.isFinite(+date) || date.toISOString().slice(0,10)!==iso) { ambiguous = true; continue; }
        if (iso > today) continue;
      }
      found.set(code || labels[0], i+1);
    }
  }
  if (!ambiguous && found.size===1) return [...found][0];
  warnings.push('Confirma el régimen vigente en el Registro de Tributos Afectos de una ficha RUC actualizada.');
}

function inspect(pages,kind){const fields={},facts={},warnings=[];const add=(key,value,page)=>{if(value!==undefined&&value!==null&&value!=='')fields[key]={value,page,source:kind}};const fact=(key,value,page)=>{if(value!==undefined&&value!==null)facts[key]={value,page,source:kind}};const pick=(text,re)=>text.match(re)?.[1];const page1=normalize(pages[0]);const ruc=pick(page1,/(?:Numero de RUC|RUC)\s*[:\-]?\s*(\d{11})\b/i)||pick(page1,/\b(\d{11})\s*[-–]\s*[A-Z]/);add('ruc',ruc,1);
if(kind==='ruc'){
if(!/FICHA\s+RUC|COMPROBANTE DE INFORMACION REGISTRADA|CONSULTA RUC/i.test(page1))throw Error('No se reconoce la ficha RUC');
for(let i=0;i<pages.length;i++){const t=normalize(pages[i]);const line=(re)=>pick(t,re)?.trim();const name=line(/(?:Razon Social|Apellidos y Nombres|Nombre o Razon Social)\s*:\s*([^\n]+)/i)||line(/\b\d{11}\s*[-–]\s*([^\n]+)/);if(name)add('empresa',name,i+1);
for(const [key,re] of [['estadoRuc',/Estado del Contribuyente\s*:\s*([^\n]+)/i],['condicionRuc',/Condicion del Contribuyente\s*:\s*([^\n]+)/i],['actividadEconomica',/(?:Actividad Economica Principal|Principal)\s*:\s*([^\n]+)/i],['inicioActividades',/Fecha de Inicio de Actividades\s*:\s*([^\n]+)/i],['direccion',/Domicilio Fiscal\s*:\s*([^\n]+)/i]]){const v=line(re);if(v)add(key,v,i+1);}
}
const vigente=regimenFicha(pages,warnings);
if(vigente)add('regimen',...vigente);
}else if(kind==='reporte'){if(!/REPORTE TRIBUTARIO/i.test(page1))throw Error('No se reconoce el reporte tributario');const original=pages[0];const name=original.match(/REPORTE TRIBUTARIO[^\n]*\n(?:[^\n]*Emitido el[^\n]*\n)?([\s\S]{5,230}?)\s*RUC\s*:/i)?.[1]?.replace(/Emitido el[^\n]*/g,'').replace(/\s+/g,' ').trim();if(name&&!/SUNAT|INFORMACION/i.test(name))add('empresa',name,1);
for(let i=0;i<pages.length;i++){const t=normalize(pages[i]);const a=pick(t,/Numero de trabajadores dependientes\s*:?\s*(\d+)\s*(?:\n|$)/i);if(a!==undefined)add('trabajadores',Number(a),i+1);const c=pick(t,new RegExp('Total Activos Netos\\s+'+money+'\\s*(?:\\n|$)','i'));if(c!==undefined)fact('activosNetos',num(c),i+1);if(/Actividad de Comercio Exterior[^\n]*IMPORTADOR/i.test(t))fact('comercioExterior','Importador/exportador',i+1);if(/Present[oó] declaraci[oó]n\s+Si/i.test(t))fact('antecedenteITAN',true,i+1);
for(const [key,label] of [['ingresosActualMonto','Ingresos netos acumulados del ejercicio corriente'],['ingresosNetosPrevMonto','Ingresos netos del ejercicio anterior'],['ingresosBrutosPrevMonto','Ingresos brutos del ejercicio anterior']]){const v=pick(t,new RegExp('(?:^|\\n)\\s*'+label+'\\s*:?\\s*'+money+'\\s*(?:\\n|$)','i'));if(v!==undefined)add(key,num(v),i+1);}
}
}else{if(!/FORMULARIO\s+710\s+RENTA ANUAL/i.test(page1))throw Error('No se reconoce el Formulario 710');const year=Number(pick(page1,/RENTA ANUAL\s+(20\d{2})/i));fact('ejercicio',year||null,1);for(let i=0;i<pages.length;i++){const t=normalize(pages[i]);for(const [label,code,key] of [['Ventas netas','463','ventasNetasDJ'],['TOTAL ACTIVO NETO','390','activosNetos'],['Mercaderias','368','inventarioMonto'],['Propiedades, planta y equipo','382','ppeMonto'],['TOTAL IMPUESTO A LA RENTA','113','impuesto'],['Renta neta imponible[^\\n]*','110','rentaImponible']]){const v=pick(t,new RegExp(label+'[ \\t]+'+code+'[ \\t]+'+money+'[ \\t]*(?:\\n|$)','i'));if(v!==undefined)fact(key,num(v),i+1);}for(const [key,label] of [['ingresosBrutosPrevMonto','Ingresos brutos del ejercicio'],['ingresosNetosPrevMonto','Ingresos netos del ejercicio']]){const v=pick(t,new RegExp('(?:^|\\n)\\s*'+label+'[ \\t]*:?[ \\t]*'+money+'[ \\t]*(?:\\n|$)','i'));if(v!==undefined)fact(key,num(v),i+1);}const niif=pick(t,/Opcion utilizada para elaborar contabilidad\s+([^\n]+)/i);if(niif&&/^(?:NIIF(?: completas| para (?:las )?PYMES)?|Normas Internacionales de Informacion Financiera(?: para PYMES)?|PCGA)$/i.test(niif.trim()))fact('marcoContable',niif.trim(),i+1);}
if(year===2025){const cells=readCasillas(pages,year);for(const key of ['ventasNetasDJ','activosNetos','ppeMonto','inventarioMonto'])delete facts[key];for(const [code,v] of Object.entries(cells)){facts['casilla'+code]=v;if(mapped[code]&&v.value>=0)facts[mapped[code]]=v;}const val=c=>cells[c]?.value;const check=(codes,fn,msg)=>{if(codes.every(c=>val(c)!==undefined)&&Math.abs(fn(...codes.map(val)))>1)warnings.push(msg);};check(['461','462','463'],(a,b,c)=>a-Math.abs(b)-c,'Las ventas netas no concilian (461, 462, 463).');check(['390','412','425'],(a,b,c)=>a-b-c,'El activo no concilia con pasivo y patrimonio.');check(['390','426'],(a,b)=>a-b,'Los totales del balance no concilian.');if(['368','369','370','371','372','373','374','375','376'].every(c=>val(c)!==undefined))facts.inventarioMonto={value:['368','369','370','371','372','373','374','375'].reduce((n,c)=>n+val(c),0)-Math.abs(val('376')),page:cells['368'].page,source:'dj'};}
const u={2024:5150,2025:5350,2026:5500}[year],base=facts.rentaImponible?.value,ir=facts.impuesto?.value;if(u&&base>0&&ir!==undefined){const rmt=Math.min(base,15*u)*.1+Math.max(0,base-15*u)*.295,rg=base*.295;if(Math.abs(rmt-ir)<=1&&Math.abs(rg-ir)>1){fact('regimenSugerido','RMT',facts.impuesto.page);warnings.push('RMT inferido del impuesto histórico; confirma régimen vigente.')}else if(Math.abs(rg-ir)<=1&&Math.abs(rmt-ir)>1){fact('regimenSugerido','Régimen General',facts.impuesto.page);warnings.push('Régimen General inferido; confirma régimen vigente.')}}}
if(kind==='dj'&&facts.ejercicio?.value===2025){
 const year=facts.ejercicio.value,prev=Number(new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'America/Lima'}).format(new Date()))-1;
 if(year===prev&&facts.ventasNetasDJ&&facts.ventasNetasDJ.value>=0&&!warnings.some(w=>w.includes('ventas netas no concilian'))){add('ventasMonto',Math.round(facts.ventasNetasDJ.value/12*100)/100,facts.ventasNetasDJ.page);fields.ventasMonto.estimated=true;fields.ventasMonto.code='463';fields.ventasMonto.period=year;fields.ventasMonto.label='Promedio histórico de ventas netas (12 meses)';}
}
if(kind==='dj'){for(const [k,v] of Object.entries(facts)){if(['activosNetos','inventarioMonto','ppeMonto','marcoContable','ejercicio','ventasNetasDJ','ingresosBrutosPrevMonto','ingresosNetosPrevMonto'].includes(k))fields[k]={...v};}}
if(kind==='reporte'){const year=Number(new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'America/Lima'}).format(new Date()));for(const [k,v] of Object.entries(reportPeriods(pages,year))){if(fields[k]&&fields[k].value!==v.value){delete fields[k];warnings.push('Ingresos del reporte inconsistentes: '+k);}else fields[k]=v;}}
if(kind==='reporte'&&facts.activosNetos)fact('activosNetosReporte',facts.activosNetos.value,facts.activosNetos.page);
if(!ruc)warnings.push('No se pudo identificar el RUC; revisar documento.');return {fields,facts,warnings,kind};}
async function parsePdf(base64,kind){if(!['dj','reporte','ruc'].includes(kind)||typeof base64!=='string'||base64.length>14000000)throw Object.assign(Error('PDF inválido o superior a 10 MB'),{status:400});const bytes=Buffer.from(base64,'base64');if(bytes.subarray(0,5).toString()!=='%PDF-')throw Object.assign(Error('Adjunta un PDF válido'),{status:400});const pages=[];try{await require('pdf-parse')(bytes,{max:40,pagerender:async p=>{const t=await p.getTextContent({normalizeWhitespace:false,disableCombineTextItems:false});const line=positionedLines(t.items);pages.push(line);return line;}});if(!pages.join('').trim())throw Error('PDF sin texto seleccionable');return inspect(pages,kind);}catch(e){throw Object.assign(Error('No se pudo interpretar el PDF. Verifica el tipo de documento o completa manualmente.'),{status:400});}}

function reportPeriods(pages,year){
 const results={};const conflicts=new Set();
 for(let i=0;i<pages.length;i++){
 let years=[];
 for(const line of normalize(pages[i]).split('\n')){
 const header=line.trim().match(/^(?:(?:ejercicios?|periodos?|ano)\s*[:|]?\s*)?((?:20\d{2}\s+){1,5}20\d{2})$/i);
 if(header){years=header[1].split(/\s+/).map(Number);continue;}
 const row=line.match(/^\s*(Ingresos netos|Ingresos brutos|Ventas netas|Total activos netos)\s*:?\s+((?:[\d,]+(?:\.\d+)?\s+)*[\d,]+(?:\.\d+)?)\s*$/i);
 if(!row||!years.length)continue;
 const amounts=row[2].trim().split(/\s+/).map(num);if(amounts.length!==years.length)continue;
 const label=row[1].toLowerCase();
 for(let j=0;j<years.length;j++){const period=years[j];if(period!==year-1)continue;const key=label==='ingresos netos'?'ingresosNetosPrevMonto':label==='ingresos brutos'?'ingresosBrutosPrevMonto':null;if(!key)continue;const v={value:amounts[j],page:i+1,source:'reporte',period};if(results[key]&&results[key].value!==v.value)conflicts.add(key);else results[key]=v;}
 }}
 for(const k of conflicts)delete results[k];return results;
}
function combine(docs,expectedRuc=''){
const valid=docs.filter(d=>d&&d.fields&&d.facts),ids=[...new Set(valid.map(d=>d.fields.ruc?.value).filter(Boolean))];
if(ids.length>1||expectedRuc&&ids.some(x=>x!==expectedRuc))throw Error('Los documentos corresponden a un RUC diferente. No se aplicaron datos.');
const fields={},conflicts={},warnings=[],candidates={};
for(const d of valid){const id=d.fields.ruc?.value;if(!id){warnings.push('Documento sin RUC identificable: confirma su titular antes de utilizarlo.');continue;}for(const [key,v] of Object.entries(d.fields)){(candidates[key]??=[]).push(v);}if(d.kind==='reporte'&&d.facts.activosNetosReporte)(candidates.activosNetosReporte??=[]).push(d.facts.activosNetosReporte);warnings.push(...(d.warnings||[]));}
for(const [key,vs] of Object.entries(candidates)){const distinct=new Set(vs.map(v=>normalize(v.value).toUpperCase().replace(/\s+/g,' ').trim()));if(distinct.size===1){fields[key]=vs[0];continue;}if(key==='empresa'&&vs.some(v=>v.source==='ruc')){fields[key]=vs.find(v=>v.source==='ruc');continue;}conflicts[key]=vs;}
return {fields,conflicts,warnings};
}
module.exports={inspect,parsePdf,combine,readCasillas,positionedLines,reportPeriods};