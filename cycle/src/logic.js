// flow : null (non noté), 0 (pas de règles), 0.5 (spotting), 1 léger, 2 moyen, 3 abondant.
// Le spotting ne compte pas comme un jour de règles.
// Calculs de « Mon cycle », sans dépendance ni accès au DOM.
// days = { 'AAAA-MM-JJ': { flow, pain, symptoms, moods, libido, note } }
const pad = (n) => String(n).padStart(2, '0');
export const key = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const parse = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return key(d); };
export const diff = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const isDate = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && key(parse(k)) === k;

const DEF_CYCLE = 28, DEF_REGLES = 5;
const MIN_CYCLE = 15, MAX_CYCLE = 60; // en dehors : saignement isolé, ou règles non notées
const bleeds = (e) => !!e && e.flow >= 1;
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

// Regroupe les jours de règles. Un seul jour oublié au milieu ne coupe pas les règles en deux ;
// un saignement qui revient moins de 15 jours après un début ne compte pas comme un nouveau cycle.
export function periods(days, today) {
  const ks = Object.keys(days).filter((k) => k <= today && bleeds(days[k])).sort();
  const out = [];
  let last = null;
  for (const k of ks) {
    const p = out[out.length - 1];
    if (last && diff(last, k) <= 2) { if (p.end === last) p.end = k; }
    else if (!p || diff(p.start, k) >= MIN_CYCLE) out.push({ start: k, end: k });
    last = k;
  }
  return out.map((p) => ({ ...p, length: diff(p.start, p.end) + 1 }));
}

// Règles commencées dont on ne connaît pas la fin : des jours récents ne sont pas renseignés.
export function openGap(days, today) {
  const ps = periods(days, today), p = ps[ps.length - 1];
  if (!p) return null;
  const since = diff(p.end, today);
  if (since < 2 || since > 10) return null;
  const next = days[addDays(p.end, 1)];
  return next && next.flow != null ? null : { start: p.start, end: p.end };
}

export function analyse(days, today, settings = {}) {
  const ps = periods(days, today);
  const cycles = ps.slice(1).map((p, i) => ({ start: ps[i].start, regles: ps[i].length, length: diff(ps[i].start, p.start) }));
  const lens = cycles.map((c) => c.length).filter((n) => n <= MAX_CYCLE).slice(-6);
  const last = ps[ps.length - 1] || null;
  const e = days[today];
  const ongoing = !!last && !(e && e.flow != null && e.flow < 1) && diff(last.end, today) <= 1;
  const done = (ongoing ? ps.slice(0, -1) : ps).map((p) => p.length).slice(-6);
  const cycleLen = lens.length ? Math.round(mean(lens)) : settings.dureeCycle || DEF_CYCLE;
  const periodLen = done.length ? Math.round(mean(done)) : settings.dureeRegles || DEF_REGLES;
  const spread = lens.length >= 3 ? Math.ceil((Math.max(...lens) - Math.min(...lens)) / 2) : null;
  const r = { periods: ps, cycles, last, ongoing, cycleLen, periodLen, spread, learned: lens.length, day: null, next: null, inDays: null, late: 0, lost: false, fertile: null, phase: null };
  if (!last) return r;
  r.day = diff(last.start, today) + 1;
  r.next = addDays(last.start, cycleLen);
  r.inDays = diff(today, r.next);
  r.late = Math.max(0, -r.inDays);
  r.lost = r.day > MAX_CYCLE; // trop longtemps sans règles notées pour estimer quoi que ce soit
  const ovu = addDays(r.next, -14);
  r.fertile = { from: addDays(ovu, -5), to: addDays(ovu, 1), peak: ovu };
  r.phase = r.lost ? null : phaseOf(r, today, settings);
  return r;
}

// Sous contraception hormonale, l'ovulation ne peut pas être estimée : on distingue seulement règles / hors règles.
export const HORMONAL = ['pilule', 'sterilet-hormonal', 'implant', 'patch-anneau', 'injection'];
export const isHormonal = (settings = {}) => HORMONAL.includes(settings.contraception);

