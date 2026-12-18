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

const {positionedLines,readCasillas}=require('./tax-pdf');
const row=positionedLines([{str:'Sobregiros bancarios',transform:[1,0,0,1,310,700]},{str:'0',transform:[1,0,0,1,550,700]},{str:'Efectivo',transform:[1,0,0,1,20,700]},{str:'359',transform:[1,0,0,1,200,700]},{str:'1000',transform:[1,0,0,1,260,700]},{str:'401',transform:[1,0,0,1,500,700]}]);
const cells=readCasillas(['Estado de situación financiera\n'+row+'\nTOTAL ACTIVO NETO 390 1000 TOTAL PASIVO Y PATRIMONIO 426 1000\nVentas Netas o Ing. por Servicios 461 10000\nDesc., rebajas y bonif. concedidas 462 (1000)\nVentas Netas 463 9000'],2025);
assert.equal(cells[359].value,1000);assert.equal(cells[401].value,0);assert.equal(cells[390].value,1000);assert.equal(cells[426].value,1000);assert.equal(cells[462].value,-1000);assert.equal(cells[463].value,9000);
assert.equal(Object.keys(readCasillas(['TOTAL ACTIVO NETO 390 1000'],2024)).length,0);
const inconsistent=inspect(['FORMULARIO 710 RENTA ANUAL 2025\nRUC '+ruc,'Estado de situación financiera\nTOTAL ACTIVO NETO 390 1000 TOTAL PASIVO Y PATRIMONIO 426 2000'],'dj');assert.equal(inconsistent.warnings.some(x=>x.includes('no concilian')),true);
console.log('Casillas, coordenadas, importes negativos y conciliación: OK');

const {reportPeriods}=require('./tax-pdf');
const periods=reportPeriods(['Ejercicios 2024 2025 2026\nIngresos netos 10000 20000 30000\nIngresos brutos 12000 24000 36000'],2026);
assert.equal(periods.ingresosNetosPrevMonto.value,20000);
assert.equal(periods.ingresosBrutosPrevMonto.value,24000);
assert.equal(periods.ingresosNetosPrevMonto.period,2025);
assert.equal(Object.keys(reportPeriods(['Ingresos netos 10000 20000'],2026)).length,0);
console.log('Reporte tributario por ejercicio: OK');

const tributos = (...rows) => inspect(['FICHA RUC\nRUC: '+ruc, 'Registro de Tributos Afectos\nTributo Afecto desde Marca de Exoneración\n'+rows.join('\n')],'ruc').fields.regimen;
const alta = '01/01/2025';
for (const [text,expected] of [
  ['RENTA - RÉGIMEN MYPE TRIBUTARIO','RMT'],['RENTA - RÉGIMEN ESPECIAL','RER'],
  ['RENTA - REGIMEN GENERAL','Régimen General'],['NUEVO RUS','NRUS'],
  ['03121','RMT'],['3111','RER'],['3031','Régimen General'],['4131','NRUS']
]) {
  const reg=tributos('IGV - OPER. INT. '+alta,text+' '+alta+' - - -');
  assert.equal(reg.value,expected); assert.equal(reg.page,2);
}
for (const line of ['RENTA REGIMEN ESPECIAL INACTIVO','RENTA MYPE TRIBUTARIO NO AFECTO',
  'RENTA REGIMEN ESPECIAL BAJA '+alta,'RMT 01/01/2999','3111 31/02/2025',
  '3121 RENTA REGIMEN ESPECIAL '+alta,'IGV '+alta,'RENTA 5TA CATEGORIA RETENCIONES '+alta]) {
  assert.equal(tributos(line),undefined,line);
}
assert.equal(tributos('3111 '+alta,'3121 '+alta),undefined);
assert.equal(tributos('3111 BAJA '+alta,'3121 '+alta).value,'RMT');
assert.equal(tributos('Tributo Fecha de alta Fecha de baja','3121 '+alta+' 02/02/2025'),undefined);
assert.equal(tributos('Establecimientos Anexos','3111 '+alta),undefined);
console.log('Ficha RUC: tributos, fechas, bajas y ambigüedad OK');

const fichaCir=inspect(['Reporte de Ficha RUC Lima, 01/03/2026\nEJEMPLO S.A.C.\n'+ruc+'\nInformación General del Contribuyente\nEstado del Contribuyente ACTIVO\nCondición del Domicilio Fiscal HABIDO\nFecha de Inicio de Actividades 15/03/2023\n6920 - ACTIVIDADES DE CONTABILIDAD,\nActividad Económica Principal TENEDURÍA DE LIBROS\nDomicilio Fiscal\nDepartamento ICA\nDistrito CHINCHA ALTA\nTipo y Nombre Vía AV. PRUEBA\nNro 100','Registro de Tributos Afectos\nTributo Afecto desde Marca de\nRENTA - REGIMEN MYPE TRIBUTARIO 01/01/2025 - - -'],'ruc');
assert.equal(fichaCir.fields.ruc.value,ruc);
assert.equal(fichaCir.fields.empresa.value,'EJEMPLO S.A.C.');
assert.equal(fichaCir.fields.direccion.value,'AV. PRUEBA NRO 100 CHINCHA ALTA ICA');
assert.equal(fichaCir.fields.actividadEconomica.value,'6920 - ACTIVIDADES DE CONTABILIDAD, TENEDURÍA DE LIBROS');
assert.equal(fichaCir.fields.condicionRuc.value,'HABIDO');
assert.equal(fichaCir.fields.regimen.value,'RMT');
assert.equal(fichaCir.fields.regimen.page,2);
const now=Number(new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'America/Lima'}).format(new Date()));
const annual=inspect(['REPORTE TRIBUTARIO\nEmitido el 01/11/'+now+'\nEJEMPLO S.A.C.\nRUC: '+ruc,
  'INFORMACIÓN ECONÓMICO - FINANCIERA\n'+(now-1)+' '+(now-2)+'\nIngresos Netos del periodo 12,000 R 10,000 O\nTotal Activos Netos 0 O 11,222 R',
  'EJERCICIO ANTERIOR ('+(now-1)+') EJERCICIO CORRIENTE ('+now+')\nMES VENTAS INGRESOS NETOS MES VENTAS INGRESOS NETOS\nTOTAL EJERCICIO 1,000 2,000 123 TOTAL EJERCICIO 9,500 8,500 765',
  'TRABAJADORES DECLARADOS EN LA PLANILLA MENSUAL\n'+now+' '+(now-1)+'\nNúmero de trabajadores dependientes - Rentas de 5ta. Categoría 0 9\nNúmero de trabajadores independientes - Rentas de 4ta. Categoría 25 22'],'reporte');
assert.equal(annual.fields.ingresosNetosPrevMonto.value,12000);
assert.equal(annual.fields.activosNetosReporte.value,0);
assert.equal(annual.fields.trabajadores.value,0);
assert.equal(annual.fields.ingresosActualMonto.value,8500);
assert.equal(annual.fields.ingresosBrutosPrevMonto,undefined);
assert.throws(()=>combine([fichaCir,inspect(['REPORTE TRIBUTARIO\nRUC: 20999999998'],'reporte')]),/RUC/);
assert.equal(inspect(['FORMULARIO 710 RENTA ANUAL 2025\nRUC '+ruc+'\nOpción utilizada para elaborar contabilidad NIIF para las PYME'],'dj').fields.marcoContable.value,'NIIF para las PYME');
console.log('CIR sin dos puntos, importes por ejercicio y planilla: OK');
