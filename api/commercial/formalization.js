'use strict';
const catalog={
 asesoria:'Asesoría para iniciar o formalizar el negocio',
 ruc:'Asistencia para inscripción o actualización del RUC',
 regimen:'Evaluación del régimen tributario aplicable',
 sol:'Asistencia para obtener o recuperar Clave SOL',
 comprobantes:'Configuración inicial de comprobantes electrónicos',
 obligaciones:'Orientación sobre obligaciones tributarias iniciales'
};
const fail=m=>{throw Object.assign(Error(m),{status:400})};
const str=(v,n=180)=>String(v??'').trim().slice(0,n);
const round=x=>Math.round(x*100)/100;
const amount=(v,k,max=1000000)=>{const n=Number(v??0);if(!Number.isFinite(n)||n<0||n>max)fail('Importe inválido: '+k);return round(n)};
function estimate(b){
 const f=b.formulario||{},perfil=str(f.perfilCliente),empresa=str(f.empresa),ruc=str(f.ruc),regimen=str(f.regimen);
 if(!['ruc10','sin-ruc','sin-negocio'].includes(perfil))fail('Selecciona el perfil del cliente');
 if(!empresa)fail('Ingresa los nombres y apellidos del cliente');
 if(perfil==='ruc10'&&!/^10\d{9}$/.test(ruc))fail('Ingresa un RUC 10 de 11 dígitos');
 if(perfil==='sin-ruc'&&ruc)fail('El cliente sin RUC no debe tener un número registrado');
 if(perfil==='sin-negocio'&&ruc&&!/^10\d{9}$/.test(ruc))fail('RUC 10 inválido');
 if(!['Por definir','NRUS','RER','RMT','Régimen General'].includes(regimen))fail('Régimen inválido');
 const selected=[...new Set(Array.isArray(f.formalServices)?f.formalServices:[])];
 if(selected.some(k=>!Object.hasOwn(catalog,k)))fail('Servicio no reconocido');
 const setup=amount(b.setup,'formalización'),net=amount(b.monthly,'mensualidad'),annual=amount(b.annual,'declaración anual');
 if(perfil==='ruc10'&&(selected.length||setup||annual||!net))fail('Para RUC 10 con negocio cotiza únicamente el honorario mensual, sin cargos separados de formalización o DJ anual');
 if(!selected.length&&setup||selected.length&&!setup)fail('Selecciona servicios iniciales e ingresa su honorario');
 if(!setup&&!net&&!annual)fail('Ingresa al menos un honorario');
 if(annual&&(!net||!['RMT','Régimen General'].includes(regimen)))fail('La declaración anual requiere servicio mensual y régimen RMT o General confirmado');
 const alcance=str(f.alcance,1000);if(net&&!alcance)fail('Describe el alcance del servicio mensual');
 const correo=str(f.correo);if(correo&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo))fail('Correo inválido');
 const vigencia=Number(b.vigencia??15);if(!Number.isInteger(vigencia)||vigencia<1||vigencia>365)fail('Vigencia inválida');
 const actividadEconomica=str(f.actividadEconomica);if(!actividadEconomica)fail('Indica la actividad o negocio previsto');
 return {formalizacion:true,empresa,ruc,contacto:empresa,currency:'PEN',fx:1,net,normal:net,acc:net,payroll:0,annual,setup,regularization:0,pct:0,promo:0,promoMonths:0,promotional:net,floor:0,igv:round(net*.18),total:round(net*1.18),vigencia,duracion:12,warnings:[],pricing:{mode:'none',tax:{annual:!!annual}},formulario:{perfilCliente:perfil,empresa,ruc,contacto:empresa,correo,telefono:str(f.telefono,40),actividadEconomica,regimen,formalServices:selected,alcance,obs:str(f.obs,1000),tipo:net?'recurrente':'puntual',servicio:perfil==='ruc10'?'Servicio contable y tributario mensual':'Formalización y acompañamiento tributario'}};
}
const money=n=>'S/ '+Number(n).toFixed(2);
function feeLines(d){return [['Servicios iniciales (pago único)',d.setup],['Servicio mensual',d.net],['Declaración anual (cuando corresponda)',d.annual]].filter(x=>x[1]>0).map(([label,n])=>label+': '+money(n)+' + IGV ('+money(round(n*1.18))+' incluido IGV)');}
function scope(d){const f=d.formulario;return [...f.formalServices.map(k=>catalog[k]),...(d.net?['Servicio mensual: '+f.alcance]:[]),...(d.annual?['Declaración anual de renta empresarial ordinaria, según régimen confirmado.']:[]),...(f.obs?['Observaciones: '+f.obs]:[])];}
function profile(d){return {'ruc10':'Persona natural con negocio - RUC 10','sin-ruc':'Emprendedor sin RUC','sin-negocio':'Persona natural sin negocio'}[d.formulario.perfilCliente];}
module.exports={estimate,feeLines,scope,profile};
