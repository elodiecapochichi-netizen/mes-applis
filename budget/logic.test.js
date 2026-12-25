import test from 'node:test'; import assert from 'node:assert/strict';
import * as L from './logic.js';
const T = '"Date Opération";"Date Valeur";Libellé;"Libellé Suggéré";Catégorie;"Catégorie Parente";Solde;Commentaire;"Numéro Compte";"Libellé Compte";Solde;Pointage\n';
const r = (d, l, m, s) => `${d};${d};"${l}";x;"Non catégorisé";y;${m};;001;BoursoBank;${s};Non\n`;
const csv = T + r('2026-12-24', 'VIR SEPA EMPLOYEUR', '1 700,00', '383.6') + r('2026-12-24', 'CARTE 22/12/26 ALDI CB*1', '-10,00', '383.6') + r('2026-12-24', 'CARTE 22/12/26 ALDI CB*1', '-10,00', '383.6') + r('2026-12-23', 'CARTE 22/12/26 FNAC.COM 4 CB*1', '-5,50', '-200');
test('nombres', () => { assert.equal(L.nombre('1 000,00'), 1000); assert.equal(L.nombre('-33,94'), -33.94); assert.equal(L.nombre('383.6'), 383.6); assert.equal(L.nombre('1.234,56'), 1234.56); assert.equal(L.nombre('abc'), null); });
test('relevé Bourso', () => { const x = L.lireReleve(csv, []); assert.equal(x.cpt, 'bourso'); assert.equal(x.ops.length, 4); assert.deepEqual(x.solde, { montant: 383.6, date: '2026-12-24' }); assert.equal(x.ops[1].date, '2026-12-22'); assert.equal(x.ops[1].cat, 'courses'); assert.equal(x.ops[3].label, 'Fnac.com'); });
test('réimport sans doublon, vraies opérations identiques gardées', () => {
  const x = L.lireReleve(csv, []), a = L.comparer(x.ops, 'bourso', {}); assert.equal(a.nouvelles.length, 4);
  const k = Object.fromEntries(a.nouvelles.map((o) => [o.id, o])); assert.equal(Object.keys(k).length, 4);
  assert.equal(L.comparer(x.ops, 'bourso', k).deja, 4);
});
test('saisie manuelle rapprochée une seule fois', () => {
  const m = { id: 'm1', src: 'main', cpt: 'bourso', date: '2026-12-22', montant: -10, cat: 'loisirs', label: 'Goûter', ts: 1 };
  const x = L.comparer(L.lireReleve(csv, []).ops, 'bourso', { m1: m }); assert.deepEqual(x.rapprochees, ['m1']);
  assert.equal(x.nouvelles.filter((o) => o.label === 'Goûter' && o.cat === 'loisirs').length, 1);
});
test('règle personnelle prioritaire', () => { assert.equal(L.classer('CARTE 22/12/26 ALDI CB*1', -1, '', [{ mot: 'ALDI', cat: 'maison' }]), 'maison'); });
test('fichier sans en-tête', () => { const x = L.lireReleve('Compte;1234;25/12/2026\n24/12/2026;PRLV;MUTUELLE XYZ SANTE;-119,00\n23/12/2026;VIR;FRANCE TRAVAIL;1 234,56\n', []); assert.deepEqual(x.ops.map((o) => o.montant), [-119, 1234.56]); assert.equal(x.cpt, null); });
const base = { ops: {}, soldes: { bourso: { montant: 500, date: '2026-12-24', ts: 100, origine: 'csv' } }, enveloppes: [], jour: '2026-12-25' };
const p = (o) => ({ id: 'a', type: 'charge', label: 'X', montant: 40, jour: 28, cpt: 'bourso', mot: 'CANAL', ...o });
test('reste à dépenser', () => {
  let b = L.bilan({ ...base, postes: { a: p() } }); assert.equal(b.reste, 460); assert.equal(b.jours, 7); assert.deepEqual(b.manquants, ['hello']);
  b = L.bilan({ ...base, postes: { a: p({ averifier: true }) } }); assert.equal(b.reste, 500);
  b = L.bilan({ ...base, postes: { a: p({ cpt: 'hello' }) } }); assert.equal(b.reste, 500);
  b = L.bilan({ ...base, postes: { a: p({ pointe: { '2026-12': 200 } }) } }); assert.equal(b.reste, 460); // coché après le solde
  b = L.bilan({ ...base, postes: { a: p({ pointe: { '2026-12': 50 } }) } }); assert.equal(b.reste, 500); // déjà dans le solde
  const o = { id: 'c', src: 'csv', cpt: 'bourso', date: '2026-12-04', montant: -36.99, brut: 'PRLV SEPA CANAL+ FRANCE', label: 'Canal', cat: 'abos' };
  b = L.bilan({ ...base, ops: { c: o }, postes: { a: p() } }); assert.equal(b.reste, 500); assert.equal(b.charges[0].reel, 36.99);
});
test('saisies à la main et solde', () => {
  const m = (o) => ({ id: 'm', src: 'main', cpt: 'bourso', date: '2026-12-25', montant: -20, cat: 'restos', ts: 300, ...o });
  assert.equal(L.bilan({ ...base, ops: { m: m() }, postes: {} }).reste, 480);
  assert.equal(L.bilan({ ...base, ops: { m: m({ date: '2026-12-01' }) }, postes: {} }).reste, 500);
  const h = { ...base, soldes: { hello: { montant: 100, date: '2026-12-25', ts: 200, origine: 'main' } } };
  assert.equal(L.bilan({ ...h, ops: { m: m({ cpt: 'hello' }) }, postes: {} }).reste, 80);
  assert.equal(L.bilan({ ...h, ops: { m: m({ cpt: 'hello', ts: 150 }) }, postes: {} }).reste, 100);
});
test('virements internes ignorés', () => { const s = L.resumeMois([{ date: '2026-12-01', cat: 'interne', montant: 100 }, { date: '2026-12-01', cat: 'revenus', montant: 50 }, { date: '2026-12-02', cat: 'courses', montant: -12 }], '2026-12'); assert.equal(s.entrees, 50); assert.equal(s.sorties, 12); });
test('mois', () => { assert.equal(L.finMois('2027-02'), '2027-02-28'); assert.equal(L.plusMois('2026-12', 1), '2027-01'); });
test('reprise : rapprochée sur le mois, sans toucher au solde', () => {
  const m = { id: 'r1', src: 'reprise', cpt: 'bourso', date: '2026-12-01', montant: -10.4, cat: 'loisirs', label: 'Sortie', ts: 9e15 };
  const x = L.comparer(L.lireReleve(csv, []).ops, 'bourso', { r1: m }); assert.deepEqual(x.rapprochees, ['r1']);
  const b = L.bilan({ ops: { r1: m }, postes: {}, soldes: { bourso: { montant: 100, date: '2026-12-01', ts: 1 } }, enveloppes: [], jour: '2026-12-05' }); assert.equal(b.total, 100);
});
test('mensualités restantes : baissent seules, puis la ligne s\'arrête', () => {
  assert.equal(L.moisDeFin(1, '2026-12', false), '2026-12'); assert.equal(L.moisDeFin(3, '2026-12', true), '2027-03'); assert.equal(L.moisDeFin(0, '2026-12', false), '2026-11');
  const p = { id: 'p', type: 'charge', label: 'Crédit', montant: 50, jour: null, cpt: 'bourso', mot: '', fin: '2027-01' };
  assert.equal(L.restantes(p, '2026-12', false), 2); assert.equal(L.restantes(p, '2026-12', true), 1); assert.equal(L.restantes({}, '2026-12'), null);
  const b = (jour) => L.bilan({ ops: {}, postes: { p }, soldes: { bourso: { montant: 100, date: '2026-12-01', ts: 1 } }, enveloppes: [], jour });
  assert.equal(b('2027-01-10').aPayer, 50); assert.equal(b('2027-02-10').aPayer, 0);
});
test('jour repris du relevé quand il manque', () => {
  const o = { a: { id: 'a', date: '2026-11-07', label: 'Canal', brut: 'PRLV CANAL', montant: -30, cpt: 'bourso', src: 'csv' } };
  const b = L.bilan({ ops: o, postes: { p: { id: 'p', type: 'charge', label: 'C', montant: 30, jour: null, cpt: 'bourso', mot: 'CANAL' } }, soldes: {}, enveloppes: [], jour: '2026-12-02' });
  assert.equal(b.charges[0].jour, 7); assert.equal(b.charges[0].vu, false);
});
const HB = '"Compte de ch&egrave;ques";"Compte de ch&amp;egrave;ques";****1234;24/12/2026;;50,00\n'
  + '04/12/2026;PAIEMENT CB;FACTURE CARTE;FACTURE CARTE DU 031226 LIDL            PARIS           CARTE   4000XXXXXXXX0000;-12,00\n'
  + '04/12/2026;PRELEVEMENT;PRLV SEPA;PRLV SEPA FREE TELECOM ECH/041226 ID EMETTEUR/X MDT/1 REF/2 LIB/3;-1 000,50\n'
  + '06/12/2026;REMBOURSEMENT PRELEVEMENT;PRLV SEPA RETOURNE;PRLV SEPA RETOURNE FREE TELECOM MDT/1 DU/061226 MOTIF/AM04;1 000,50\n'
  + '07/12/2026;VIREMENT INSTANTANE EMIS;VIR SEPA INST EMIS;VIR SEPA INST EMIS /MOTIF VIREMENT DE MME X /BEN JEANNE D /REFDO 1 /REFBEN 2;-5,00\n'
  + '08/12/2026;VIREMENT INTERNE;VIRT CPTE A CPTE EMIS;VIRT CPTE A CPTE EMIS SUR LE L.A1;-150,00\n';
