/* KI-Berater für marketing.bakershill.group
   Eine Datei, keine Abhängigkeiten. Einbau: am Ende des Body laden (defer), auf Unterseiten ../berater.js.
   Knöpfe auf der Seite: Attribut data-berater (Wert = optionale Startfrage) öffnet den Chat.
   Datenschutz: Bis zur ersten Nachricht des Besuchers geht nichts an ElevenLabs. Kontaktdaten laufen
   nur über das Formular im Chat und damit über kontakt.php auf dem eigenen Server. */
(() => {
'use strict';
if (window.__bkb) return; window.__bkb = 1;

const AGENT = 'agent_5201mb6e9dczf2hv76pfbaec8hvv';
const WS_URL = 'wss://api.elevenlabs.io/v1/convai/conversation?agent_id=' + AGENT;
const ERSCHEINT_NACH = 8000;      // ms, bis Knopf und Einladung auftauchen
const MAX_NACHRICHTEN = 40;       // je Besuch, Schutz vor Missbrauch
const MAIL = 'cb@bakershill.group';
const BASE = new URL('.', document.currentScript.src).href;
const ENTWURF = !!document.querySelector('.draft') || !!window.BKB_ENTWURF; // Vorschau: Formular sendet nichts
const GRUSS = 'Guten Tag! Ich bin der KI-Berater von Bakershill Marketing. Was darf ich für Sie herausfinden?';
const START = ['Was kostet eine Website?', 'Ich habe schon eine Seite', 'Was kann KI für meinen Betrieb?'];
const ZIELE = {probieren:'Beispielseite mit Ihrem Namen bauen', betreuung:'So laufen Änderungen ab', check:'60-Sekunden-Check starten', arbeiten:'Arbeiten ansehen', ki:'Was mit KI möglich ist', gutschein:'Gutschein für den KI-Check', preise:'Pakete und Preise ansehen', rechner:'Kosten vergleichen', fragen:'Häufige Fragen'};
const INTERESSEN = ['Noch unsicher, bitte beraten', 'Start', 'Business', 'Komplett', 'Umsteiger-Aktion', 'KI-Optimierungs-Check (Gutschein)'];

/* ---- kleine Helfer ---- */
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const mem = {
  get(k, d) { try { return JSON.parse(sessionStorage.getItem('bkb-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { sessionStorage.setItem('bkb-' + k, JSON.stringify(v)); } catch {} }
};
const ICON = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.6-2.7A7.5 7.5 0 1 1 20 11.5z"/><path d="M9 11.5h.01M12.5 11.5h.01M16 11.5h.01"/></svg>';
const X = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const PFEIL = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';

/* ---- Aussehen ---- */
const css = `
.bkb,.bkb *{box-sizing:border-box}
.bkb{--pet:#0C2B2D;--pet2:#1D5C58;--pet3:#174446;--cu:#B0532B;--sand:#F3EEE4;--line:#E4DED3;--ink:#1D212B;--mute:#5B6066;--tint:#E6F0EE;font:16px/1.5 "Instrument Sans",system-ui,sans-serif;color:var(--ink);text-align:left}
.bkb button,.bkb input,.bkb textarea,.bkb select{font:inherit;color:inherit;margin:0}
.bkb button{cursor:pointer}
.bkb [hidden]{display:none!important}
.bkb :focus-visible{outline:3px solid var(--cu);outline-offset:2px}
.bkb-knopf{position:fixed;right:22px;bottom:22px;z-index:900;display:flex;align-items:center;gap:10px;height:56px;padding:0 22px 0 18px;border:0;border-radius:999px;background:var(--pet);color:#fff!important;font-weight:600!important;box-shadow:0 8px 26px rgba(12,43,45,.28);animation:bkb-auf .35s ease both}
.bkb-knopf:hover{background:var(--pet3)}
.bkb-ein{position:fixed;right:22px;bottom:92px;z-index:900;width:min(330px,calc(100vw - 32px));background:#fff;border:1px solid var(--line);border-radius:20px;padding:18px;box-shadow:0 14px 44px rgba(12,43,45,.2);animation:bkb-auf .4s ease both}
.bkb-ein p{margin:0 34px 12px 0;font-weight:600;color:var(--pet);line-height:1.35}
.bkb-zu{position:absolute;top:8px;right:8px;width:40px;height:40px;border:0;border-radius:50%;background:transparent;color:var(--mute)!important;display:grid;place-items:center}
.bkb-zu:hover{background:var(--sand)}
.bkb-chips{display:flex;flex-wrap:wrap;gap:8px}
.bkb-chip{min-height:42px;padding:8px 15px;border:1.5px solid var(--pet2);border-radius:21px;background:#fff;color:var(--pet2)!important;font-weight:600!important;font-size:15px!important;line-height:1.25!important;text-align:left}
.bkb-chip:hover{background:var(--tint)}
.bkb-ziel{background:var(--tint);border-color:transparent;text-decoration:none;display:inline-flex;align-items:center;gap:8px}
.bkb-ziel:hover{background:#d8e8e5}
.bkb-fenster{position:fixed;right:22px;bottom:22px;z-index:910;width:400px;height:min(660px,calc(100dvh - 44px));display:flex;flex-direction:column;background:#FCFBF8;border:1px solid var(--line);border-radius:22px;overflow:hidden;box-shadow:0 20px 64px rgba(12,43,45,.3);animation:bkb-auf .28s ease both}
.bkb-kopf{flex:none;display:flex;align-items:center;gap:12px;padding:14px 10px 14px 18px;background:var(--pet);color:#fff}
.bkb-kopf b{display:block;font-weight:600;line-height:1.25}
.bkb-kopf small{display:block;font-size:13.5px;line-height:1.35;color:#C9DAD7}
.bkb-kopf .bkb-zu{position:static;margin-left:auto;width:44px;height:44px;color:#fff!important}
.bkb-kopf .bkb-zu:hover{background:var(--pet3)}
.bkb-verlauf{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:18px 16px;display:flex;flex-direction:column;gap:12px}
.bkb-m{max-width:86%;padding:11px 15px;border-radius:18px;white-space:pre-wrap;overflow-wrap:anywhere}
.bkb-m.ki{align-self:flex-start;background:var(--sand);border-bottom-left-radius:5px}
.bkb-m.du{align-self:flex-end;background:var(--pet2);color:#fff;border-bottom-right-radius:5px}
.bkb-m a{color:var(--pet2);font-weight:600}
.bkb-warte{display:flex;gap:5px;align-items:center;height:46px}
.bkb-warte i{width:7px;height:7px;border-radius:50%;background:var(--pet2);animation:bkb-punkt 1.2s infinite}
.bkb-warte i:nth-child(2){animation-delay:.15s}.bkb-warte i:nth-child(3){animation-delay:.3s}
.bkb-fuss{flex:none;padding:10px 12px 12px;border-top:1px solid var(--line);background:#fff}
.bkb-zeile{display:flex;gap:8px;align-items:flex-end}
.bkb-zeile textarea{flex:1;resize:none;height:46px;max-height:120px;padding:10px 14px;border:1.5px solid var(--line);border-radius:18px;background:#fff;font-size:16px;line-height:1.45}
.bkb-zeile textarea:focus{outline:0;border-color:var(--pet2)}
.bkb-los{flex:none;width:46px;height:46px;border:0;border-radius:50%;background:var(--pet);color:#fff!important;display:grid;place-items:center}
.bkb-los:hover{background:var(--pet3)}.bkb-los:disabled{opacity:.4;cursor:default}
.bkb-info{margin:9px 4px 0;font-size:13px;line-height:1.4;color:var(--mute)}
.bkb-info a{color:inherit}
.bkb-direkt{border:0;background:none;padding:0;color:var(--pet2)!important;font-weight:600!important;text-decoration:underline}
.bkb-form{align-self:stretch;background:#fff;border:1px solid var(--line);border-radius:18px;padding:16px;display:grid;gap:11px}
.bkb-form h4{margin:0;font:600 17px/1.3 "Instrument Sans",system-ui,sans-serif;color:var(--pet);letter-spacing:0}
.bkb-form label{display:grid;gap:4px;font-size:14.5px;font-weight:600}
.bkb-form label small{font-weight:400;font-size:13.5px;color:var(--mute)}
.bkb-form input:not([type=checkbox]),.bkb-form textarea,.bkb-form select{width:100%;min-height:46px;padding:9px 12px;border:1.5px solid var(--line);border-radius:12px;background:#fff;font-size:16px;font-weight:400}
.bkb-form textarea{min-height:92px;resize:vertical;line-height:1.45}
.bkb-form .falsch{border-color:#A3281E!important}
.bkb-fehler{font-size:13.5px;font-weight:400;color:#A3281E}
.bkb-form .bkb-ok{display:flex;gap:10px;align-items:flex-start;font-weight:400;font-size:14px;line-height:1.4;color:var(--mute)}
.bkb-form .bkb-ok input{flex:none;width:20px;height:20px;margin:0;accent-color:var(--pet2)}
.bkb-form .bkb-fax{position:absolute;left:-9999px}
.bkb-senden{min-height:50px;border:0;border-radius:999px;background:var(--pet);color:#fff!important;font-weight:600!important;text-align:center;text-decoration:none;display:grid;place-items:center;padding:0 18px}
.bkb-senden:hover{background:var(--pet3)}.bkb-senden:disabled{opacity:.5}
@media(max-width:760px){.bkb-knopf{right:14px;bottom:72px;height:52px}.bkb-ein{right:14px;bottom:134px;width:min(300px,calc(100vw - 28px));padding:14px}.bkb-ein .bkb-chip:nth-child(3){display:none}}
@media(max-width:560px){.bkb-fenster{inset:0;width:auto;height:100dvh;border:0;border-radius:0}}
@keyframes bkb-auf{from{opacity:0;transform:translateY(14px)}}
@keyframes bkb-punkt{0%,60%,100%{opacity:.3}30%{opacity:1}}
@media(prefers-reduced-motion:reduce){.bkb *{animation:none!important}}
@media print{.bkb{display:none}}`;

// Shadow DOM: Styles der Seite und des Chats beeinflussen einander nicht
const wirt = el('div'), root = el('div', 'bkb');
wirt.id = 'bkb-berater';
wirt.attachShadow({mode: 'open'}).append(Object.assign(el('style'), {textContent: css}), root);
document.body.append(wirt);

/* ---- Fenster ---- */
let fenster, verlauf, feld, los, knopf, einladung, warteBlase, chips, form;
const log = mem.get('verlauf', []);   // [{r:'ki'|'du', t:'...'}], nur in diesem Browser-Tab
let gesendet = mem.get('gesendet', false);
let anzahl = log.filter(m => m.r === 'du').length;

function verlinke(ziel, text) {
  // Nur bekannte Adressen werden anklickbar, alles andere bleibt Text.
  const re = /cb@bakershill\.group|(?:wagner-graz\.org|green-living-gardens\.org|idc\.immo|aktivit\.network|annen58\.at|aktivit\.org)/g;
  let i = 0, m; ziel.textContent = '';
  while ((m = re.exec(text))) {
    ziel.append(text.slice(i, m.index));
    const a = el('a', '', m[0]);
    if (m[0].includes('@')) a.href = 'mailto:' + m[0]; else { a.href = 'https://' + m[0]; a.target = '_blank'; a.rel = 'noopener'; }
    ziel.append(a); i = m.index + m[0].length;
  }
  ziel.append(text.slice(i));
}
const sauber = t => t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\s[–—]\s/g, ', ').trim();
const unten = () => { verlauf.scrollTop = verlauf.scrollHeight; if (form && !form.dataset.fertig && form === verlauf.lastElementChild) zeigForm(); };
// Formular von oben zeigen, mit der Antwort des Beraters darüber
const zeigForm = () => { const v = form.previousElementSibling || form; verlauf.scrollTop = (v.offsetHeight < 170 ? v : form).offsetTop - verlauf.offsetTop - 12; };
function blase(r, t) { const b = el('div', 'bkb-m ' + r); if (r === 'ki') verlinke(b, sauber(t)); else b.textContent = t; verlauf.append(b); unten(); return b; }
function merke(r, t) { log.push({r, t}); mem.set('verlauf', log.slice(-40)); }
function sagt(t) { blase('ki', t); merke('ki', t); }
function warte(an) {
  if (an && !warteBlase) { warteBlase = el('div', 'bkb-m ki bkb-warte'); warteBlase.setAttribute('aria-label', 'Der Berater schreibt'); warteBlase.append(el('i'), el('i'), el('i')); verlauf.append(warteBlase); unten(); }
  if (!an && warteBlase) { warteBlase.remove(); warteBlase = null; }
}
function chipsWeg() { if (chips) { chips.remove(); chips = null; } feld.placeholder = 'Ihre Frage'; }
function chipsBox() { if (!chips) { chips = el('div', 'bkb-chips'); } verlauf.append(chips); return chips; }
function zeigeAntworten(liste) {
  chips && chips.querySelectorAll('button').forEach(b => b.remove());
  const box = chipsBox();
  liste.slice(0, 4).forEach(t => { t = String(t).trim().slice(0, 60); if (!t) return; const b = el('button', 'bkb-chip', t); b.type = 'button'; b.onclick = () => frage(t); box.append(b); });
  feld.placeholder = 'Oder einfach selbst schreiben';
  unten();
}
function zeigeZiel(id) {
  if (!ZIELE[id]) return false;
  const box = chipsBox(), hier = document.getElementById(id), a = el('a', 'bkb-chip bkb-ziel', ZIELE[id]);
  a.href = hier ? '#' + id : BASE + '#' + id;
  a.onclick = () => { if (hier && innerWidth <= 560) schliesse(); };
  box.prepend(a); unten(); return true;
}

function baue() {
  fenster = el('section', 'bkb-fenster'); fenster.setAttribute('role', 'dialog'); fenster.setAttribute('aria-label', 'KI-Berater von Bakershill Marketing');
  const kopf = el('div', 'bkb-kopf'), ic = el('span'); ic.innerHTML = ICON; ic.style.display = 'flex';
  const tt = el('div'); tt.append(el('b', '', 'KI-Berater'), el('small', '', 'Antwortet sofort. Für alles Weitere meldet sich Christoph Bäckenberger.'));
  const zu = el('button', 'bkb-zu'); zu.type = 'button'; zu.innerHTML = X; zu.setAttribute('aria-label', 'Chat schließen'); zu.onclick = schliesse;
  kopf.append(ic, tt, zu);
  verlauf = el('div', 'bkb-verlauf'); verlauf.setAttribute('role', 'log'); verlauf.setAttribute('aria-live', 'polite');
  const fuss = el('form', 'bkb-fuss'), zeile = el('div', 'bkb-zeile');
  feld = el('textarea'); feld.rows = 1; feld.maxLength = 600; feld.placeholder = 'Ihre Frage'; feld.setAttribute('aria-label', 'Ihre Frage');
  los = el('button', 'bkb-los'); los.type = 'submit'; los.innerHTML = PFEIL; los.setAttribute('aria-label', 'Senden');
  feld.addEventListener('input', () => { feld.style.height = '46px'; feld.style.height = Math.min(feld.scrollHeight + 3, 120) + 'px'; });
  feld.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); fuss.requestSubmit(); } });
  fuss.addEventListener('submit', e => { e.preventDefault(); const t = feld.value.trim(); if (t) frage(t); });
  zeile.append(feld, los);
  const info = el('p', 'bkb-info'), direkt = el('button', 'bkb-direkt', 'Direkt anfragen'), ds = el('a', '', 'Datenschutz');
  direkt.type = 'button'; direkt.onclick = () => zeigeForm({}); ds.href = BASE + 'datenschutz.html'; ds.target = '_blank';
  info.append(direkt, ' · KI-Chat, kann Fehler machen. Verbindlich ist nur unser Angebot. ', ds);
  fuss.append(zeile, info);
  fenster.append(kopf, verlauf, fuss); root.append(fenster);
  fenster.addEventListener('keydown', e => { if (e.key === 'Escape') schliesse(); });
  blase('ki', GRUSS); log.forEach(m => blase(m.r, m.t));
  if (!log.length) zeigeAntworten(START);
}
function oeffne(startfrage) {
  mem.set('gesehen', true); einladungWeg(); zeigeKnopf();
  if (!fenster) baue(); fenster.hidden = false; knopf.hidden = true; unten();
  if (startfrage) frage(startfrage); else if (matchMedia('(hover:hover)').matches) feld.focus();
}
function schliesse() { fenster.hidden = true; knopf.hidden = false; knopf.focus({preventScroll: true}); }
function zeigeKnopf() {
  if (knopf) return;
  knopf = el('button', 'bkb-knopf'); knopf.type = 'button'; knopf.innerHTML = ICON; knopf.append(el('span', '', 'Fragen? Hier chatten')); knopf.onclick = () => oeffne(); root.append(knopf);
}
function einladungWeg() { if (einladung) { einladung.remove(); einladung = null; } }
function ladeEin() {
  zeigeKnopf(); if (mem.get('gesehen', false) || (fenster && !fenster.hidden)) return;
  // Niemanden beim Ausfüllen eines Formulars stören
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) { setTimeout(ladeEin, 5000); return; }
  einladung = el('div', 'bkb-ein'); const zu = el('button', 'bkb-zu'); zu.type = 'button'; zu.innerHTML = X; zu.setAttribute('aria-label', 'Einladung schließen');
  zu.onclick = () => { mem.set('gesehen', true); einladungWeg(); };
  const box = el('div', 'bkb-chips'); START.forEach(t => { const b = el('button', 'bkb-chip', t); b.type = 'button'; b.onclick = () => oeffne(t); box.append(b); });
  einladung.append(el('p', '', 'Kurz gefragt, gleich beantwortet. Was möchten Sie wissen?'), zu, box); root.append(einladung);
}

