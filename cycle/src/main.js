import { addDays, analyse, diff, forecast, isDate, isHormonal, key, libidoByPhase, moodsByPhase, openGap, parse, phaseOf, resume } from './logic.js';
import { demo, saveDays, saveResume, saveSettings, signIn, signOutNow, startStore } from './store.js';

const FLOW = [[0, 'Pas de règles'], [0.5, 'Spotting'], [1, 'Léger'], [2, 'Moyen'], [3, 'Abondant']];
const PAIN = ['Aucune', 'Légère', 'Moyenne', 'Forte'];
const LIBIDO = ['Nulle', 'Faible', 'Moyenne', 'Élevée'];
const SYMPTOMS = ['Crampes', 'Fatigue', 'Mal de tête', 'Mal de dos', 'Douleurs au coccyx', 'Ballonnements', 'Seins sensibles', 'Boutons', 'Fringales', 'Nausées', 'Mauvais sommeil'];
const MOODS = ['RAS', 'En forme', 'Motivée', 'Calme', 'Joie', 'Sensible', 'Irritable', 'Colère', 'Anxiété', 'Tristesse', 'Démotivation'];
const PHASES = { regles: 'Règles', folliculaire: 'Phase folliculaire', ovulation: 'Ovulation', luteale: 'Phase lutéale', hors: 'Hors règles' };
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const VIEWS = ['jour', 'calendrier', 'bilan'];

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => key(new Date());
const nb = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
const dm = (k) => { const d = parse(k); return (d.getDate() === 1 ? '1er' : d.getDate()) + ' ' + MOIS[d.getMonth()]; };
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

let days = {}, settings = {}, user = null, loaded = false, synced = false, settingsSynced = false;
let shownToday = today(), sel = shownToday, month = sel.slice(0, 7);
let lastResume = '', noteTimer = null, toastTimer = null;

/* ---------- enregistrement ---------- */

const isEmpty = (e) => e.flow == null && e.pain == null && e.libido == null && !e.pill && !(e.moods || []).length && !(e.symptoms || []).length && !(e.note || '').trim();

function toast(text, undo) {
  $('toastText').textContent = text;
  $('undo').hidden = !undo;
  $('undo').onclick = () => { $('toast').classList.remove('show'); undo(); };
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), undo ? 8000 : 2500);
}
const failed = () => toast("L'enregistrement a échoué. Réessaie dans un instant.");

function write(map) {
  if (!user) return;
  const next = { ...days };
  for (const k in map) { if (map[k]) next[k] = map[k]; else delete next[k]; }
  days = next;
  render();
  saveDays(map).catch(failed);
  pushResume();
}
function merged(k, patch) {
  const e = { date: k, flow: null, pain: null, symptoms: [], moods: [], libido: null, pill: false, note: '', ...days[k], ...patch, ts: Date.now() };
  return isEmpty(e) ? null : e;
}
function patchDay(k, patch) {
  write({ [k]: merged(k, patch) });
  toast(navigator.onLine === false ? 'Enregistré sur cet appareil, envoyé au retour du réseau' : 'Enregistré');
}
// Écrit plusieurs jours d'un coup, avec possibilité d'annuler.
function patchMany(map, text) {
  const before = {};
  for (const k in map) before[k] = days[k] || null;
  write(map);
  toast(text, () => write(before));
}
// Résumé lu par « Ma journée ». Jamais écrit à partir d'un cache peut-être incomplet, sauf après une saisie.
function pushResume() {
  const r = resume(days, today(), settings), s = JSON.stringify([user && user.uid, r]);
  if (s === lastResume) return;
  lastResume = s;
  saveResume({ ...r, majLe: Date.now() }).catch(() => { lastResume = ''; });
}
function flushNote() {
  if (!noteTimer) return;
  clearTimeout(noteTimer); noteTimer = null;
  const v = $('note').value;
  if (v !== ((days[sel] || {}).note || '')) patchDay(sel, { note: v });
}

/* ---------- affichage ---------- */

