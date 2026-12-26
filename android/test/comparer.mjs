// Vérifie que le widget (Java) et l'appli (JavaScript) calculent la même chose, sur 3 000 cas tirés au sort.
// Usage : TZ=Europe/Paris node android/test/comparer.mjs chemin/vers/json.jar
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as L from '../../journee/src/logic.js';

let g = 7; const h = () => (g = (g * 48271) % 2147483647) / 2147483647, n = (a, b) => a + Math.floor(h() * (b - a + 1)), ou = (...x) => x[n(0, x.length - 1)];
const cas = [], attendu = [];
for (let i = 0; i < 3000; i++) {
  const maintenant = Date.UTC(2026, 0, 1) + n(0, 800 * 864e5), auj = L.cle(new Date(maintenant));
  const debut = L.plus(auj, -n(-1, 65)), duree = n(3, 8);
  const cycle = ou(null, { dernierDebut: null }, ...Array(6).fill({ dernierDebut: debut, dernierJourRegles: ou(L.plus(debut, duree - 1), auj), dureeRegles: duree, reglesEnCours: h() < 0.3, prochainDebut: L.plus(debut, n(18, 40)), ...ou({}, { hormonal: true }, { hormonal: false }, { hormonal: false }) }));
  const alcool = {}; for (let k = 0; k < 20; k++) if (h() < 0.8) alcool[L.plus(auj, -k)] = h() < 0.2;
  const agenda = ou(null, Array.from({ length: n(0, 4) }, (_, k) => { const t = maintenant + n(-20, 14) * 36e5 + 1; return { titre: 'R' + k, debut: t, fin: t + n(1, 5) * 36e5, journee: h() < 0.1 }; }).sort((a, b) => b.journee - a.journee || a.debut - b.debut));
  const notion = ou(null, { lignes: Array.from({ length: n(0, 7) }, (_, k) => ({ texte: h() < 0.1 ? '' : 'T' + k, type: ou('tache', 'tache', 'titre', 'texte'), faite: h() < 0.4, rouge: h() < 0.3 })) });
  const budget = ou(null, { reste: null }, { mois: ou(auj.slice(0, 7), auj.slice(0, 7), '2025-12'), reste: n(-500, 900) + 0.5, ...ou({}, { depenseMois: n(0, 2000) }) });
  cas.push({ maintenant, etat: { cycle, alcool, budget, mails: null, jours: { [auj]: { ...(agenda && { agenda }), ...(notion && { notion }) } } } });

  const c = L.resumeCycle(cycle, auj), a = L.resumeAlcool(Object.fromEntries(Object.entries(alcool).map(([k, drank]) => [k, { drank }])), auj), b = L.resumeBudget(budget, auj), r = L.rangerTaches(notion ? notion.lignes : []);
  const suivant = (agenda || []).find((x) => !x.journee && x.debut > maintenant), ev = suivant || (agenda || []).find((x) => x.journee || x.fin > maintenant), ok = b && !b.perime;
  attendu.push({
    jour: auj, titre: ev ? ev.titre : '', total: notion ? r.total : -1, faites: r.faites,
    aFaire: [...r.priorites.filter((x) => !x.faite), ...r.autres.filter((x) => x.type === 'tache' && !x.faite)].map((x) => x.texte),
    cycle: c ? [c.jour, c.avant, c.phase ? L.PHASES[c.phase].replace('Phase f', 'F').replace('Phase l', 'L') : '', c.bande ? '[' + c.bande.map(([, x]) => x).join(', ') + ']' : '', Math.round(c.position * 1e6)] : [0, 0, '', '', 0],
    alcool: a.vide ? [false, 0, Array(7).fill(-1)] : [true, a.serie, a.sept.map((x) => (x.bu === null ? -1 : x.bu ? 1 : 0))],
    budget: ok ? [true, b.reste < 0, Math.round((b.part || 0) * 1e6)] : [false, false, 0],
    heure: !ev ? '' : ev.journee ? 'Journée' : L.cle(new Date(ev.debut)) < auj ? 'En cours' : new Date(ev.debut).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
  });
}
const jar = process.argv[2], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'comparer-')), ici = path.dirname(new URL(import.meta.url).pathname);
fs.writeFileSync(tmp + '/cas.json', JSON.stringify(cas));
execFileSync('javac', ['-encoding', 'UTF-8', '-cp', jar, '-d', tmp, ici + '/Comparer.java', ici + '/../app/src/main/java/app/majournee/Donnees.java']);
execFileSync('java', ['-Dfile.encoding=UTF-8', '-cp', jar + ':' + tmp, 'app.majournee.Comparer', tmp + '/cas.json', tmp + '/sortie.json']);
const sortie = JSON.parse(fs.readFileSync(tmp + '/sortie.json', 'utf8'));
sortie.forEach((s, i) => assert.deepEqual(s, attendu[i], 'cas ' + i + ' ' + JSON.stringify(cas[i])));
console.log('widget et appli identiques sur ' + cas.length + ' cas');