/* ---- Verbindung zum Berater ---- */
let ws = null, bereit = false, schlange = [], teil = null, wacht = null, offen = false;
let nachlauf = false, wartet = null; // Nach einem Werkzeug schreibt der Agent oft einen zweiten, überflüssigen Satz: nicht anzeigen, neue Fragen kurz zurückhalten
function nachlaufEnde() { nachlauf = false; if (wartet) { const f = wartet; wartet = null; f(); } }
function sende(o) { if (ws && bereit && ws.readyState === 1) ws.send(JSON.stringify(o)); else schlange.push(o); }
function fertig() { offen = false; clearTimeout(wacht); warte(false); los.disabled = false; }
function stoerung() {
  if (!offen) return; fertig(); teil = null; schlange = [];
  if (ws) { const w = ws; ws = null; bereit = false; try { w.close(); } catch {} }
  sagt('Entschuldigung, die Verbindung klappt gerade nicht. Schicken Sie Ihre Frage einfach hier ab, Christoph Bäckenberger antwortet persönlich.');
  zeigeForm({zusammenfassung: [...log].reverse().find(m => m.r === 'du')?.t || ''});
}
function verbinde() {
  if (ws) return;
  const w = ws = new (window.BKB_SOCKET || WebSocket)(WS_URL); bereit = false;
  w.onopen = () => w.send(JSON.stringify({type: 'conversation_initiation_client_data'}));
  w.onmessage = e => { if (w === ws) { let d; try { d = JSON.parse(e.data); } catch { return; } empfange(d); } };
  w.onclose = () => { if (w !== ws) return; ws = null; bereit = false; stoerung(); };
}
function empfange(d) {
  switch (d.type) {
    case 'conversation_initiation_metadata': {
      bereit = true;
      const alt = log.slice(0, -1).slice(-14); // Neue Verbindung nach Pause oder Seitenwechsel: bisherigen Verlauf mitgeben
      if (alt.length) ws.send(JSON.stringify({type: 'contextual_update', text: 'Bisheriger Verlauf dieses Gesprächs:\n' + alt.map(m => (m.r === 'du' ? 'Besucher: ' : 'Du: ') + m.t).join('\n') + (gesendet ? '\n[Formular gesendet]' : '')}));
      const s = schlange; schlange = []; s.forEach(sende); break;
    }
    case 'ping': ws.send(JSON.stringify({type: 'pong', event_id: d.ping_event?.event_id})); break;
    case 'agent_chat_response_part': {
      if (nachlauf) break;
      const p = d.text_response_part || {};
      if (p.type === 'start') teil = null;
      if (p.type === 'delta' && p.text) { wache(); warte(false); if (!teil) teil = {t: '', b: blase('ki', '')}; teil.t += p.text; verlinke(teil.b, sauber(teil.t)); if (chips) verlauf.append(chips); unten(); }
      break;
    }
    case 'agent_response': {
      const t = (d.agent_response_event?.agent_response || '').trim();
      if (!t || nachlauf) break;
      if (teil) { verlinke(teil.b, sauber(t)); merke('ki', sauber(t)); teil = null; } else { warte(false); sagt(sauber(t)); }
      if (chips) verlauf.append(chips); if (form && !form.dataset.fertig && !form.contains(wirt.shadowRoot.activeElement)) { form.remove(); verlauf.append(form); }
      unten(); fertig(); nachlauf = true; break;
    }
    case 'client_tool_call': {
      const c = d.client_tool_call || {}, p = c.parameters || {}; let r = 'Unbekannt.', err = false; wache();
      if (c.tool_name === 'anfrage_formular') { zeigeForm(p); r = 'Das Formular ist jetzt im Chat sichtbar, aber noch nicht abgeschickt. Hast du dem Besucher in dieser Antwort schon geschrieben, wiederhole dich nicht.'; }
      else if (c.tool_name === 'seite_zeigen') { err = !zeigeZiel(p.abschnitt); r = err ? 'Diesen Abschnitt gibt es nicht.' : 'Der Knopf ist sichtbar. Wiederhole dich nicht.'; }
      else if (c.tool_name === 'antworten_vorschlagen') { zeigeAntworten(Array.isArray(p.antworten) ? p.antworten : []); r = 'Die Antwortknöpfe sind sichtbar. Wiederhole dich nicht und warte auf den Besucher.'; }
      else err = true;
      sende({type: 'client_tool_result', tool_call_id: c.tool_call_id, result: r, is_error: err}); break;
    }
    case 'agent_response_complete': if (offen && !wartet) fertig(); nachlaufEnde(); break;
    case 'client_error': stoerung(); break;
  }
}
function wache() { clearTimeout(wacht); wacht = setTimeout(stoerung, window.BKB_SOCKET ? 120000 : 20000); } // Vorschau: mehr Zeit für die Zustimmung
function frage(t) {
  if (offen) return; t = t.slice(0, 600);
  chipsWeg(); blase('du', t); merke('du', t); feld.value = ''; feld.style.height = '46px';
  if (++anzahl > MAX_NACHRICHTEN) { sagt('Das klären wir am besten persönlich. Tragen Sie sich hier ein, dann meldet sich Christoph Bäckenberger bei Ihnen.'); zeigeForm({}); return; }
  offen = true; los.disabled = true; warte(true); wache();
  const los2 = () => sende({type: 'user_message', text: t});
  if (nachlauf && ws) { wartet = los2; setTimeout(() => { if (wartet === los2) nachlaufEnde(); }, 4000); } else { nachlauf = false; los2(); }
  try { verbinde(); } catch { stoerung(); }
}

