(()=>{const f=document.getElementById('contactForm'),msg=document.getElementById('ex-result'),btn=document.getElementById('ex-submit');
f.addEventListener('submit',async e=>{e.preventDefault();if(btn.disabled||!f.reportValidity())return;
let d=data();if(!d.nombre){msg.textContent='Indica tu nombre o empresa.';return}
btn.disabled=true;msg.textContent='Registrando tu consulta…';
try{let r=await fetch('/api/consulta-web',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...d,acepto:f.elements.acepto.checked,website:f.elements.website.value}),signal:AbortSignal.timeout(32000)});
if(r.status===429){msg.textContent='Espera un minuto antes de volver a enviar o usa WhatsApp.';return}
if(r.status!==201||!(await r.json()).ok)throw Error();
msg.textContent='Recibimos tu consulta. El equipo de EXENTIA te responderá al correo indicado. No necesitas enviarla de nuevo.';f.reset();if(typeof gtag==='function')gtag('event','generate_lead',{method:'formulario_web'});
}catch{msg.textContent='No pudimos confirmar la recepción. Conservamos los campos para que puedas enviarlos por correo o WhatsApp.'}finally{btn.disabled=false}
})})();