function headline(a, t) {
  if (!loaded) return ['Mon cycle', 'Chargement…', ''];
  if (!a.last) return ['Bienvenue', 'Note tes dernières règles pour démarrer', ''];
  const J = 'Jour ' + a.day;
  if (a.lost) return ['À jour ?', 'Pas de règles notées depuis ' + nb(a.day - 1, 'jour'), ''];
  if (a.ongoing) {
    const left = diff(t, addDays(a.last.start, a.periodLen - 1));
    return [J, 'Règles en cours', left > 0 ? 'fin estimée le ' + dm(addDays(t, left)) : ''];
  }
  if (a.late) return [J, 'Règles attendues depuis ' + nb(a.late, 'jour'), 'estimées le ' + dm(a.next)];
  const when = a.inDays === 0 ? "Règles estimées aujourd'hui" : a.inDays === 1 ? 'Règles estimées demain' : 'Règles dans ' + a.inDays + ' jours';
  return [J, when, a.spread ? 'entre le ' + dm(addDays(a.next, -a.spread)) + ' et le ' + dm(addDays(a.next, a.spread)) : 'vers le ' + dm(a.next)];
}

function renderRing(a, t) {
  const has = a.last && !a.lost;
  const n = has ? Math.max(a.cycleLen, a.day) : 28, R = 128, size = Math.min(10.5, (Math.PI * R) / n - 1.6);
  let s = '';
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * 2 * Math.PI - Math.PI / 2, x = (150 + R * Math.cos(ang)).toFixed(1), y = (150 + R * Math.sin(ang)).toFixed(1);
    let c = 'bead', ph = '';
    if (has) {
      const k = addDays(a.last.start, i), e = days[k], future = k > t;
      ph = e && e.flow >= 1 ? 'regles' : phaseOf(a, k, settings);
      c += ' ' + ph;
      if (future) c += ' next';
      if (k === t) s += '<circle class="now" cx="' + x + '" cy="' + y + '" r="' + (size + 5).toFixed(1) + '"/>';
    }
    const full = !c.endsWith(' next');
    s += '<circle class="' + c + '"' + (full && ph ? ' fill="url(#g-' + ph + ')" filter="url(#sh)"' : '') + ' cx="' + x + '" cy="' + y + '" r="' + size.toFixed(1) + '"/>';
  }
  $('ring').innerHTML = s;
}

function renderHero(a, t) {
  const [big, line, small] = headline(a, t);
  $('big').textContent = big; $('line').textContent = line; $('small').textContent = small;
  renderRing(a, t);
  for (const x of document.querySelectorAll('.natural')) x.hidden = isHormonal(settings);
  $('phase').hidden = !(loaded && a.phase);
  $('phase').textContent = a.phase ? PHASES[a.phase] + (a.phase === 'regles' || a.phase === 'hors' ? '' : ' (estimée)') : '';
  $('phase').className = 'phase ' + a.phase;
  $('legend').hidden = !a.last || a.lost;
  $('first').hidden = !(loaded && !a.last);
  $('basis').textContent = !a.last || a.lost ? '' : a.learned
    ? 'Estimation d\'après ' + (a.learned > 1 ? 'tes ' + a.learned + ' derniers cycles' : 'ton dernier cycle') + ' (' + a.cycleLen + ' jours en moyenne).'
    : 'Estimation sur ' + a.cycleLen + ' jours. Elle s\'ajustera dès que deux débuts de règles seront notés.';
}

function renderGap(t) {
  const g = loaded ? openGap(days, t) : null;
  $('gap').hidden = !g;
  if (!g) return;
  let h = '<button data-end="' + t + '" class="main">Toujours en cours</button>';
  for (let k = addDays(t, -1); k >= g.end; k = addDays(k, -1)) h += '<button data-end="' + k + '">' + (k === addDays(t, -1) ? 'Hier' : cap(JOURS[parse(k).getDay()]) + ' ' + parse(k).getDate()) + '</button>';
  $('gapBtns').innerHTML = h;
}

function press(box, test) { for (const b of $(box).children) b.setAttribute('aria-pressed', String(test(b.dataset.v))); }

