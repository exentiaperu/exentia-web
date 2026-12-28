'use strict';
const assert=require('node:assert/strict');
const {create}=require('./model');
const {packageFor,contractPackage,validateLegal,quoteSections,clauses,slides}=require('./documents');
const {store}=require('./storage');
const {PDFDocument}=require('pdf-lib');
const JSZip=require('jszip');
(async()=>{
const body={formulario:{empresa:'EMPRESA FICTICIA',ruc:'20000000000',tipo:'recurrente',servicio:'Contabilidad integral',trabajadores:5,payMode:'separate',eeff:'Mensual',ventas:60,compras:90,movbanco:250,centros:4,importaciones:5,detPagar:20,detCobrar:10,frecuencia:'Mensual'},tier:1,action:'issue',reviewed:true};
process.env.EXENTIA_SITE_ID='demo.sharepoint.com,aaa,bbb';const fs=new Map(),writes=[],sessions=new Map();let sid=0;
const mock=async(url,opts={})=>{
 if(url.startsWith('https://upload.example/')){assert.ok(!opts.headers.Authorization);const name=sessions.get(url);if(fs.has(name))return new Response('{}',{status:409});fs.set(name,opts.body);writes.push(name);return new Response('{}',{status:201});}
 const name=decodeURIComponent(url.split('/').at(-2)?.replace(/:$/,'')||'');
 if(url.endsWith(':/createUploadSession')){assert.equal(JSON.parse(opts.body).item['@microsoft.graph.conflictBehavior'],'fail');if(fs.has(name))return new Response('{}',{status:409});const uploadUrl='https://upload.example/'+(++sid);sessions.set(uploadUrl,name);return new Response(JSON.stringify({uploadUrl}),{status:200});}
 if(url.includes(':/children'))return new Response(JSON.stringify({value:[...fs.keys()].map(name=>({name})).concat([{name:'cotizaciones.json'},{name:'COT-historico.pdf'}])}),{status:200});
 if(opts.method==='PUT'){writes.push(name);fs.set(name,opts.body);return new Response('{}',{status:200})}if(fs.has(name))return new Response(fs.get(name),{status:200});return new Response(null,{status:404});
};
const s=store('test',mock),clock=new Date('2027-01-01T04:59:00Z'),nextYear=new Date('2027-01-01T05:00:00Z');
const draft=create({...body,action:'save'},[],clock);assert.equal(draft.number,null);await s.write(draft);
const q=await s.issue(create(body,[],clock));assert.equal(q.number,'2026-001');
const another=create({...body,formulario:{...body.formulario,empresa:'EMPRESA FICTICIA B',ruc:'20000000001'}},[],clock),third=create(body,[],clock);
const both=await Promise.all([s.issue(another),s.issue(third)]);assert.deepEqual(both.map(x=>x.number).sort(),['2026-002','2026-003']);assert.equal((await s.issue(another)).number,both[0].number);
const year=await s.issue(create(body,[],nextYear));assert.equal(year.number,'2027-001');
const rev=await s.issue(create({...body,parent:q.id},[q],nextYear));assert.equal(rev.number,q.number);assert.equal(rev.revision,1);
await assert.rejects(s.issue(create({...body,parent:q.id},[q],nextYear)),/revisión/i);
assert.equal((await s.read(q.id)).number,q.number);
const zip=await JSZip.loadAsync(await packageFor(q));assert.equal(Object.keys(zip.files).length,3);assert.equal(slides(q).length,11);
const legal={ruc:q.data.ruc,direccion:'Av. Ejemplo 100, Lima',representante:'Representante de prueba',tipoDocCliente:'DNI',dni:'00000001',representanteExentia:'Representante ficticio',tipoDocExentia:'DNI',dniExentia:'00000002',inicio:'2027-01-01',fin:'2027-12-31',fechaFirma:'2026-12-31',lugarFirma:'Lima',correoCliente:'cliente@example.com',correoExentia:'firma@example.com'};
await assert.rejects(contractPackage(q,{confirmed:true,legal:{}}),/Completa/);
await assert.rejects(contractPackage(q,{confirmed:false,legal}),/Confirma/);
const contract=await JSZip.loadAsync(await contractPackage(q,{confirmed:true,legal}));assert.equal(Object.keys(contract.files).length,2);
for(const name of Object.keys(contract.files)){const b=await contract.file(name).async('nodebuffer');if(name.endsWith('.pdf'))assert.ok((await PDFDocument.load(b)).getPageCount()>0);else {const z=await JSZip.loadAsync(b),xml=await z.file('word/document.xml').async('string');assert.ok(xml.includes('016-2024-JUS'));assert.ok(xml.includes('Representante de prueba'));assert.ok(!xml.includes('BORRADOR'));assert.ok(!xml.includes('[REPRESENTANTE'));}}
assert.ok(clauses(q,validateLegal(q,{confirmed:true,legal})).some(x=>x.body.includes('artículo 1328')));
const adenda=await contractPackage(rev,{confirmed:true,document:'addendum',legal:{...legal,contratoOriginal:'CTR-DEMO',fechaOriginal:'2026-12-31',fechaVigencia:'2027-02-01'}});assert.equal(Object.keys((await JSZip.loadAsync(adenda)).files).length,2);
const fixture=require('./brand').png(),sigLegal={...legal,representanteExentia:'',dniExentia:'',tipoDocExentia:'DNI'};
const defaults=validateLegal(q,{confirmed:true,legal:sigLegal});assert.equal(defaults.formulario.representanteExentia,'Alessandro Axel Valdizan Huaynalaya');assert.equal(defaults.formulario.dniExentia,'70052466');
await assert.rejects(contractPackage(q,{confirmed:true,legal:sigLegal,applyCorporateSignature:true}),/firma autorizada/i);
await assert.rejects(contractPackage(q,{confirmed:true,legal,applyCorporateSignature:true},fixture),/firma autorizada/i);
const unsigned=await JSZip.loadAsync(await contractPackage(q,{confirmed:true,legal:sigLegal},fixture));
const signed=await JSZip.loadAsync(await contractPackage(q,{confirmed:true,legal:sigLegal,applyCorporateSignature:true},fixture));
const readWord=async z=>JSZip.loadAsync(await z.file(Object.keys(z.files).find(x=>x.endsWith('.docx'))).async('nodebuffer'));
const u=await readWord(unsigned),v=await readWord(signed);const xml=await v.file('word/document.xml').async('string'),ux=await u.file('word/document.xml').async('string');
assert.equal((xml.match(/<w:drawing>/g)||[]).length,(ux.match(/<w:drawing>/g)||[]).length+1);assert.ok(xml.includes('____________________________'));assert.ok(xml.includes('EL CLIENTE'));
const signedPdf=await PDFDocument.load(await signed.file(Object.keys(signed.files).find(x=>x.endsWith('.pdf'))).async('nodebuffer'));assert.ok(signedPdf.getPageCount()>0);
const g=await s.issue(create({kind:'group',action:'issue',reviewed:true,empresa:'GRUPO DEMO',members:[{id:q.id,discount:0},{id:both[0].id,discount:0}]},[q,both[0]],nextYear));assert.equal(g.number,'2027-002');assert.equal(Object.keys((await JSZip.loadAsync(await contractPackage(g,{member:q.id,confirmed:true,legal}))).files).length,2);
assert.equal(await s.acceptance(q.id),null);const acceptance=await s.accept(q,{evidence:'Correo de prueba'});assert.equal(acceptance.number,q.number);assert.equal((await s.acceptance(q.id)).evidence,'Correo de prueba');assert.ok((await s.acceptedIds()).includes(q.id));assert.equal(await s.acceptance(rev.id),null);await s.putPack(q.id,Buffer.from('demo'));assert.equal((await s.getPack(q.id)).toString(),'demo');await s.putContract(q.id,rev.id,Buffer.from('contrato'));assert.deepEqual(await s.contracts(q.id),[rev.id]);assert.ok(writes.every(n=>n.startsWith('V2-')||n.startsWith('V3-')));
const panel=require('node:fs').readFileSync(require('node:path').join(__dirname,'../panel/index.js'),'utf8');const pages=JSON.parse(panel.slice(panel.indexOf('const pages=')+12,panel.indexOf(';\nmodule.exports')));for(const p of Object.values(pages))for(const s of p.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(s[1]);

const formalForm={perfilCliente:'sin-ruc',empresa:'PERSONA DE PRUEBA',actividadEconomica:'Comercio',regimen:'NRUS',formalServices:['ruc','regimen'],alcance:'Declaraciones mensuales'};
const formalBody={kind:'individual',action:'issue',reviewed:true,formulario:formalForm,setup:200,monthly:200};
const formal=await s.issue(create(formalBody,[],nextYear));
assert.equal(formal.number,'2027-003');assert.equal(formal.data.ruc,'');assert.equal(formal.data.total,236);assert.equal(formal.data.setup,200);
assert.equal((await s.read(formal.id)).data.formalizacion,true);
assert.ok(quoteSections(formal).some(x=>x.body.includes('236.00 incluido IGV')));
assert.ok(quoteSections(formal).some(x=>x.body.includes('236.00 incluido IGV')));
assert.ok(!quoteSections(formal).some(x=>x.body.includes('20000000000')));
const formalZip=await JSZip.loadAsync(await packageFor(formal));assert.equal(Object.keys(formalZip.files).length,3);
for(const n of Object.keys(formalZip.files).filter(n=>n.endsWith('.pdf')))assert.ok((await PDFDocument.load(await formalZip.file(n).async('nodebuffer'))).getPageCount()>0);
assert.throws(()=>create({...formalBody,formulario:{...formalForm,ruc:'10123456789'}},[],nextYear),/sin RUC/);
assert.throws(()=>create({...formalBody,annual:100},[],nextYear),/declaración anual/i);
assert.throws(()=>create({...formalBody,formulario:{...formalForm,alcance:''}},[],nextYear),/alcance/i);
assert.throws(()=>validateLegal(formal,{confirmed:true,legal}),/personas? naturales?/i);
const ruc10Body={...formalBody,setup:0,formulario:{...formalForm,perfilCliente:'ruc10',ruc:'10123456789',formalServices:[]}};
const ruc10=create(ruc10Body,[],nextYear);assert.equal(ruc10.data.setup,0);assert.equal(ruc10.data.net,200);assert.equal(ruc10.data.total,236);assert.ok(!quoteSections(ruc10).some(x=>x.title==='Honorarios profesionales'&&x.body.includes('pago único')));
assert.throws(()=>create({...ruc10Body,setup:200},[],nextYear),/únicamente/);assert.throws(()=>create({...ruc10Body,monthly:0},[],nextYear),/únicamente/);assert.throws(()=>create({...ruc10Body,annual:300},[],nextYear),/únicamente/);
const pricing=require('./formalization').pricing;
for(const [regimen,min,rec,high] of [['NRUS',200,250,300],['RER',350,450,550],['RMT',500,650,850],['Régimen General',700,950,1200]]){
 const body={...ruc10Body,monthly:min,formulario:{...ruc10Body.formulario,regimen}};
 assert.equal(create(body,[],nextYear).data.floor,min);
 assert.throws(()=>create({...body,monthly:min-1},[],nextYear),/mínimo/);
 assert.throws(()=>create({...formalBody,monthly:min-1,formulario:{...formalForm,regimen}},[],nextYear),/mínimo/);
 assert.equal(pricing(regimen,{ventas:31}).recommended,rec);assert.equal(pricing(regimen,{compras:101}).recommended,high);
}
const personalBody={...formalBody,setup:0,monthly:0,annual:300,formulario:{perfilCliente:'sin-negocio',empresa:'PERSONA DE PRUEBA',regimen:'Por definir'}};
const personal=create(personalBody,[],nextYear);assert.equal(personal.data.annual,300);assert.equal(personal.data.net,0);
assert.ok(quoteSections(personal).some(x=>x.body.includes('354.00 incluido IGV')));
assert.throws(()=>create({...personalBody,annual:299},[],nextYear),/mínimo/);
const formalPage=require('../panel/formalization-page');for(const x of formalPage.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(x[1]);

const revisedFormal=create({...ruc10Body,parent:ruc10.id,formulario:{...ruc10Body.formulario,condPago:'Pago dentro de los primeros cinco días hábiles',inicioServicio:'Enero de 2027'}},[ruc10],nextYear);
assert.ok(quoteSections(revisedFormal).some(x=>x.body.includes('Pago dentro de los primeros cinco días hábiles')));
assert.ok(slides(revisedFormal).some(x=>x[2].includes('Pago dentro de los primeros cinco días')));
assert.ok(slides(revisedFormal).some(x=>x[2].includes('Enero de 2027')));
assert.ok(slides(revisedFormal).length>=7);
const {originalFile,formalShapes,fillFormal}=require('./original-ppt');
const mother=new JSZip(),shapeMap=formalShapes(revisedFormal).map;
for(let n=1;n<=11;n++){mother.file('ppt/slides/slide'+n+'.xml','<p:sld><p:spTree>'+Object.keys(shapeMap[n]||{}).map(id=>'<p:sp><p:nvSpPr><p:cNvPr id="'+id+'"/></p:nvSpPr><p:txBody><a:p><a:r><a:t>Original</a:t></a:r></a:p></p:txBody></p:sp>').join('')+'</p:spTree></p:sld>');}
mother.file('ppt/presentation.xml','<p:presentation><p:sldIdLst>'+Array.from({length:11},(_,i)=>'<p:sldId id="'+(256+i)+'" r:id="rId'+(i+2)+'"/>').join('')+'</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>');
mother.file('ppt/_rels/presentation.xml.rels','<Relationships>'+Array.from({length:11},(_,i)=>'<Relationship Id="rId'+(i+2)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide'+(i+1)+'.xml"/>').join('')+'</Relationships>');
mother.file('ppt/slides/_rels/slide11.xml.rels','<Relationships><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>');
mother.file('[Content_Types].xml','<Types></Types>');mother.file('ppt/media/original.png',Buffer.from('original'));
const motherBytes=await mother.generateAsync({type:'nodebuffer'});
const pptArchive=await JSZip.loadAsync(await fillFormal(motherBytes,revisedFormal));
assert.equal((await pptArchive.file('ppt/presentation.xml').async('string')).match(/<p:sldId\b/g).length,8);
assert.ok((await pptArchive.file('ppt/slides/slide10.xml').async('string')).includes('200.00'));
assert.ok((await pptArchive.file('ppt/slides/slide12.xml').async('string')).includes('TikTok'));
assert.ok((await pptArchive.file('ppt/slides/_rels/slide12.xml.rels').async('string')).includes('https://exentia.pe/'));
assert.equal(await pptArchive.file('ppt/media/original.png').async('string'),'original');
const {clearMasterCache,replacements}=require('./original-ppt');
const {SOURCE,fit}=require('./master-pdf');
const fixturePdf=async(mode,fields)=>{
 const doc=await PDFDocument.create();for(let i=0;i<12;i++)doc.addPage([960,540]);
 doc.setSubject(JSON.stringify({schema:1,mode,source_sha256:SOURCE,fields}));
 return Buffer.from(await doc.save());
};
const box=(id,key,text,x=50,y=100)=>({id,key,text,x,y,w:580,h:45,size:12,color:'111111',align:'left',anchor:'middle',margin:[0,0,0,0]});
const formalFields={'1':[box(7,'shape',''),box(13,'shape','',50,200)],'3':[box(6,'shape','')],'10':[box(7,'shape','')]};
const formalPdf=await fixturePdf('formal',formalFields),corporatePdf=await fixturePdf('corporate',{'1':[box(7,'template','{{SERVICE}}'),box(13,'template','{{CLIENT}}',50,200)]});
const calls=[];
const fetchAsset=async(t,url)=>{calls.push(url);assert.equal(t,'fixture-token');assert.ok(!url.includes('format=pdf'));return url.includes('01EYOQQF2NYB2N3IITFJEKBXVAJEDJAVAO')?formalPdf:corporatePdf};
clearMasterCache();
const generated=await originalFile(revisedFormal,'presentation',{token:'fixture-token',fetchAsset});
assert.equal(generated.presentationMode,'master');assert.equal((await PDFDocument.load(generated.bytes)).getPageCount(),8);
const socialPdf=await PDFDocument.load(generated.bytes);const {PDFName,PDFArray,PDFDict,PDFString}=require('pdf-lib');const annotations=socialPdf.getPage(7).node.Annots();assert.equal(annotations.size(),6);const urls=Array.from({length:annotations.size()},(_,i)=>annotations.lookup(i,PDFDict).lookup(PDFName.of('A'),PDFDict).lookup(PDFName.of('URI'),PDFString).decodeText());assert.ok(urls.includes('https://wa.me/51936917107'));assert.ok(urls.includes('https://exentia.pe/'));assert.ok(urls.includes('mailto:contacto@exentia.pe'));assert.ok(!urls.some(url=>/instagram\.com/i.test(url)));

const corporate=await originalFile(q,'presentation',{token:'fixture-token',fetchAsset});
assert.equal(corporate.presentationMode,'master');assert.equal((await PDFDocument.load(corporate.bytes)).getPageCount(),12-replacements(q).remove.length);
assert.equal(calls.length,2);
await originalFile(revisedFormal,'presentation',{token:'fixture-token',fetchAsset});assert.equal(calls.length,2);
clearMasterCache();
await assert.rejects(originalFile(revisedFormal,'presentation',{token:'fixture-token',fetchAsset:async()=>{throw Error('HTTP 503')}}),/plantilla madre original/);
assert.equal((await originalFile(revisedFormal,'quote')).mime,'application/pdf');
const longScope='Texto de prueba para validar que un párrafo muy extenso no se divida entre las diapositivas. '.repeat(7);
const longQuote=create({...ruc10Body,formulario:{...ruc10Body.formulario,alcance:longScope}},[],nextYear);
assert.equal(formalShapes(longQuote).map[3][6],'Servicio mensual según el alcance íntegro de la cotización formal.');
assert.ok(quoteSections(longQuote).some(x=>x.body.includes(longScope.trim())));
console.log('PDF original: fondo de plantilla, ajuste de texto, caché, sin conversión remota ni sustitución de diseño');
await assert.rejects(s.deleteQuote(q.id,q.createdAt),/última revisión|aceptación|contrato|grupo/);
const disposable=await s.issue(create(ruc10Body,[],nextYear));await s.deleteQuote(disposable.id,disposable.createdAt);assert.ok(!(await s.listActive()).some(x=>x.id===disposable.id));await assert.rejects(s.readActive(disposable.id),/eliminada/);const next=await s.issue(create(ruc10Body,[],nextYear));assert.notEqual(next.number,disposable.number);

assert.ok(formalPage.includes('Ver PPT en PDF'));assert.ok(formalPage.includes('Compartir presentación PDF'));assert.ok(formalPage.includes('Modificar cotización'));
console.log('Presentación profesional, condiciones, PPTX y PDF de la plantilla madre: OK');

console.log('Persona natural sin RUC, correlativo compartido, importes, PDF/PPTX y controles: OK');

console.log('Correlativos anuales concurrentes, revisiones, idempotencia, contratos completos, anexos y adendas: OK');
})().catch(e=>{console.error(e);process.exitCode=1});