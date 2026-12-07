'use strict';
const assert=require('node:assert/strict');
const {inspect,combine}=require('./tax-pdf');
const ruc='20999999999';
const ficha=inspect(['FICHA RUC\nRUC: '+ruc+'\nRazón Social: EMPRESA DE PRUEBA SAC\nEstado del Contribuyente: ACTIVO\nCondición del Contribuyente: HABIDO\nActividad Económica Principal: CONSULTORÍA\nDomicilio Fiscal: AV PRUEBA 100\nRENTA MYPE TRIBUTARIO ACTIVO'],'ruc');
assert.equal(ficha.fields.ruc.value,ruc);assert.equal(ficha.fields.regimen.value,'RMT');assert.equal(ficha.fields.empresa.value,'EMPRESA DE PRUEBA SAC');
const dj=inspect(['FORMULARIO 710 RENTA ANUAL 2025\nRUC '+ruc,'TOTAL ACTIVO NETO 390 385\nIngresos brutos del ejercicio: 100000\nIngresos netos del ejercicio: 0\nOpción utilizada para elaborar contabilidad ¿Cuál es la fecha de adopción?'],'dj');
assert.equal(dj.fields.ingresosBrutosPrevMonto.value,100000);assert.equal(dj.fields.ingresosNetosPrevMonto.value,0);assert.equal(dj.fields.activosNetos.value,385);assert.equal(dj.fields.marcoContable,undefined);
const reporte=inspect(['REPORTE TRIBUTARIO\nEMPRESA DE PRUEBA SAC\nRUC: '+ruc,'Total Activos Netos 47066\nIngresos netos acumulados del ejercicio corriente: 15000\nNúmero de trabajadores dependientes: 4'],'reporte');
const merged=combine([ficha,dj,reporte]);assert.equal(merged.fields.ingresosActualMonto.value,15000);assert.equal(merged.fields.trabajadores.value,4);assert.equal(merged.fields.activosNetos.value,385);assert.equal(merged.fields.activosNetosReporte.value,47066);assert.equal(merged.fields.activos,undefined);assert.throws(()=>combine([ficha], '20888888888'),/RUC/);
const missing=inspect(['FORMULARIO 710 RENTA ANUAL 2025\nTOTAL ACTIVO NETO 390 385'],'dj');assert.equal(combine([missing]).fields.activosNetos,undefined);
const conflict=combine([reporte,{fields:{ruc:{value:ruc},trabajadores:{value:9,source:'reporte',page:2}},facts:{},warnings:[]}]);assert.equal(conflict.fields.trabajadores,undefined);assert.equal(conflict.conflicts.trabajadores.length,2);
console.log('Autocompletado tributario: ficha RUC, períodos separados, ceros y conflictos comprobados');

// Regression fixtures contain synthetic data only.
