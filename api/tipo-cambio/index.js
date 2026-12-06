const months=['ene','feb','mar','abr','may','jun','jul','ago','set','oct','nov','dic'];
const date=(d)=>d.toISOString().slice(0,10);
const lima=()=>{const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
const cache=new Map();
function parse(p){const m=/^(\d{1,2})\.?\s*([a-záéíóú]{3})\.?\s*(\d{2}|\d{4})$/i.exec(String(p.name).trim());if(!m)return null;const mo=months.indexOf(m[2].toLowerCase().replace('sep','set'));if(mo<0)return null;const y=Number(m[3])+(m[3].length===2?2000:0);const v=p.values;if(!Array.isArray(v)||v.length!==2||v.some(x=>!/^\d+(\.\d+)?$/.test(String(x))||Number(x)<=0))return null;return {date:y+'-'+String(mo+1).padStart(2,'0')+'-'+m[1].padStart(2,'0'),buy:Number(v[0]),sell:Number(v[1])};}
async function series(start,end){const key=start+'/'+end;const cached=cache.get(key);if(cached&&Date.now()-cached.at<900000)return cached.rows;const r=await fetch('https://estadisticas.bcrp.gob.pe/estadisticas/series/api/PD04639PD-PD04640PD/json/'+key+'/esp',{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('upstream '+r.status);const j=await r.json();const names=j.config?.series?.map(s=>s.name)||[];if(names.length!==2||!names[0].includes('Compra')||!names[1].includes('Venta'))throw Error('series');const rows=(j.periods||[]).map(parse).filter(x=>x&&x.date>=start&&x.date<=end).sort((a,b)=>a.date.localeCompare(b.date));if(!rows.length)throw Error('empty');if(cache.size>12)cache.clear();cache.set(key,{at:Date.now(),rows});return rows;}

const plus=(d,n)=>date(new Date(Date.parse(d+'T00:00:00Z')+n*86400000));
const sunCache=new Map();
async function sunatRange(start,end){
 const token=(process.env.EXENTIA_CHEQUEA_API_KEY||'').trim();
 if(!token)throw Error('not-configured');
 const key=start+'/'+end,old=sunCache.get(key);
 if(old&&Date.now()-old.at<3600000)return old.rows;
 const url='https://api.chequea.pe/api/v1/tipo-cambio/historico?moneda=USD&desde='+start+'&hasta='+end;
 try{const r=await fetch(url,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('SUNAT provider '+r.status);
 const j=await r.json();if(j.moneda!=='USD'||j.fuente!=='sunat'||!Array.isArray(j.items))throw Error('invalid SUNAT response');
 const rows=j.items.filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.fecha)&&x.fecha>=start&&x.fecha<=end&&Number(x.compra)>0&&Number(x.venta)>0&&Number(x.compra)<=Number(x.venta)).map(x=>({date:x.fecha,buy:Number(x.compra),sell:Number(x.venta),closeDate:x.fechaCierre||null,source:'SUNAT vía Chequea'})).sort((a,b)=>a.date.localeCompare(b.date));
 if(!rows.length)throw Error('empty SUNAT');if(sunCache.size>20)sunCache.clear();sunCache.set(key,{at:Date.now(),rows});return rows;
 }catch(e){if(old)return old.rows.map(x=>({...x,source:x.source+' · caché temporal'}));throw e;}
}
async function sunatDaily(today){
 const token=(process.env.EXENTIA_CHEQUEA_API_KEY||'').trim();
 if(!token)throw Error('not-configured');
 const r=await fetch('https://api.chequea.pe/api/v1/tipo-cambio?moneda=USD',{headers:{Authorization:'Bearer '+token,Accept:'application/json'},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('http-'+r.status);
 const j=await r.json();
 if(j.moneda!=='USD'||j.fuente!=='sunat'||!/^\d{4}-\d{2}-\d{2}$/.test(j.fecha)||j.fecha>today||!Number.isFinite(Number(j.compra))||!Number.isFinite(Number(j.venta))||Number(j.compra)<=0||Number(j.venta)<Number(j.compra))throw Error('invalid-response');
 return {date:j.fecha,buy:Number(j.compra),sell:Number(j.venta),closeDate:j.fechaCierre||null,source:'SUNAT vía Chequea'};
}
const dayCache=new Map();
async function sunatExact(target){
 const token=(process.env.EXENTIA_CHEQUEA_API_KEY||'').trim();if(!token)throw Error('not-configured');
 const old=dayCache.get(target);if(old&&Date.now()-old.at<3600000)return old.row;
 try{const r=await fetch('https://api.chequea.pe/api/v1/tipo-cambio?moneda=USD&fecha='+target,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error('http-'+r.status);
 const j=await r.json();if(j.moneda!=='USD'||j.fuente!=='sunat'||j.fecha!==target||!Number.isFinite(Number(j.compra))||!Number.isFinite(Number(j.venta))||Number(j.compra)<=0||Number(j.venta)<Number(j.compra))throw Error('invalid-response');
 const row={date:j.fecha,buy:Number(j.compra),sell:Number(j.venta),closeDate:j.fechaCierre||null,source:'SUNAT vía Chequea (consulta por fecha)'};if(dayCache.size>180)dayCache.clear();dayCache.set(target,{at:Date.now(),row});return row;
 }catch(e){if(old)return {...old.row,source:old.row.source+' · caché temporal'};throw e;}
}
function diagnostic(result){if(result.status==='fulfilled')return 'ok';const msg=String(result.reason?.message||'');const code=msg.match(/^(?:http-|SUNAT provider )(\d{3})$/);if(code)return 'HTTP '+code[1];if(/not.configured/i.test(msg))return 'not-configured';if(/invalid|empty/i.test(msg))return 'invalid-or-empty-response';return 'connection-error';}
module.exports=async function(context,req){try{const today=lima(),current=Number(today.slice(0,4)),year=Number(req.query.year||current);if(!Number.isInteger(year)||year<2020||year>current){context.res={status:400,body:{error:'Año no válido'}};return;}
const start=plus(today,-15),end=year===current?today:year+'-12-31',first=year+'-01-01';
if(req.query.mode==='daily'){const results=await Promise.allSettled([series(start,today),sunatDaily(today),sunatRange(start,today)]);const a=results[0].status==='fulfilled'?results[0].value.at(-1):null,b=results[1].status==='fulfilled'?results[1].value:results[2].status==='fulfilled'?results[2].value.at(-1):null;context.res={status:200,headers:{'Content-Type':'application/json','Cache-Control':'public,max-age=300'},body:{today,sbs:a?{...a,source:'SBS vía BCRP'}:null,sunat:b||null,checkedAt:new Date().toISOString()}};return;}

const results=await Promise.allSettled([series(start,today),series(first,end),sunatRange(start,today),sunatRange(first,year===current?today:year+'-12-31'),year<current?sunatRange((year+1)+'-01-01',(year+1)+'-01-01'):Promise.resolve([]),sunatDaily(today)]);
const rows=i=>results[i].status==='fulfilled'?results[i].value:[];
const official=q=>({...q,source:'SBS vía BCRP'});
const recent=rows(0).map(official),historical=rows(1).map(official),sunRecent=rows(2),sunHistory=[...rows(3),...rows(4)];
const sbs=recent.at(-1)||(year===current?historical.at(-1):null)||null;
const sunat=results[5].status==='fulfilled'?results[5].value:sunRecent.at(-1)||null;
const needed=Array.from({length:12},(_,i)=>date(new Date(Date.UTC(year,i+1,1)))).filter(d=>d<=today&&!sunHistory.some(q=>q.date===d)&&!sunRecent.some(q=>q.date===d));const exactDiagnostics={};if((process.env.EXENTIA_CHEQUEA_API_KEY||'').trim()&&needed.length){const extra=await Promise.allSettled(needed.map(sunatExact));extra.forEach((x,i)=>{exactDiagnostics[needed[i]]=diagnostic(x);if(x.status==='fulfilled')sunHistory.push(x.value);});}
const closes=Array.from({length:12},(_,i)=>{const month=year+'-'+String(i+1).padStart(2,'0'),cutoff=date(new Date(Date.UTC(year,i+1,0))),sunDate=plus(cutoff,1),pending=cutoff>=today;
const row=[...historical,...recent].filter(q=>q.date.startsWith(month)).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
const valid=row&&Date.parse(cutoff)-Date.parse(row.date)<=7*86400000;
const q=pending?null:valid?row:null;
const s=pending?null:[...sunHistory,...sunRecent].find(q=>q.date===sunDate)||null;
return {month,cutoff,sunDate,status:pending?'pending':q||s?'available':'unavailable',quote:q,sunatQuote:s,match:s&&q?Math.abs(s.buy-q.buy)<0.000001&&Math.abs(s.sell-q.sell)<0.000001&&(!s.closeDate||s.closeDate===q.date):null};});
context.res={status:200,headers:{'Content-Type':'application/json','Cache-Control':'public,max-age=300'},body:{today,year,sbs,sunat,closes,sunatConfigured:!!process.env.EXENTIA_CHEQUEA_API_KEY,sbsDiagnostic:{daily:diagnostic(results[0]),historical:diagnostic(results[1])},sunatDiagnostic:{daily:diagnostic(results[5]),recent:diagnostic(results[2]),historical:diagnostic(results[3]),byDate:exactDiagnostics},partial:results.some(x=>x.status==='rejected'),checkedAt:new Date().toISOString()}};
}catch(e){context.res={status:503,headers:{'Cache-Control':'no-store'},body:{error:'Consulta temporalmente no disponible'}};}};