// Phase d'un jour : 'regles' | 'folliculaire' | 'ovulation' | 'luteale' | 'hors' | null.
// Cycle terminé : ovulation comptée 14 jours avant les règles suivantes. Cycle en cours : d'après l'estimation.
export function phaseOf(a, k, settings = {}) {
  let i = a.periods.length - 1;
  while (i >= 0 && a.periods[i].start > k) i--;
  if (i < 0) return null;
  const p = a.periods[i], current = i === a.periods.length - 1;
  const next = current ? a.next : a.periods[i + 1].start;
  if (diff(p.start, k) >= MAX_CYCLE || (!current && diff(p.start, next) > MAX_CYCLE)) return null;
  const end = current && a.ongoing ? addDays(p.start, Math.max(p.length, a.periodLen) - 1) : p.end;
  if (k <= end) return 'regles';
  if (isHormonal(settings)) return 'hors';
  const o = diff(addDays(next, -14), k);
  return o < -1 ? 'folliculaire' : o <= 1 ? 'ovulation' : 'luteale';
}

// Humeurs par phase : part des jours où chaque humeur est notée, parmi les jours de la phase avec une humeur.
export function moodsByPhase(days, a, today, settings) {
  const out = {};
  for (const k in days) {
    const moods = days[k].moods || [];
    if (k > today || !moods.length) continue;
    const ph = phaseOf(a, k, settings);
    if (!ph) continue;
    const g = (out[ph] ||= { days: 0, moods: {} });
    g.days++;
    for (const m of moods) g.moods[m] = (g.moods[m] || 0) + 1;
  }
  return out;
}

// Libido moyenne (0 à 3) par phase, sur les jours où elle est notée.
export function libidoByPhase(days, a, today, settings) {
  const out = {};
  for (const k in days) {
    if (k > today || days[k].libido == null) continue;
    const ph = phaseOf(a, k, settings);
    if (ph) (out[ph] ||= []).push(days[k].libido);
  }
  for (const ph in out) out[ph] = { days: out[ph].length, mean: mean(out[ph]) };
  return out;
}

// Jours estimés à venir : { date: 'regles' | 'fertile' | 'ovulation' }, sur trois cycles.
export function forecast(a, today, days = {}, settings = {}) {
  const out = {};
  if (!a.last || a.lost) return out;
  const put = (from, to, v) => { for (let k = from; k <= to; k = addDays(k, 1)) if (k >= today && !(days[k] && days[k].flow != null)) out[k] = v; };
  if (a.ongoing) put(today, addDays(a.last.start, a.periodLen - 1), 'regles');
  let start = a.next < today ? today : a.next;
  const fertile = (s) => {
    if (isHormonal(settings)) return;
    put(addDays(s, -19), addDays(s, -13), 'fertile');
    put(addDays(s, -14), addDays(s, -14), 'ovulation');
  };
  fertile(a.next);
  for (let i = 0; i < 3; i++) {
    put(start, addDays(start, a.periodLen - 1), 'regles');
    start = addDays(start, a.cycleLen);
    if (i < 2) fertile(start);
  }
  return out;
}

// Résumé lu par « Ma journée » (users/{uid}/resume/cycle) : dates, durées et
// « hormonal » (ovulation et phases non estimables). Ni symptômes, ni humeurs, ni notes.
export function resume(days, today, settings) {
  const a = analyse(days, today, settings);
  return {
    app: 'cycle', schema: 1,
    dernierDebut: a.last ? a.last.start : null,
    dernierJourRegles: a.last ? a.last.end : null,
    dureeCycle: a.last ? a.cycleLen : null,
    dureeRegles: a.last ? a.periodLen : null,
    reglesEnCours: a.ongoing,
    prochainDebut: a.lost ? null : a.next,
    hormonal: isHormonal(settings),
  };
}
