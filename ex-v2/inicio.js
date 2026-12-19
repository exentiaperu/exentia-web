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
const ctx=$('canvas').getContext('2d')
function motion(t){if(scrollY>innerHeight*1.2||document.hidden){running=false;return}running=true;ctx.clearRect(0,0,1672,941);ctx.globalCompositeOperation='lighter'
for(let j=0;j<26;j++){let side=j%2,k=(t/8400+j*.139)%1;if(side)k=1-k
let x=1220+k*452+side*34,y=947-k*280+12*k*k
ctx.strokeStyle=side?'#ff5528a0':'#ffda99a8';ctx.lineWidth=2;ctx.shadowBlur=9;ctx.shadowColor=side?'red':'orange';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+22,y-13);ctx.stroke()}
requestAnimationFrame(motion)}
let running=false
const media=matchMedia('(prefers-reduced-motion:reduce)')
function resume(){if(!running&&!media.matches&&!document.hidden&&scrollY<innerHeight*1.2){running=true;requestAnimationFrame(motion)}}
addEventListener('scroll',resume,{passive:true});document.addEventListener('visibilitychange',resume);resume()
})();
;(()=>{
const photo=document.querySelector('.av-photo'),lids=document.querySelector('#av-lids')
const motion=matchMedia('(prefers-reduced-motion:reduce)')
const eyes=[
['M239 153','Q305 97 365 175','Q303 182 239 153',[275,125,327,121],[274,169,325,177],[326,174,275,169]],
['M494 198','Q549 140 611 215','Q551 216 494 198',[516,165,578,161],[521,195,573,213],[577,213,521,195]]]
function frame(t){
 lids.setAttribute('opacity',Math.min(1,t*6))
 eyes.forEach(([start,top,bottom,a,b,c],i)=>{
 const [upper,edge,lower]=lids.children[i].children
 const curve='C'+a.map((v,j)=>v+(b[j]-v)*t).join(' ')+(i?' 611 215':' 365 175')

 upper.setAttribute('d',start+top+'C'+a.map((_,j)=>{let k=(j+2)%4;return a[k]+(b[k]-a[k])*t}).join(' ')+(i?' 494 198Z':' 239 153Z'))
 edge.setAttribute('d',start+curve)
 lower.setAttribute('d',(i?'M611 215':'M365 175')+bottom+'C'+[c[2],c[3]+(1-t)*10,c[0],c[1]+(1-t)*10].join(' ')+(i?' 611 215Z':' 365 175Z'))
 })
}
let active=false,timeout,raf
function schedule(first){
 clearTimeout(timeout); cancelAnimationFrame(raf);frame(0)
 if(!active||document.hidden||motion.matches)return
 timeout=setTimeout(()=>{let begin
 function tick(now){begin??=now;let u=now-begin
 if(u>=248){schedule(false);return}
 const k=u<83?u/83:u<109?1:(248-u)/139
 frame(k*k*(3-2*k));raf=requestAnimationFrame(tick)}
 raf=requestAnimationFrame(tick)},first?2300:5500+Math.random()*4000)
}
new IntersectionObserver(([entry])=>{active=entry.isIntersecting&&entry.intersectionRatio>=.35;schedule(true)},{threshold:[0,.35]}).observe(photo)
document.addEventListener('visibilitychange',()=>schedule(true));motion.addEventListener('change',()=>schedule(true))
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