function renderDay(t) {
  const e = days[sel] || {}, d = parse(sel);
  $('dayTitle').textContent = sel === t ? "Aujourd'hui" : sel === addDays(t, -1) ? 'Hier' : cap(JOURS[d.getDay()]) + ' ' + dm(sel);
  $('date').value = sel; $('date').max = t; $('next').disabled = sel >= t;
  press('flow', (v) => e.flow === +v);
  press('pain', (v) => e.pain === +v);
  $('pillBox').hidden = settings.contraception !== 'pilule';
  $('pill').checked = !!e.pill;
  press('libido', (v) => e.libido === +v);
  press('symptoms', (v) => (e.symptoms || []).includes(v));
  press('mood', (v) => (e.moods || []).includes(v));
  if (document.activeElement !== $('note') || !noteTimer) $('note').value = e.note || '';
}

function renderCal(a, t) {
  const [y, m] = month.split('-').map(Number), f = forecast(a, t, days, settings);
  const n = new Date(y, m, 0).getDate(), off = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  $('mTitle').textContent = cap(MOIS[m - 1]) + ' ' + y;
  let h = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => '<span class="h">' + x + '</span>').join('') + '<span></span>'.repeat(off);
  for (let i = 1; i <= n; i++) {
    const k = month + '-' + String(i).padStart(2, '0'), e = days[k];
    const p = f[k];
    const c = e && e.flow >= 1 ? 'b' + e.flow : p === 'regles' ? 'pr' : p === 'ovulation' ? 'pf po' : p === 'fertile' ? 'pf' : e && e.flow === 0.5 ? 'sp' : '';
    const mark = e && (e.pain || e.libido != null || (e.moods || []).length || (e.symptoms || []).length || e.note);
    const label = i + ' ' + MOIS[m - 1] + (e && e.flow >= 1 ? ', règles' : p === 'regles' ? ', règles estimées' : p === 'ovulation' ? ', ovulation estimée' : p === 'fertile' ? ', période fertile estimée' : e && e.flow === 0.5 ? ', spotting' : '') + (mark ? ', ressenti ou note' : '');
    h += '<button data-k="' + k + '" class="' + c + (k === t ? ' t' : '') + (mark ? ' m' : '') + '"' + (k > t ? ' disabled' : '') + ' aria-label="' + label + '">' + i + '</button>';
  }
  $('cal').innerHTML = h;
  $('mNext').disabled = month >= addDays(t, 92).slice(0, 7);
}

function renderStats(a, t) {
  $('kCycle').textContent = a.learned ? a.cycleLen : '–';
  $('kRegles').textContent = a.last ? a.periodLen : '–';
  $('kNb').textContent = a.cycles.length;
  const list = a.cycles.slice(-12).reverse(), mx = Math.max(a.cycleLen, ...list.map((c) => Math.min(c.length, 60)));
  $('cycles').innerHTML = list.length
    ? list.map((c) => { const L = Math.min(c.length, 60); return '<div class="row"><span>' + dm(c.start) + '</span><div class="t" style="width:' + (L / mx) * 100 + '%"><i style="width:' + (c.regles / L) * 100 + '%"></i></div><b>' + c.length + ' j</b></div>'; }).join('')
    : '<p class="note">Les durées apparaîtront dès que deux débuts de règles seront notés.</p>';
  const by = moodsByPhase(days, a, t, settings), lib = libidoByPhase(days, a, t, settings);
  $('moods').innerHTML = Object.keys(PHASES).filter((p) => (p === 'hors') === isHormonal(settings) || p === 'regles').map((p) => {
    const g = by[p], top = g ? Object.entries(g.moods).sort((x, y) => y[1] - x[1]).slice(0, 4) : [];
    return '<article class="' + p + '"><h4>' + PHASES[p] + (g ? '<small>' + nb(g.days, 'jour') + (g.days > 1 ? ' notés' : ' noté') + '</small>' : '') + '</h4>'
      + (top.length ? top.map(([m, n]) => '<div class="row s"><span>' + esc(m) + '</span><div class="t"><i style="width:' + (n / g.days) * 100 + '%"></i></div><b>' + Math.round((n / g.days) * 100) + ' %</b></div>').join('') : '<p class="note">Pas encore d\'humeur notée dans cette phase.</p>')
      + (lib[p] ? '<p class="lib">Libido en moyenne : <b>' + LIBIDO[Math.round(lib[p].mean)].toLowerCase() + '</b> <small>' + nb(lib[p].days, 'jour') + '</small></p>' : '') + '</article>';
  }).join('');
  const from = addDays(t, -182), count = {};
  for (const k in days) if (k > from && k <= t) for (const s of days[k].symptoms || []) count[s] = (count[s] || 0) + 1;
  const top = Object.entries(count).sort((x, y) => y[1] - x[1]).slice(0, 5);
  $('sym').innerHTML = top.length
    ? top.map(([s, n]) => '<div class="row s"><span>' + esc(s) + '</span><div class="t"><i style="width:' + (n / top[0][1]) * 100 + '%"></i></div><b>' + nb(n, 'jour') + '</b></div>').join('')
    : '<p class="note">Aucun symptôme noté sur les six derniers mois.</p>';
}

