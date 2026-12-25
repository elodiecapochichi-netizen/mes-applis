import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, analyse, diff, forecast, isDate, libidoByPhase, moodsByPhase, openGap, periods, phaseOf, resume } from '../src/logic.js';

const fill = (...ranges) => {
  const d = {};
  for (const [start, n] of ranges) for (let i = 0; i < n; i++) d[addDays(start, i)] = { flow: 2 };
  return d;
};

test('les dates passent les changements d\'heure et d\'année', () => {
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(diff('2026-10-24', '2026-10-26'), 2);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(isDate('2026-02-30'), false);
});

test('sans donnée, aucune prévision', () => {
  const a = analyse({}, '2026-12-25');
  assert.equal(a.next, null);
  assert.deepEqual(forecast(a, '2026-12-25'), {});
  assert.equal(resume({}, '2026-12-25').dureeCycle, null);
});

test('premières règles : durées par défaut, ou celles des réglages', () => {
  const d = fill(['2026-12-20', 3]);
  assert.equal(analyse(d, '2026-12-22').next, '2027-01-17');
  assert.equal(analyse(d, '2026-12-22', { dureeCycle: 31 }).next, '2027-01-20');
  assert.equal(analyse(d, '2026-12-22').ongoing, true);
});

test('la durée moyenne vient des cycles notés', () => {
  const a = analyse(fill(['2026-10-01', 5], ['2026-10-29', 4], ['2026-11-28', 6]), '2026-12-10');
  assert.deepEqual(a.cycles.map((c) => c.length), [28, 30]);
  assert.equal(a.cycleLen, 29);
  assert.equal(a.periodLen, 5);
  assert.equal(a.next, '2026-12-27');
  assert.equal(a.day, 13);
  assert.equal(a.phase, 'folliculaire');
});

test('un jour oublié ne coupe pas les règles, un saignement isolé ne crée pas de cycle', () => {
  const d = fill(['2026-12-01', 2], ['2026-12-04', 2], ['2026-12-13', 1]);
  assert.deepEqual(periods(d, '2026-12-25'), [{ start: '2026-12-01', end: '2026-12-05', length: 5 }]);
});

test('un isolé suivi d\'un autre jour ne prolonge pas les règles précédentes', () => {
  const p = periods(fill(['2026-12-01', 4], ['2026-12-12', 3]), '2026-12-25');
  assert.equal(p.length, 1);
  assert.equal(p[0].length, 4);
});

test('un trou de plusieurs mois ne fausse pas la moyenne', () => {
  const a = analyse(fill(['2026-05-01', 5], ['2026-05-29', 5], ['2026-12-01', 5]), '2026-12-10');
  assert.equal(a.cycleLen, 28);
});

test('retard, puis plus aucune estimation après 60 jours', () => {
  const d = fill(['2026-11-01', 5]);
  const a = analyse(d, '2026-12-02');
  assert.equal(a.late, 3);
  assert.equal(forecast(a, '2026-12-02')['2026-12-02'], 'regles');
  assert.equal(analyse(d, '2027-01-15').lost, true);
  assert.equal(resume(d, '2027-01-15').prochainDebut, null);
});

test('fin des règles inconnue : on la demande, sauf si elle est notée', () => {
  const d = fill(['2026-12-20', 2]);
  assert.equal(openGap(d, '2026-12-22'), null);
  assert.deepEqual(openGap(d, '2026-12-25'), { start: '2026-12-20', end: '2026-12-21' });
  assert.equal(openGap({ ...d, '2026-12-22': { flow: 0 } }, '2026-12-25'), null);
});

test('« Pas de règles » aujourd\'hui termine les règles en cours', () => {
  const d = { ...fill(['2026-12-20', 5]), '2026-12-25': { flow: 0 } };
  assert.equal(analyse(d, '2026-12-25').ongoing, false);
  assert.equal(analyse(fill(['2026-12-20', 5]), '2026-12-25').ongoing, true);
});

test('phases d\'un cycle terminé et du cycle en cours', () => {
  const a = analyse(fill(['2026-11-01', 5], ['2026-11-29', 5]), '2026-12-20');
  const at = (k, s) => phaseOf(a, k, s);
  assert.deepEqual(['2026-10-31', '2026-11-05', '2026-11-06', '2026-11-13', '2026-11-14', '2026-11-16', '2026-11-17', '2026-11-28', '2026-11-29', '2026-12-20'].map((k) => at(k)),
    [null, 'regles', 'folliculaire', 'folliculaire', 'ovulation', 'ovulation', 'luteale', 'luteale', 'regles', 'luteale']);
  assert.equal(at('2026-11-15', { contraception: 'pilule' }), 'hors');
  assert.equal(Object.values(forecast(a, '2026-12-20', {}, { contraception: 'pilule' })).includes('fertile'), false);
});

test('le spotting ne lance pas de cycle et termine les règles', () => {
  assert.equal(analyse({ '2026-12-10': { flow: 0.5 } }, '2026-12-25').last, null);
  const d = { ...fill(['2026-12-20', 5]), '2026-12-25': { flow: 0.5 } };
  assert.equal(analyse(d, '2026-12-25').ongoing, false);
});

test('humeurs par phase, plusieurs par jour', () => {
  const d = fill(['2026-11-01', 5], ['2026-11-29', 5]);
  d['2026-11-20'] = { flow: null, moods: ['Irritable', 'Sensible'] };
  d['2026-11-21'] = { flow: null, moods: ['Irritable'] };
  d['2026-11-08'] = { flow: null, moods: ['RAS'] };
  const m = moodsByPhase(d, analyse(d, '2026-12-20'), '2026-12-20');
  assert.deepEqual(m.luteale, { days: 2, moods: { Irritable: 2, Sensible: 1 } });
  assert.deepEqual(m.folliculaire, { days: 1, moods: { RAS: 1 } });
});

test('libido moyenne par phase, « nulle » comprise', () => {
  const d = fill(['2026-11-01', 5], ['2026-11-29', 5]);
  d['2026-11-20'] = { flow: null, libido: 0 };
  d['2026-11-21'] = { flow: null, libido: 1 };
  d['2026-11-15'] = { flow: null, libido: 3 };
  assert.deepEqual(libidoByPhase(d, analyse(d, '2026-12-20'), '2026-12-20'), { luteale: { days: 2, mean: 0.5 }, ovulation: { days: 1, mean: 3 } });
});

test('le résumé indique une contraception hormonale', () => {
  const d = fill(['2026-12-16', 5]);
  assert.equal(resume(d, '2026-12-25', { contraception: 'pilule' }).hormonal, true);
  assert.equal(resume(d, '2026-12-25', { contraception: 'sterilet-cuivre' }).hormonal, false);
  assert.equal(resume(d, '2026-12-25', {}).hormonal, false);
});
