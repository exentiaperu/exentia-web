'use strict';
const {PDFDocument,StandardFonts,rgb}=require('pdf-lib');
const SOURCE='bbf47a382ebd01b22856219f6193071c89eb8057cd12541ea2f094b7706bf719';
function color(hex){const n=parseInt(/^[0-9A-Fa-f]{6}$/.test(hex||'')?hex:'111111',16);return rgb((n>>16)/255,((n>>8)&255)/255,(n&255)/255)}
function safe(font,text){return [...String(text??'').replace(/\u00a0/g,' ').replace(/[‐‑–—]/g,'-')].map(c=>{if(c==='\n')return c;try{font.encodeText(c);return c}catch{return '?'}}).join('')}
function wrap(font,text,size,width){let lines=[];for(const p of text.split(/\r?\n/)){let line='';for(const word of p.trim().split(/\s+/)){if(!word)continue;const next=line?line+' '+word:word;if(font.widthOfTextAtSize(next,size)<=width){line=next;continue}if(line){lines.push(line);line=''}if(font.widthOfTextAtSize(word,size)<=width){line=word;continue}let segment='';for(const c of word){if(segment&&font.widthOfTextAtSize(segment+c,size)>width){lines.push(segment);segment=''}segment+=c}line=segment}if(line||!p.trim())lines.push(line)}return lines}
function fit(font,text,box){const [l,t,r,b]=box.margin||[0,0,0,0],width=box.w-l-r-1,height=box.h-t-b-1;for(let size=Number(box.size)||12;size>=6;size-=.25){const lines=wrap(font,text,size,width),leading=size*1.08;if(lines.length*leading<=height+.2&&lines.every(s=>font.widthOfTextAtSize(s,size)<=width+.1))return {lines,size,leading,width,height,l,t,r,b}}throw new Error('El campo '+box.id+' no cabe en la plantilla madre; resume el contenido en la presentación y conserva el detalle en la cotización formal.')}
async function renderMaster(bytes,{mode,map,values,keep}){
 const pdf=await PDFDocument.load(bytes,{updateMetadata:false});let meta;try{meta=JSON.parse(pdf.getSubject()||'')}catch{throw Error('Metadatos de plantilla PDF inválidos')}
 if(meta.schema!==1||meta.mode!==mode||meta.source_sha256!==SOURCE||pdf.getPageCount()!==12||!Array.isArray(keep)||!keep.includes(12))throw Error('La plantilla PDF no corresponde a la versión original aprobada');
 const fonts={};for(const [key,name] of Object.entries({normal:StandardFonts.Helvetica,bold:StandardFonts.HelveticaBold,italic:StandardFonts.HelveticaOblique,bolditalic:StandardFonts.HelveticaBoldOblique,serif:StandardFonts.TimesRoman,serifbold:StandardFonts.TimesRomanBold,serifitalic:StandardFonts.TimesRomanItalic,serifbolditalic:StandardFonts.TimesRomanBoldItalic}))fonts[key]=await pdf.embedFont(name);
 const pages=pdf.getPages();
 for(const [i,n] of keep.entries()){
  const page=pages[n-1];if(!page)throw Error('Diapositiva de plantilla no disponible');
  for(const box of meta.fields[String(n)]||[]){
   let value;
   if(box.key==='pageNumber')value=String(i+1);
   else if(mode==='formal'){if(!Object.hasOwn(map[n]||{},box.id))throw Error('Campo sin asignar en plantilla: '+n+'/'+box.id);value=map[n][box.id]}
   else value=box.text.replace(/\{\{([A-Z_]+)\}\}/g,(_,key)=>{if(!Object.hasOwn(values,key))throw Error('Campo sin asignar: '+key);return values[key]});
   if(value===undefined||value===null||String(value).trim()==='')continue;
   const frame=box.key==='pageNumber'?{...box,margin:[0,0,0,0]}:n===1&&box.id===7?{...box,w:Math.min(box.w,570)}:box;
   const font=fonts[(box.serif?'serif':'')+(box.bold?'bold':'')+(box.italic?'italic':'')||'normal'];const text=safe(font,value),f=fit(font,text,frame);
   const occupied=f.lines.length*f.leading;let top=box.y+f.t+(box.anchor==='top'?0:Math.max(0,(f.height-occupied)/2));
   for(const line of f.lines){const tw=font.widthOfTextAtSize(line,f.size),offset=box.align==='center'?(f.width-tw)/2:box.align==='right'?f.width-tw:0;page.drawText(line,{x:box.x+f.l+offset,y:page.getHeight()-top-f.size*.84,size:f.size,font,color:color(box.color)});top+=f.leading}
  }
 }
 for(let i=pages.length;i>=1;i--)if(!keep.includes(i))pdf.removePage(i-1);
 pdf.setTitle('EXENTIA | Propuesta comercial');pdf.setSubject('Propuesta comercial generada sobre la plantilla madre original');pdf.setAuthor('EXENTIA Consulting Group');
 const out=Buffer.from(await pdf.save());return out;
}
module.exports={renderMaster,fit,wrap,SOURCE};
