'use strict';
document.addEventListener('DOMContentLoaded',()=>{
  const btn=document.querySelector('.menu-btn'),nav=document.querySelector('nav.main');
  if(btn&&nav){btn.addEventListener('click',()=>{const open=nav.classList.toggle('open');btn.setAttribute('aria-expanded',open)});}
  // Homepage interactive demo search (fictional sample data)
  const q=document.getElementById('demoSearch');
  if(q){const cards=[...document.querySelectorAll('[data-demo]')];const none=document.getElementById('demoNone');
    const run=()=>{const v=q.value.trim().toLowerCase();let shown=0;cards.forEach(c=>{const hit=!v||c.dataset.demo.toLowerCase().includes(v);c.hidden=!hit;if(hit)shown++});if(none)none.hidden=shown>0};
    q.addEventListener('input',run);run();}
  // Contact: build a real mailto / WhatsApp link from chosen category (no fake form send)
  const cat=document.getElementById('inqCat'),msg=document.getElementById('inqMsg'),mail=document.getElementById('inqMail'),wa=document.getElementById('inqWa');
  if(cat&&mail&&wa){const upd=()=>{const subject='Recepto inquiry: '+cat.value;const body=(msg&&msg.value.trim())||'Hello IkramiFy, I have a question about Recepto.';
    mail.href='mailto:ikramifystudio@gmail.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
    wa.href='https://wa.me/923010226151?text='+encodeURIComponent(subject+'\n'+body)};
    cat.addEventListener('change',upd);if(msg)msg.addEventListener('input',upd);upd();}
});
