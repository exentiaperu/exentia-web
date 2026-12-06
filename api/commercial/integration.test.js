'use strict';
const assert=require('node:assert/strict');
const {create}=require('./model');
const {packageFor,quoteSections,clauses,slides}=require('./documents');
const {store}=require('./storage');
const {PDFDocument}=require('pdf-lib');
const JSZip=require('jszip');
(async()=>{
const body={formulario:{empresa:'EMPRESA FICTICIA',ruc:'20000000000',tipo:'recurrente',servicio:'Contabilidad integral',trabajadores:5,payMode:'separate',eeff:'Mensual',ventas:60,compras:90,movbanco:250,centros:4,importaciones:5,detPagar:20,detCobrar:10,frecuencia:'Mensual'},tier:1,action:'issue',reviewed:true};
const q=create(body,[]);const zip=await JSZip.loadAsync(await packageFor(q));const names=Object.keys(zip.files);assert.equal(names.length,5);for(const name of names){const b=await zip.file(name).async('nodebuffer');if(name.endsWith('.pdf'))assert.ok((await PDFDocument.load(b)).getPageCount()>0);else {const z=await JSZip.loadAsync(b);const xml=name.endsWith('.docx')?await z.file('word/document.xml').async('string'):await z.file('ppt/slides/slide1.xml').async('string');assert.ok(xml.includes('EXENTIA')||xml.includes('EMPRESA FICTICIA'))}}
const revision=create({...body,parent:q.id},[q]);assert.equal(Object.keys((await JSZip.loadAsync(await packageFor(revision))).files).length,7);assert.equal(slides(q).length,11);assert.ok(JSON.stringify(quoteSections(q)).includes(' + IGV'));assert.ok(!JSON.stringify(quoteSections(q)).includes('piso estimado'));
const q2=create({...body,formulario:{...body.formulario,empresa:'EMPRESA FICTICIA B',ruc:'20000000001'}},[]);
const g=create({kind:'group',action:'issue',reviewed:true,empresa:'GRUPO DEMO',members:[{id:q.id,discount:0},{id:q2.id,discount:0}]},[q,q2]);assert.equal(Object.keys((await JSZip.loadAsync(await packageFor(g))).files).length,7);assert.ok(clauses(g,g.data.members[0]).some(x=>x.title.includes('GRUPO')));
process.env.EXENTIA_SITE_ID='demo.sharepoint.com,aaa,bbb';const fs=new Map(),writes=[];const mock=async(url,opts={})=>{const name=decodeURIComponent(url.split('/').pop()==='content'?url.split('/').at(-2).replace(/:$/,''):'');if(url.includes(':/children'))return new Response(JSON.stringify({value:[...fs.keys()].map(name=>({name})).concat([{name:'cotizaciones.json'},{name:'COT-historico.pdf'}])}),{status:200});if(opts.method==='PUT'){writes.push(name);fs.set(name,opts.body);return new Response('{}',{status:200})}if(fs.has(name))return new Response(fs.get(name),{status:200});return new Response(null,{status:404})};
const s=store('test',mock);await s.write(q);assert.equal((await s.read(q.id)).number,q.number);assert.equal((await s.list()).length,1);await s.putPack(q.id,Buffer.from('demo'));assert.equal((await s.getPack(q.id)).toString(),'demo');assert.ok(writes.every(n=>n.startsWith('V2-')));
const panel=require('node:fs').readFileSync(require('node:path').join(__dirname,'../panel/index.js'),'utf8');const pages=JSON.parse(panel.slice(panel.indexOf('const pages=')+12,panel.indexOf(';\nmodule.exports')));for(const p of Object.values(pages))for(const s of p.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(s[1]);
console.log('Paquetes reales, modelos, almacenamiento simulado y scripts: OK');
})().catch(e=>{console.error(e);process.exitCode=1});