function renderSettings(a) {
  for (const [id, v] of [['defCycle', settings.dureeCycle || 28], ['defRegles', settings.dureeRegles || 5]]) if (document.activeElement !== $(id)) $(id).value = v;
  $('contraception').value = settings.contraception || '';
  $('defNote').textContent = a.learned ? 'Tes cycles notés sont utilisés à la place de cette durée.' : 'Utilisées tant que tes propres cycles ne sont pas connus.';
}

function render() {
  const t = today();
  if (t !== shownToday) { if (sel === shownToday) { sel = t; month = t.slice(0, 7); } shownToday = t; }
  const a = analyse(days, t, settings);
  renderHero(a, t); renderGap(t); renderDay(t); renderCal(a, t); renderStats(a, t); renderSettings(a);
}

function show() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'jour';
  for (const x of VIEWS) { $('v-' + x).hidden = x !== v; $('n-' + x).toggleAttribute('aria-current', x === v); }
  scrollTo(0, 0);
}

function go(k) {
  if (!isDate(k) || k > today()) return;
  flushNote();
  sel = k; month = k.slice(0, 7);
  render();
}

/* ---------- actions ---------- */

const chips = (id, list) => { $(id).innerHTML = list.map(([v, x]) => '<button type="button" data-v="' + esc(v) + '">' + (id === 'flow' ? '<span class="drops" aria-hidden="true">' + (v >= 1 ? '<i></i>'.repeat(v) : '<i class="' + (v ? 'dot' : 'no') + '"></i>') + '</span>' : '') + esc(x) + '</button>').join(''); };
chips('flow', FLOW); chips('pain', PAIN.map((x, i) => [i, x])); chips('libido', LIBIDO.map((x, i) => [i, x])); chips('symptoms', SYMPTOMS.map((x) => [x, x])); chips('mood', MOODS.map((x) => [x, x]));

const onChip = (id, fn) => { $(id).onclick = (ev) => { const b = ev.target.closest('button'); if (b) { flushNote(); fn(b.dataset.v, days[sel] || {}); } }; };
onChip('flow', (v, e) => {
  const flow = e.flow === +v ? null : +v;
  // Des jours oubliés entre deux jours de règles : on les complète, avec possibilité d'annuler.
  if (flow >= 1) {
    let p = addDays(sel, -1), n = 0;
    while (n < 6 && !(days[p] && days[p].flow != null)) { p = addDays(p, -1); n++; }
    if (n && days[p] && days[p].flow >= 1) {
      const map = { [sel]: merged(sel, { flow }) };
      for (let k = addDays(p, 1); k < sel; k = addDays(k, 1)) map[k] = merged(k, { flow: 2 });
      patchMany(map, n > 1 ? 'Enregistré. Les ' + n + ' jours oubliés sont complétés.' : 'Enregistré. Le jour oublié est complété.');
      return;
    }
  }
  patchDay(sel, { flow });
});
onChip('pain', (v, e) => patchDay(sel, { pain: e.pain === +v ? null : +v }));
onChip('mood', (v, e) => { // « RAS » exclut les autres humeurs
  const m = e.moods || [];
  patchDay(sel, { moods: m.includes(v) ? m.filter((x) => x !== v) : v === 'RAS' ? [v] : [...m.filter((x) => x !== 'RAS'), v] });
});
onChip('libido', (v, e) => patchDay(sel, { libido: e.libido === +v ? null : +v }));
$('pill').onchange = () => patchDay(sel, { pill: $('pill').checked });
onChip('symptoms', (v, e) => { const s = e.symptoms || []; patchDay(sel, { symptoms: s.includes(v) ? s.filter((x) => x !== v) : [...s, v] }); });
$('note').oninput = () => { clearTimeout(noteTimer); noteTimer = setTimeout(flushNote, 800); };
$('note').onblur = flushNote;

