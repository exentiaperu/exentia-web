'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {clean}=require('./model');
test('create prospect and history',()=>{const q=clean({empresa:'Empresa de prueba',ruc:'20123456789',monto:300,origen:'Instagram'});assert.equal(q.etapa,'Nuevo');assert.equal(q.revision,1);assert.equal(q.history.length,1);assert.equal(q.monto,300);});
test('preserve id, history and original creation date',()=>{const a=clean({empresa:'Prueba'});const b=clean({etapa:'Ganado',nota:'Aceptación registrada'},a);assert.equal(a.id,b.id);assert.equal(b.revision,2);assert.equal(b.history.length,2);assert.equal(b.createdAt,a.createdAt);});
test('reject invalid data',()=>{for(const b of [{empresa:''},{empresa:'X',ruc:'123'},{empresa:'X',monto:-1},{empresa:'X',etapa:'Otro'},{empresa:'X',fecha:'2026-02-31'},{empresa:'X',inicio:'2026-12-31',fin:'2026-12-01'}])assert.throws(()=>clean(b));});
test('ignore client supplied history and id on creation',()=>{const q=clean({empresa:'X',id:'fake',history:[{nota:'fake'}],revision:100});assert.notEqual(q.id,'fake');assert.equal(q.revision,1);assert.equal(q.history.length,1);});
