'use strict';
const RATE=.12;
const round=x=>Math.round(x*100)/100;
function billing(net,{currency='PEN',fx=1,subject=true}={}){
 if(!Number.isFinite(net)||net<0)throw Error('Importe inválido');
 if(currency==='USD'&&(!Number.isFinite(fx)||fx<=0))throw Error('Tipo de cambio requerido');
 const igv=round(net*.18),total=round(net+igv),totalPEN=round(total*(currency==='USD'?fx:1));
 const applies=subject&&totalPEN>700,depositPEN=applies?round(totalPEN*RATE):0;
 return {rate:RATE,net,igv,total,totalPEN,applies,depositPEN,directPEN:round(totalPEN-depositPEN)};
}
module.exports={billing,RATE};