$('gapBtns').onclick = (ev) => {
  const b = ev.target.closest('button'), t = today(), g = openGap(days, t);
  if (!b || !g) return;
  const end = b.dataset.end, map = {};
  for (let k = addDays(g.end, 1); k <= end; k = addDays(k, 1)) map[k] = merged(k, { flow: 2 });
  if (end < t) map[addDays(end, 1)] = merged(addDays(end, 1), { flow: 0 });
  patchMany(map, end < t ? 'Fin des règles notée au ' + dm(end) + '.' : 'Règles notées jusqu\'à aujourd\'hui.');
};

$('prev').onclick = () => go(addDays(sel, -1));
$('next').onclick = () => go(addDays(sel, 1));
$('date').onchange = () => go($('date').value);
$('cal').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; go(b.dataset.k); location.hash = 'jour'; requestAnimationFrame(() => requestAnimationFrame(() => $('day').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }))); };
const shift = (n) => { const [y, m] = month.split('-').map(Number); month = key(new Date(y, m - 1 + n, 1)).slice(0, 7); render(); };
$('mPrev').onclick = () => shift(-1);
$('mNext').onclick = () => shift(1);

for (const b of document.querySelectorAll('.addPast')) b.onclick = () => { $('pFrom').max = $('pTo').max = today(); $('pMsg').textContent = ''; $('past').showModal(); };
$('pFrom').onchange = () => { // propose la fin d'après la durée habituelle
  if (!isDate($('pFrom').value) || $('pTo').value) return;
  const t = today(), end = addDays($('pFrom').value, analyse(days, t, settings).periodLen - 1);
  $('pTo').value = end > t ? t : end;
};
$('pClose').onclick = () => $('past').close();
$('pForm').onsubmit = (ev) => {
  ev.preventDefault();
  const a = $('pFrom').value, b = $('pTo').value, t = today();
  const err = !isDate(a) || !isDate(b) ? 'Indique le premier et le dernier jour.' : b > t ? 'Le dernier jour ne peut pas être dans le futur.' : a > b ? 'Le dernier jour est avant le premier.' : diff(a, b) > 14 ? 'Cela fait plus de 15 jours : vérifie les dates.' : '';
  if (err) { $('pMsg').textContent = err; return; }
  const map = {};
  for (let k = a; k <= b; k = addDays(k, 1)) if (!(days[k] && days[k].flow >= 1)) map[k] = merged(k, { flow: 2 });
  if (b < t && !(days[addDays(b, 1)] && days[addDays(b, 1)].flow != null)) map[addDays(b, 1)] = merged(addDays(b, 1), { flow: 0 });
  write(map);
  $('pMsg').textContent = 'Règles du ' + dm(a) + ' ajoutées. Tu peux ajouter les précédentes.';
  $('pForm').reset();
};

function setSetting(patch) { settings = { ...settings, ...patch }; render(); saveSettings(settings).catch(failed); pushResume(); toast('Enregistré'); }
const bounded = (id, name, min, max) => { $(id).onchange = () => { const v = Math.round(+$(id).value); if (v >= min && v <= max) setSetting({ [name]: v }); else { toast('Choisis une durée entre ' + min + ' et ' + max + ' jours.'); $(id).blur(); render(); } }; };
bounded('defCycle', 'dureeCycle', 15, 60); bounded('defRegles', 'dureeRegles', 1, 14);
$('contraception').onchange = () => setSetting({ contraception: $('contraception').value });

