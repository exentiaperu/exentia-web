(()=>{const root=document.querySelector('#exv2'),nav=root.querySelector('nav'),btn=root.querySelector('#menu')
function toggle(open){nav.classList.toggle('open',open);btn.setAttribute('aria-expanded',String(open))}
btn.addEventListener('click',()=>toggle(!nav.classList.contains('open')))
nav.addEventListener('click',()=>toggle(false))
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)})
document.addEventListener('click',e=>{if(!root.contains(e.target))toggle(false)})
})()
