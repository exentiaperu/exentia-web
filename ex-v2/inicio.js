(()=>{const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)], d=$('#exdetail dialog'),sel=$('#servicio')
const services=[
['Contabilidad integral','Desde el registro de operaciones hasta los estados financieros.','Registros contables|Conciliaciones bancarias|Cierre y estados financieros','outsourcing-contable'],
['Asesoría tributaria','Revisamos tus operaciones y te ayudamos a anticipar riesgos.','Revisión del régimen tributario|Declaraciones mensuales y anuales|Evaluación de contingencias tributarias','asesoria-tributaria'],
['Planillas y gestión laboral','Calculamos remuneraciones y beneficios de tu equipo.','Procesamiento de planilla|Boletas de pago|Liquidación de beneficios sociales','planillas'],
['Servicios legales','Revisamos contratos y acuerdos de tu empresa.','Asesoría societaria|Revisión contractual|Documentación corporativa','servicios-legales'],
['Constitución de empresas','Te acompañamos desde la elección del tipo de empresa.','Elección de forma societaria|Preparación de documentos|Orientación para el inicio de actividades','constitucion-de-empresas'],
['Procedimientos ante SUNAT','Preparamos contigo la respuesta a una notificación.','Análisis del requerimiento|Organización de sustentos|Atención de fiscalizaciones','fiscalizacion-sunat']]
const opt=['Contabilidad integral','Asesoría tributaria','Gestión de planillas','Servicios legales','Constitución de empresas','Servicios especiales / SUNAT']
all('.services-grid a.service-card').forEach((card,i)=>{
card.addEventListener('click',e=>{
if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!d.showModal||!services[i])return
e.preventDefault()
const [title,desc,items]=services[i]
d.querySelector('h2').textContent=title
d.querySelector('p').textContent=desc
d.querySelector('ul').replaceChildren(...items.split('|').map(x=>{let li=document.createElement('li');li.textContent=x;return li}))
d.querySelector('.more').href=card.href
d.querySelector('.primary').onclick=()=>{sel.value=opt[i];d.close()}
d.showModal()
})
})
d.querySelector('.close').onclick=()=>d.close()
const toggle=()=>document.body.classList.toggle('ex-away',scrollY>$('#inicio').offsetHeight*.72)
addEventListener('scroll',toggle,{passive:true});toggle()
function menuOpen(open){$('nav').classList.toggle('open',open);$('#menu').setAttribute('aria-expanded',open)}
$('#menu').onclick=()=>menuOpen(!$('nav').classList.contains('open'));$('nav').onclick=()=>menuOpen(false)
function current(){ $('.mast').classList.toggle('solid',scrollY>30);let s=all('main section').filter(x=>x.getBoundingClientRect().top<160).pop();all('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+(s?.id==='nosotros'?'liderazgo':s?.id)))}
addEventListener('scroll',current,{passive:true});current()
const city=$('#inicio .city'), canvas=city?.querySelector('canvas'), ctx=canvas?.getContext('2d')
const media=matchMedia('(prefers-reduced-motion:reduce)')
let frame=0, last=0, visible=true
// Decorative motion only: avoid rendering when the hero is offscreen or the tab is hidden.
function motion(t){
 frame=0
 if(!ctx||!visible||document.hidden||media.matches)return
 if(t-last>=1000/30){
  last=t
  ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.globalCompositeOperation='lighter'
  for(let j=0;j<26;j++){
   const side=j%2, phase=(t/(side?10000:7800)+j*.139)%1, k=side?1-phase:phase
   const x=1220+k*452+side*34, y=947-k*280+12*k*k
   const fade=Math.min(1,phase*12,(1-phase)*12)
   const len=13+14*k
   const glow=ctx.createLinearGradient(x-len,y+len*.58,x+len,y-len*.58)
   const color=side?'255,91,57':'255,218,163'
   glow.addColorStop(0,'rgba('+color+',0)')
   glow.addColorStop(.66,'rgba('+color+','+(fade*.56)+')')
   glow.addColorStop(1,'rgba('+color+','+(fade*.92)+')')
   ctx.strokeStyle=glow;ctx.lineWidth=1.4+k*1.2;ctx.shadowBlur=6
   ctx.shadowColor='rgba('+color+',.75)'
   ctx.beginPath();ctx.moveTo(x-len,y+len*.58);ctx.lineTo(x+len,y-len*.58);ctx.stroke()
  }
 }
 frame=requestAnimationFrame(motion)
}
function syncMotion(){
 const active=visible&&!document.hidden&&!media.matches
 city?.classList.toggle('ex-offscreen',!active)
 if(!active){
  if(frame)cancelAnimationFrame(frame)
  frame=0
  if(media.matches&&ctx)ctx.clearRect(0,0,canvas.width,canvas.height)
 }else if(ctx&&!frame){last=0;frame=requestAnimationFrame(motion)}
}
if(city&&'IntersectionObserver' in window){
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;syncMotion()}).observe($('#inicio'))
}
document.addEventListener('visibilitychange',syncMotion)
media.addEventListener('change',syncMotion)
syncMotion()
})();
;(()=>{
const portrait=document.querySelector('.av-portrait')
if(!portrait)return
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
let visible=false
function syncPortrait(){
 if(!visible||document.hidden||reduced.matches){
  portrait.pause()
  if(reduced.matches)portrait.classList.remove('playing')
  return
 }
 if(!portrait.hasAttribute('src'))portrait.src=portrait.dataset.src
 portrait.muted=true
 portrait.play().catch(()=>portrait.classList.remove('playing'))
}
portrait.addEventListener('playing',()=>portrait.classList.add('playing'))
portrait.addEventListener('error',()=>portrait.classList.remove('playing'))
new IntersectionObserver(([entry])=>{
 visible=entry.isIntersecting
 syncPortrait()
}).observe(portrait.parentElement)
document.addEventListener('visibilitychange',syncPortrait)
reduced.addEventListener('change',syncPortrait)
})()

// Keep the mobile reading area and the player controls free of floating links.
;(()=>{
const small=matchMedia('(max-width:840px)')
const sections=[document.querySelector('#liderazgo'),document.querySelector('#institucional')]
const buttons=[document.querySelector('.floating-wa'),document.querySelector('.ex-up')].filter(Boolean)
let last=false,scheduled=false
function check(){
 scheduled=false
 const blocked=small.matches&&sections.some(section=>{
  const box=section.getBoundingClientRect()
  return box.top<innerHeight&&box.bottom>innerHeight-165
 })
 if(last===blocked)return
 last=blocked
 buttons.forEach(button=>{if(blocked)button.style.visibility='hidden';else button.style.removeProperty('visibility')})
}
function update(){if(!scheduled){scheduled=true;requestAnimationFrame(check)}}
addEventListener('scroll',update,{passive:true});addEventListener('resize',update);check()
})()
