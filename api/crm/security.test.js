'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const auth=require('../auth-local/index');
const original=auth.requireSession;
const authPath=require.resolve('./index');
function handler(allowed){auth.requireSession=async()=>allowed;delete require.cache[authPath];const h=require('./index');auth.requireSession=original;return h}
function ctx(view){return {bindingData:{view},log:{error(){}}}}
test('anonymous panel redirects and data endpoints deny access',async()=>{const h=handler(false);for(const view of ['panel','records','integration']){const c=ctx(view);await h(c,{method:'GET',headers:{}});assert.equal(c.res.status,view==='panel'?302:403);assert.equal(c.res.headers['Cache-Control'],'no-store, private');if(view==='panel')assert.equal(c.res.headers.Location,'/acceso.html');}});
test('authenticated writes reject preview, missing origin and foreign origin',async()=>{const h=handler(true);for(const origin of [undefined,'https://white-plant-055c05310-26.centralus.1.azurestaticapps.net','https://example.org']){const c=ctx('records');await h(c,{method:'POST',headers:{origin,'content-type':'application/json'},body:{empresa:'Demo'}});assert.equal(c.res.status,403);}});
test('authenticated writes reject non JSON',async()=>{const h=handler(true),c=ctx('records');await h(c,{method:'POST',headers:{origin:'https://exentia.pe','content-type':'text/plain'},body:{}});assert.equal(c.res.status,403)});
test('authenticated panel uses no-store and no framing',async()=>{const h=handler(true),c=ctx('panel');await h(c,{method:'GET',headers:{}});assert.equal(c.res.status,200);assert.match(c.res.headers['Content-Security-Policy'],/frame-ancestors 'none'/);assert.match(c.res.body,/EXENTIA/)});
