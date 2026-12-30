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

// Product carousel (homepage)
document.addEventListener('DOMContentLoaded',()=>{
  const vp=document.querySelector('.carousel-viewport'),track=document.querySelector('.carousel-track');
  if(!vp||!track)return;
  const slides=[...track.children],dotsBox=document.querySelector('.car-dots');let i=0,timer=null;
  const dots=slides.map((s,n)=>{const d=document.createElement('button');d.type='button';d.className='car-dot';d.setAttribute('aria-label','Go to product '+(n+1));d.addEventListener('click',()=>{go(n);restart()});dotsBox&&dotsBox.appendChild(d);return d});
  function go(n){i=(n+slides.length)%slides.length;track.style.transform='translateX(-'+(i*100)+'%)';dots.forEach((d,n)=>d.classList.toggle('active',n===i))}
  function restart(){clearInterval(timer);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)timer=setInterval(()=>go(i+1),5000)}
  const prev=document.getElementById('car-prev'),next=document.getElementById('car-next');
  if(prev)prev.addEventListener('click',()=>{go(i-1);restart()});
  if(next)next.addEventListener('click',()=>{go(i+1);restart()});
  vp.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){go(i-1);restart()}if(e.key==='ArrowRight'){go(i+1);restart()}});
  let x0=null;vp.addEventListener('touchstart',e=>x0=e.touches[0].clientX,{passive:true});
  vp.addEventListener('touchend',e=>{if(x0===null)return;const dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>40)go(i+(dx<0?1:-1));x0=null;restart()},{passive:true});
  go(0);restart();
});