test('relevé Hello Bank', () => {
  const x = L.lireReleve(HB, []); assert.equal(x.cpt, 'hello'); assert.deepEqual(x.solde, { montant: 50, date: '2026-12-24' });
  assert.deepEqual(x.ops.map((o) => [o.date, o.label, o.montant, o.cat]), [['2026-12-03', 'Lidl', -12, 'courses'], ['2026-12-04', 'Free Telecom', -1000.5, 'abos'],
    ['2026-12-06', 'Prélèvement rejeté : Free Telecom', 1000.5, 'abos'], ['2026-12-07', 'Jeanne D', -5, 'proches'], ['2026-12-08', 'Virement Livret A', -150, 'interne']]);
  assert.equal(L.lireReleve(HB.replaceAll('Compte de ch&egrave;ques', 'Livret A'), []).autre, 'Livret A');
});
test('prélèvement rejeté : la charge reste à payer, et le compte à découvert est signalé', () => {
  const ops = Object.fromEntries(L.comparer(L.lireReleve(HB, []).ops, 'hello', {}).nouvelles.map((o) => [o.id, o]));
  const p = { id: 'p', type: 'charge', label: 'Internet', montant: 60, jour: 28, cpt: 'hello', mot: 'FREE TELECOM' };
  const b = L.bilan({ ops, postes: { p }, soldes: { hello: { montant: 50, date: '2026-12-24', origine: 'csv', ts: 1 }, bourso: { montant: 500, date: '2026-12-24', ts: 1 } }, enveloppes: [], jour: '2026-12-25' });
  assert.equal(b.aPayer, 60); assert.deepEqual(b.manque, { hello: 10 });
});
test('ligne trimestrielle', () => {
  const p = { tous: 3, ref: '2026-10' }; assert.equal(L.tombe(p, '2027-01'), true); assert.equal(L.tombe(p, '2026-12'), false); assert.equal(L.prochain(p, '2026-11'), '2027-01'); assert.equal(L.tombe({}, '2026-12'), true);
});
test('enveloppes déduites du reste, sans double compte', () => {
  const enveloppes = [{ id: 'e', nom: 'E', budget: 100, cats: ['courses'] }], o = { id: 'o', src: 'csv', date: '2026-12-03', montant: -30, cat: 'courses', label: 'Aldi', cpt: 'bourso' };
  let b = L.bilan({ ...base, enveloppes, ops: { o }, postes: { a: p() } }); assert.equal(b.reserve, 70); assert.equal(b.avantEnv, 460); assert.equal(b.reste, 390);
  b = L.bilan({ ...base, enveloppes, ops: { o: { ...o, montant: -130 } }, postes: {} }); assert.equal(b.reserve, 0); assert.equal(b.reste, 500);
  b = L.bilan({ ...base, enveloppes, ops: {}, postes: { a: p({ mot: 'ALDI' }) } }); assert.equal(b.reserve, 60); assert.equal(b.reste, 400);
});
test('dépense prévue une seule fois', () => {
  const u = p({ une: true, ref: '2027-01', fin: '2027-01', mot: '' }), b = (jour) => L.bilan({ ...base, postes: { u }, jour }).aPayer;
  assert.deepEqual([b('2026-12-25'), b('2027-01-10'), b('2027-03-10')], [0, 40, 0]); assert.equal(L.restantes(u, '2026-12'), null); assert.equal(L.prochain(u, '2027-03'), '2027-01');
});
test('rappel d\'actualisation', () => {
  const l = (vu) => [{ mot: 'FRANCE TRAVAIL', vu }], a = L.actualisation;
  assert.equal(a(l(true), '2026-12-27'), null); assert.equal(a(l(true), '2026-12-28'), '2026-12'); assert.equal(a(l(false), '2027-01-02'), '2026-12'); assert.equal(a(l(true), '2027-01-02'), null);
  assert.equal(a(l(false), '2027-01-16'), null); assert.equal(a(l(false), '2027-01-02', { '2026-12': 1 }), null); assert.equal(a([], '2026-12-28'), null);
});
test('charge de fin de mois encore déduite le mois suivant tant qu\'aucun relevé ne la couvre', () => {
  const b = (o) => L.bilan({ ...base, postes: { a: p({ fin: '2026-12' }) }, jour: '2027-01-02', ...o });
  assert.equal(b().aPayer, 40); assert.equal(b().reste, 460); assert.equal(b({ soldes: { bourso: { montant: 460, date: '2026-12-31', ts: 1 } } }).aPayer, 0);
  assert.equal(b({ postes: { a: p({ fin: '2026-12', pointe: { '2026-12': 200 } }) } }).aPayer, 40); assert.equal(b({ postes: { a: p({ fin: '2026-12', pointe: { '2026-12': 50 } }) } }).retard.length, 0);
});