/* ---- Anfrage im Chat, geht an kontakt.php auf dem eigenen Server ---- */
function zeigeForm(p) {
  if (form && !form.dataset.fertig) { // schon offen: nur ergänzen, Eingaben nicht überschreiben
    if (p.zusammenfassung && !form.dataset.bearbeitet) form.elements.nachricht.value = p.zusammenfassung;
    if (INTERESSEN.includes(p.interesse)) form.elements.interesse.value = p.interesse;
    verlauf.append(form); zeigForm(); return;
  }
  const f = form = el('form', 'bkb-form'); f.noValidate = true; const start = Math.floor(Date.now() / 1000);
  f.append(el('h4', '', 'Kostenlos anfragen.'));
  const zeile = (name, titel, zusatz, tag, attr) => {
    const l = el('label'), s = el('span', '', titel); if (zusatz) s.append(' ', el('small', '', zusatz));
    const i = el(tag || 'input'); i.name = name; Object.assign(i, attr || {}); const fe = el('span', 'bkb-fehler'); fe.id = 'bkb-f-' + name; fe.hidden = true; i.setAttribute('aria-describedby', fe.id);
    l.append(s, i, fe); f.append(l); return i;
  };
  const name = zeile('name', 'Name', '', 'input', {autocomplete: 'name', maxLength: 120});
  const email = zeile('email', 'E-Mail', '', 'input', {type: 'email', autocomplete: 'email', inputMode: 'email', maxLength: 200});
  const tel = zeile('telefon', 'Telefon', 'freiwillig, für einen Rückruf', 'input', {type: 'tel', autocomplete: 'tel', maxLength: 60});
  const int = el('input'); int.type = 'hidden'; int.name = 'interesse'; int.value = INTERESSEN.includes(p.interesse) ? p.interesse : INTERESSEN[0]; f.append(int);
  const msg = zeile('nachricht', 'Ihr Anliegen', 'gern anpassen', 'textarea', {maxLength: 4000}); msg.value = p.zusammenfassung || ''; msg.addEventListener('input', () => { f.dataset.bearbeitet = 1; });
  const fax = el('input', 'bkb-fax'); fax.name = 'fax'; fax.tabIndex = -1; fax.autocomplete = 'off'; fax.setAttribute('aria-hidden', 'true');
  const okl = el('label', 'bkb-ok'), ok = el('input'); ok.type = 'checkbox'; ok.name = 'dsgvo'; ok.value = '1';
  const oks = el('span', '', 'Ich stimme zu, dass meine Angaben zur Bearbeitung meiner Anfrage verarbeitet werden. '), dl = el('a', '', 'Datenschutz'); dl.href = BASE + 'datenschutz.html'; dl.target = '_blank'; oks.append(dl); okl.append(ok, oks);
  const status = el('span', 'bkb-fehler'); status.setAttribute('role', 'alert'); status.hidden = true;
  const b = el('button', 'bkb-senden', 'Anfrage senden'); b.type = 'submit';
  f.append(fax, okl, status, b); verlauf.append(f); zeigForm();

  const pruef = [
    [name, () => name.value.trim() ? '' : 'Bitte geben Sie Ihren Namen an.'],
    [email, () => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim()) ? '' : 'Bitte prüfen Sie die E-Mail-Adresse.'],
    [tel, () => !tel.value.trim() || tel.value.replace(/\D/g, '').length >= 6 ? '' : 'Bitte prüfen Sie die Telefonnummer.']
  ];
  const zeige = ([i, g]) => { const t = g(), fe = i.nextElementSibling; fe.textContent = t; fe.hidden = !t; i.classList.toggle('falsch', !!t); i.setAttribute('aria-invalid', !!t); return !t; };
  pruef.forEach(x => { x[0].addEventListener('blur', () => { if (x[0].value) zeige(x); }); x[0].addEventListener('input', () => { if (x[0].classList.contains('falsch')) zeige(x); }); });
  const meld = t => { status.textContent = t; status.hidden = !t; };
  f.addEventListener('submit', async e => {
    e.preventDefault(); meld(''); const schlecht = pruef.filter(x => !zeige(x)); if (schlecht.length) { schlecht[0][0].focus(); return; }
    if (!ok.checked) { meld('Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.'); return; }
    b.disabled = true; b.textContent = 'Wird gesendet';
    let j;
    if (ENTWURF) j = {ok: true, message: 'Danke! Das ist eine Vorschau, hier wird nichts versendet.'};
    else try {
      const fd = new FormData(f); fd.set('ts', start); fd.set('webseite', ''); fd.set('betrieb', ''); fd.set('seite', 'KI-Berater');
      j = await (await fetch(BASE + 'kontakt.php', {method: 'POST', body: fd, headers: {Accept: 'application/json'}})).json();
    } catch { j = {ok: false, fallback: true}; }
    if (j.ok) {
      f.dataset.fertig = 1; f.replaceChildren(el('h4', '', 'Ihre Anfrage ist unterwegs.'), el('span', '', j.message || 'Danke, wir melden uns rasch.'));
      gesendet = true; mem.set('gesendet', true); if (ws && bereit) sende({type: 'contextual_update', text: '[Formular gesendet]'}); unten(); return;
    }
    b.disabled = false; b.textContent = 'Anfrage senden';
    meld(j.fallback ? 'Senden hat nicht geklappt. Bitte schicken Sie die Anfrage mit Ihrem Mailprogramm.' : j.message || 'Bitte prüfen Sie Ihre Angaben.');
    if (j.fallback && !f.querySelector('a.bkb-senden')) { const a = el('a', 'bkb-senden', 'Mit dem Mailprogramm senden'); a.href = 'mailto:' + MAIL + '?subject=' + encodeURIComponent('Anfrage über den KI-Berater') + '&body=' + encodeURIComponent(`Name: ${name.value}\nE-Mail: ${email.value}\nTelefon: ${tel.value}\nInteresse: ${int.value}\n\n${msg.value}`); f.append(a); unten(); }
  });
}

/* ---- Start ---- */
document.addEventListener('click', e => { const k = e.target.closest('[data-berater]'); if (k) { e.preventDefault(); oeffne(k.dataset.berater.trim()); } });
setTimeout(ladeEin, ERSCHEINT_NACH);
})();
