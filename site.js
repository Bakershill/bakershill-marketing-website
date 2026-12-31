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

/* Prüfung direkt bei der Eingabe: nach dem Verlassen eines Felds oder beim Tippen, sobald es einmal geprüft wurde */
const RULES={name:v=>v?'':'Bitte geben Sie Ihren Namen an.',
 email:v=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)?'':(v?'Das sieht nicht nach einer E-Mail-Adresse aus, bitte prüfen Sie sie (z. B. name@firma.at).':'Bitte geben Sie Ihre E-Mail-Adresse an, damit wir antworten können.'),
 telefon:v=>!v||v.replace(/\D/g,'').length>=6?'':'Bitte prüfen Sie die Telefonnummer, mindestens 6 Ziffern.',
 dsgvo:(v,el)=>el.checked?'':'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.'};
const lab=el=>el.closest('label');
const note=el=>{const l=lab(el);let n=l.querySelector('.fe');if(!n){n=document.createElement('small');n.className='fe';n.id=(el.id||el.name)+'-fe';l.appendChild(n);el.setAttribute('aria-describedby',n.id)}return n};
const check=(k,soft)=>{const el=FE[k];if(!el)return true;const val=(el.value||'').trim(),m=RULES[k](val,el),l=lab(el);
  if(!m){l.classList.remove('bad');el.removeAttribute('aria-invalid');l.classList.toggle('ok',k!=='dsgvo'&&!!val);return true}
  l.classList.remove('ok');if(soft)return false;l.classList.add('bad');note(el).textContent=m;el.setAttribute('aria-invalid','true');return false};
Object.keys(RULES).forEach(k=>{const el=FE[k];if(!el)return;
  el.addEventListener('blur',()=>{el.dataset.t=1;check(k)});
  el.addEventListener('change',()=>{el.dataset.t=1;check(k)});
  el.addEventListener('input',()=>check(k,!el.dataset.t))});
F.addEventListener('reset',()=>{F.querySelectorAll('label.bad,label.ok').forEach(l=>l.classList.remove('bad','ok'));Object.keys(RULES).forEach(k=>{if(FE[k])delete FE[k].dataset.t})});
const pruefen=()=>{const bad=Object.keys(RULES).filter(k=>{if(FE[k])FE[k].dataset.t=1;return !check(k)});if(bad.length){show(bad.length>1?'Bitte prüfen Sie die markierten Felder.':note(FE[bad[0]]).textContent,1);FE[bad[0]].focus();return false}return true};
F.addEventListener('submit',async e=>{e.preventDefault();if(FM)FM.hidden=true;SENT.style.display='none';
  if(!pruefen())return;
  if(DRAFT){show('Danke! Das ist ein Entwurf, hier wird nichts versendet. Auf der echten Seite melden wir uns rasch bei Ihnen.');return}
  const b=F.querySelector('button[type=submit]');b.disabled=true;
  try{const r=await fetch(F.action,{method:'POST',body:new FormData(F),headers:{Accept:'application/json'}});const j=await r.json();show(j.message,!j.ok);if(j.ok)F.reset();else if(j.fallback&&FM){FM.href=mailto();FM.hidden=false}}
  catch{show('Senden fehlgeschlagen. Bitte schreiben Sie an cb@bakershill.group oder nutzen Sie den Knopf darunter.',1);if(FM){FM.href=mailto();FM.hidden=false}}
  b.disabled=false});
})();