/* ---------- export et import ---------- */

const sorted = () => Object.keys(days).sort().map((k) => ({ ...days[k], date: k }));
const exportJson = () => JSON.stringify({ app: 'mon-cycle', schema: 1, exportedAt: new Date().toISOString(), settings, days: sorted().map(({ ts, ...d }) => d) }, null, 2);
function exportCsv() {
  // Une note qui commence par = + - @ serait lue comme une formule par le tableur.
  const q = (v) => { v = v == null ? '' : String(v); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return /[";\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const rows = [['date', 'regles', 'douleur', 'symptomes', 'humeurs', 'libido', 'pilule_prise', 'note'], ...sorted().map((d) => [d.date, (FLOW.find((f) => f[0] === d.flow) || [])[1], PAIN[d.pain], (d.symptoms || []).join(', '), (d.moods || []).join(', '), LIBIDO[d.libido], d.pill ? 'oui' : '', d.note])];
  return '\ufeff' + rows.map((r) => r.map(q).join(';')).join('\n');
}
function download(name, data, type) {
  const u = URL.createObjectURL(new Blob([data], { type })), l = document.createElement('a');
  l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}
$('expCsv').onclick = () => download('mon-cycle-' + today() + '.csv', exportCsv(), 'text/csv');
$('expJson').onclick = () => download('mon-cycle-' + today() + '.json', exportJson(), 'application/json');
$('impBtn').onclick = () => $('impFile').click();
$('impFile').onchange = async () => {
  const f = $('impFile').files[0];
  $('impFile').value = '';
  if (!f) return;
  try {
    const j = JSON.parse(await f.text()), lvl = (v) => (Number.isInteger(v) && v >= 0 && v <= 3 ? v : null), map = {};
    const texts = (v) => (Array.isArray(v) ? v : []).map((s) => String(s).slice(0, 40)).slice(0, 20);
    if (j.app !== 'mon-cycle' || !Array.isArray(j.days)) throw new Error('format');
    for (const d of j.days) {
      if (!d || !isDate(d.date) || d.date > today()) continue;
      const e = { date: d.date, flow: d.flow === 0.5 ? 0.5 : lvl(d.flow), pain: lvl(d.pain), libido: lvl(d.libido), symptoms: texts(d.symptoms), moods: texts(d.moods), pill: d.pill === true, note: String(d.note || '').slice(0, 1000), ts: Date.now() };
      if (!isEmpty(e)) map[d.date] = e;
    }
    const n = Object.keys(map).length;
    if (n) patchMany(map, nb(n, 'jour') + (n > 1 ? ' importés.' : ' importé.')); else toast('Aucun jour à importer dans ce fichier.');
  } catch (e) { toast("Ce fichier n'a pas pu être importé."); }
};

/* ---------- démarrage ---------- */

document.body.classList.toggle('demo', demo);
addEventListener('hashchange', () => { flushNote(); show(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) flushNote(); else render(); });
show(); render();

startStore({
  onUser(u) {
    if (!u || !user || user.uid !== u.uid) { days = {}; settings = {}; loaded = synced = settingsSynced = false; lastResume = ''; }
    user = u;
    $('login').hidden = !!u;
    $('app').inert = !u;
    $('who').textContent = u ? u.email || '' : '';
    render();
  },
  onDays(d, fresh) {
    days = d; synced = fresh;
    loaded = loaded || fresh || Object.keys(d).length > 0 || navigator.onLine === false;
    render();
    if (synced && settingsSynced) pushResume();
  },
  onSettings(s, fresh) {
    settings = s || {}; settingsSynced = fresh;
    render();
    if (synced && settingsSynced) pushResume();
  },
  onError(m) { $('loginMsg').textContent = m; if (user) toast(m); },
});
$('loginBtn').onclick = () => signIn().catch(() => { $('loginMsg').textContent = "La connexion n'a pas abouti. Réessaie."; });
$('logout').onclick = () => { flushNote(); signOutNow(); };
if (!demo && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
