/* Bakershill Marketing: gemeinsames Skript der Unterseiten (Menü, Einblenden, Anfrageformular). */
(()=>{
const $=(s,r=document)=>r.querySelector(s);
document.documentElement.classList.add('js');
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Menü */
const nav=$('nav'),burger=$('.burger');
if(burger){burger.addEventListener('click',()=>{const o=nav.classList.toggle('open');burger.setAttribute('aria-expanded',o)})}
document.querySelectorAll('.menu .has>button').forEach(b=>{
  b.addEventListener('click',e=>{e.stopPropagation();const li=b.parentElement,o=!li.classList.contains('open');document.querySelectorAll('.menu .has.open').forEach(x=>{x.classList.remove('open');x.querySelector('button').setAttribute('aria-expanded','false')});li.classList.toggle('open',o);b.setAttribute('aria-expanded',o)});
});
document.addEventListener('click',e=>{if(!e.target.closest('.menu .has')){document.querySelectorAll('.menu .has.open').forEach(x=>{x.classList.remove('open');x.querySelector('button').setAttribute('aria-expanded','false')})}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){nav.classList.remove('open');burger&&burger.setAttribute('aria-expanded','false');document.querySelectorAll('.menu .has.open').forEach(x=>x.classList.remove('open'))}});

/* Einblenden beim Scrollen */
const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add('on');io.unobserve(x.target)}}),{rootMargin:'0px 0px -8% 0px'});
document.querySelectorAll('.rv').forEach(e=>io.observe(e));

/* Karten nacheinander hervorheben */
const cards=[...document.querySelectorAll('.g3 .card .ic, .g2 .card .ic')];
if(cards.length){let i=-1,t=null;const step=()=>{cards.forEach(c=>c.closest('.card').classList.remove('on'));i=(i+1)%cards.length;cards[i].closest('.card').classList.add('on')};
const kio=new IntersectionObserver(es=>{const v=es.some(e=>e.isIntersecting);if(v&&!t){step();t=setInterval(step,RM?4000:2400)}else if(!v&&t){clearInterval(t);t=null}},{threshold:.2});kio.observe(cards[0].closest('.g3, .g2'))}

/* Knöpfe, die das Interesse vorbelegen */
document.querySelectorAll('[data-fp]').forEach(a=>a.addEventListener('click',()=>{const s=$('#fp');if(!s)return;const o=[...s.options].find(o=>o.value===a.dataset.fp||o.text===a.dataset.fp);if(o)s.value=o.value}));

/* Anfrage */
const F=$('#f');if(!F)return;
const SENT=$('#sent'),FM=$('#fmail'),FE=F.elements,DRAFT=!!document.querySelector('.draft');
if(FE.ts)FE.ts.value=Math.floor(Date.now()/1000);
const show=(m,err)=>{SENT.textContent=m;SENT.className=err?'err':'';SENT.style.display='block'};
const v=k=>FE[k]?(FE[k].value||'').trim():'';
const mailto=()=>{const z=[['Name','name'],['Betrieb','betrieb'],['E-Mail','email'],['Telefon','telefon'],['Bestehende Website','webseite'],['Interesse','interesse'],['Wunschtermin','termin'],['Gutschein','gutschein']].filter(x=>FE[x[1]]).map(x=>x[0]+': '+v(x[1])).join('\n');
  return 'mailto:cb@bakershill.group?subject='+encodeURIComponent('Anfrage über marketing.bakershill.group')+'&body='+encodeURIComponent(z+'\n\nNachricht:\n'+v('nachricht'))};
F.addEventListener('submit',async e=>{e.preventDefault();if(FM)FM.hidden=true;
  if(!v('name')){show('Bitte geben Sie Ihren Namen an.',1);FE.name.focus();return}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('email'))){show('Bitte geben Sie eine gültige E-Mail-Adresse an.',1);FE.email.focus();return}
  if(v('telefon')&&v('telefon').replace(/\D/g,'').length<6){show('Bitte prüfen Sie die Telefonnummer.',1);FE.telefon.focus();return}
  if(!FE.dsgvo.checked){show('Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.',1);return}
  if(DRAFT){show('Danke! Das ist ein Entwurf, hier wird nichts versendet. Auf der echten Seite melden wir uns rasch bei Ihnen.');return}
  const b=F.querySelector('button[type=submit]');b.disabled=true;
  try{const r=await fetch(F.action,{method:'POST',body:new FormData(F),headers:{Accept:'application/json'}});const j=await r.json();show(j.message,!j.ok);if(j.ok)F.reset();else if(j.fallback&&FM){FM.href=mailto();FM.hidden=false}}
  catch{show('Senden fehlgeschlagen. Bitte schreiben Sie an cb@bakershill.group oder nutzen Sie den Knopf darunter.',1);if(FM){FM.href=mailto();FM.hidden=false}}
  b.disabled=false});
})();
