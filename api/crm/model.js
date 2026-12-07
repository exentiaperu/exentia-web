'use strict';
const crypto=require('node:crypto');
const stages=['Nuevo','Calificado','Diagnóstico','Propuesta','Negociación','Ganado','Perdido'];
const sources=['Web','WhatsApp','Correo','LinkedIn','Instagram','TikTok','Referido','Otro'];
function fail(m,status=400){throw Object.assign(new Error(m),{status})}
function clean(b,old){
 if(!b||typeof b!=='object'||Array.isArray(b))fail('Datos inválidos');
 const t=(k,max)=>{const v=b[k]??old?.[k]??'';if(typeof v!=='string'||v.length>max)fail('Campo inválido: '+k);return v.trim()};
 const empresa=t('empresa',200),ruc=t('ruc',11),etapa=t('etapa',30)||'Nuevo',origen=t('origen',30)||'Otro',fecha=t('fecha',10),inicio=t('inicio',10),fin=t('fin',10);
 if(!empresa||ruc&&!/^\d{11}$/.test(ruc)||!stages.includes(etapa)||!sources.includes(origen))fail('Revisa empresa, RUC, etapa y origen');
 for(const d of [fecha,inicio,fin])if(d&&(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d))fail('Fecha inválida');
 if(inicio&&fin&&fin<inicio)fail('Vigencia inválida');
 const monto=Number(b.monto??old?.monto??0);if(!Number.isFinite(monto)||monto<0||monto>1e8)fail('Honorarios inválidos');
 const now=new Date().toISOString(),nota=t('nota',2000);
 const history=old?.history||[];if(history.length>=1000)fail('Historial completo; contactar administrador',409);
 return {schema:1,id:old?.id||crypto.randomUUID(),empresa,ruc,etapa,origen,fecha,inicio,fin,monto:Math.round(monto*100)/100,contacto:t('contacto',160),email:t('email',254),telefono:t('telefono',40),servicio:t('servicio',300),cotizacion:t('cotizacion',100),accion:t('accion',500),contrato:t('contrato',100),createdAt:old?.createdAt||now,updatedAt:now,revision:(old?.revision||0)+1,history:[...history,{at:now,etapa,nota: String(b.nota??'').trim(),accion:t('accion',500)}]};
}
module.exports={clean,stages,sources,fail};