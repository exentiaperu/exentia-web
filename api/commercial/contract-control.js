'use strict';
const bad=m=>{throw Object.assign(Error(m),{status:400})};
function date(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s}
function endDate(start,months=12){if(!date(start)||!Number.isInteger(months)||months<1||months>60)bad('Fecha o vigencia inválida');const d=new Date(start+'T00:00:00Z'),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);const max=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();if(day>max){d.setUTCDate(max)}else{d.setUTCDate(day);d.setUTCDate(d.getUTCDate()-1)}return d.toISOString().slice(0,10)}
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function status(c,now=today()){if(!c.signedAt)return {state:'Pendiente de firma',days:null};const days=Math.round((Date.parse(c.fin)-Date.parse(now))/86400000);return {state:days<0?'Vencido':c.inicio>now?'Programado':days<=60?'Próximo a vencer':'Vigente',days}}
module.exports={date,endDate,today,status,bad};