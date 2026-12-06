'use strict';
const tax=require('./tax');
function engine(d){
 const num=k=>Math.min(100000000000,Math.max(0,Number.isFinite(Number(d[k]))?Number(d[k]):0)), count=k=>Math.floor(num(k)), round=v=>Math.ceil(v/50)*50;
 const w=count("trabajadores"), mode=d.servicio==="Planillas y laboral"?"separate":d.payMode||"none", only=d.servicio==="Planillas y laboral";
 const flags=Array.isArray(d.rec)?d.rec:[], missing=[];
 const qty=(key,flag)=>{const q=count(key);if(flags.includes(flag)&&!q)missing.push(key);return q};
 const imports=qty("importaciones","Importaciones/exportaciones"), exports=count("exportaciones"), detKnown=count("detPagar")+count("detCobrar"), detEstimated=flags.includes("Detracciones frecuentes")&&!detKnown, det=detEstimated?Math.max(1,Math.ceil((count("compras")+count("ventas"))*.1)):detKnown, fx=qty("monedaOps","Moneda extranjera"), foreign=qty("noDomic","No domiciliados"), centers=qty("centros","Centros de costos"), assets=qty("activos","Activos fijos relevantes"), sku=qty("sku","Inventarios"), related=qty("vinculadas","Matriz extranjera / vinculadas");
 if(exports>0){const i=missing.indexOf("importaciones");if(i>=0)missing.splice(i,1)}
 // Volumen de detracciones del cliente: estimación opcional.
 const freq={Mensual:1,Trimestral:1/3,Semestral:1/6,Anual:1/12,"No contratado":0}[d.eeff]??1/3;
 const docs=d.docs==="No"?1.25:d.docs==="Parcial"?1.12:1, auto=d.automatizacion==="Manual"?1.2:d.automatizacion==="Alta"?.85:1;
 const movements=count("ventas")+count("compras"), banks=count("bancos");
 const fiscal=tax(d);const hours=only?0:fiscal.hours+(5+movements*3/60+num("otrosReg")*4/60+banks*.35+num("movbanco")*2/60+imports*.75+exports*.5+det*4/60+num("retenciones")*4/60+num("percepciones")*4/60+fx*2/60+foreign*.5+centers*.5+assets*.025+num("altasActivos")*.35+sku*.008+num("movInventario")*.04+related*.3+freq*3+num("reportes")*.75+num("reuniones")*1.25+Math.max(0,num("sedes")-1)*.5)*docs*auto;
 // Incremental tasks are separate from the baseline processing of each document.
 let score=(movements<=40?4:movements<=100?8:movements<=250?15:24)+Math.min(12,Math.ceil(num("movbanco")/100)*2)+Math.min(8,Math.max(0,banks-2))+Math.min(6,Math.max(0,num("sedes")-1)*2);
 score+=num("ventasMonto")>1000000?7:num("ventasMonto")>200000?4:num("ventasMonto")>50000?2:0;
 score+=Math.min(12,imports*2+exports)+Math.min(8,Math.ceil(det/10))+Math.min(8,foreign*2)+Math.min(6,centers)+Math.min(6,Math.ceil(fx/20))+Math.min(6,Math.ceil(sku/50))+Math.min(4,Math.ceil(assets/20))+Math.min(6,Math.ceil((num("retenciones")+num("percepciones"))/10))+Math.min(8,related)+Math.round(freq*6)+Math.min(6,count("reportes")*2);
 score+=num("importMonto")+num("exportMonto")>1000000?4:num("importMonto")+num("exportMonto")>250000?2:0;
 if(num("cierre")>0&&num("cierre")<5)score+=3;
 const baseline=score<=14?300:score<=28?650:score<=44?1200:score<=62?2200:3500;
 const acCost=only?0:hours*35+60;
 const ac=only?[0,0,0]:[round(Math.max(baseline*.95,acCost/.8)),round(Math.max(baseline*1.08,acCost/.7)),round(Math.max(baseline*1.2,acCost/.6))];
 const comm=Math.min(w,count("comisiones")), ot=Math.min(w,count("horasExtra")), variable=Math.min(w,count("variables")), night=Math.min(w,count("nocturnos"));
 // Distinct tasks can overlap on the same worker; no duplicate worker count is used.
 const complexity=(comm*2+ot+variable+night)/Math.max(1,w)+Math.min(4,(count("altas")+count("bajas"))/Math.max(1,w)*4)+(d.frecuencia==="Semanal"?4:d.frecuencia==="Quincenal"?2:0)+(d.asistencia==="EXENTIA"?3:0)+(d.regLaboral==="Especial"?4:0)+Math.min(3,count("subsidios"));
 const grade=complexity<=.5?0:complexity<=2?1:complexity<=4?2:3;
 const tables=[[200,225,250],[250,275,300],[300,350,400],[400,450,500]];
 const additional=Math.max(0,w-5);
 // Base cubre la complejidad de hasta cinco personas; las incidencias adicionales se estiman proporcionalmente.
 const systemic=(d.frecuencia==="Semanal"?10:d.frecuencia==="Quincenal"?5:0)+(d.asistencia==="EXENTIA"?5:0)+(d.regLaboral==="Especial"?5:0);
 const unit=25+Math.min(15,systemic);
 const extraIncidents=w?Math.round(comm*additional/w)*10+(Math.round(ot*additional/w)+Math.round(variable*additional/w)+Math.round(night*additional/w))*5:0;
 const extraCharge=additional*unit+extraIncidents;
 const laborHours=mode==="none"||!w?0:(2+w/3+comm*.2+(ot+variable+night)*.1+(count("altas")+count("bajas"))*.35+count("subsidios")*.75+w*systemic/60);
 const laborCost=laborHours?laborHours*35+20:0;
 const laborBase=mode==="none"||!w?[0,0,0]:tables[grade].slice();
 const labor=laborBase.map(v=>v+(mode==="none"||!w?0:extraCharge));
 const charged=mode==="included"?labor.map((v,i)=>v-laborBase[i]):labor;
 const total=ac.map((v,i)=>v+charged[i]);
 const cost=acCost+laborCost, floor=Math.ceil(cost/.8*100)/100;
 const allowed=missing.length?[]:[5,10].filter(p=>total[0]*(1-p/100)>=floor);
 return {version:"2.0-estimacion",ac,labor,laborBase,charged,total,extraCharge,extraIncidents,detEstimated,grade:["Básica","Intermedia","Compleja","Alta complejidad"][grade],hours:Math.round((hours+laborHours)*100)/100,cost:Math.round(cost*100)/100,floor,allowed,unit,additional,mode,missing,calibrated:false,complexity:score,tax:fiscal};
}
module.exports=engine;
