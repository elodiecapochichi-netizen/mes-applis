import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as L from '../src/logic.js';
import * as C from '../../cycle/src/logic.js';

test('alcool : la série ignore un aujourd’hui non noté et s’arrête au premier jour bu ou vide', () => {
  const j = { '2026-12-24': { drank: false }, '2026-12-23': { drank: false }, '2026-12-22': { drank: true } };
  assert.equal(L.resumeAlcool(j, '2026-12-25').serie, 2);
  assert.equal(L.resumeAlcool({ ...j, '2026-12-25': { drank: true, drinks: [{}] } }, '2026-12-25').serie, 0);
  assert.equal(L.resumeAlcool({ '2026-12-20': { drank: false } }, '2026-12-25').serie, 0);
  assert.equal(L.resumeAlcool({}, '2026-12-25').vide, true);
});
test('alcool : boissons du jour et total sur 7 jours', () => {
  const r = L.resumeAlcool({ '2026-12-25': { drank: true, drinks: [{ type: 'blanc', qty: 2, unit: 'verre', cl: 25, abv: 12 }, { type: 'cocktail', qty: 1, unit: 'cocktail', cl: 15, abv: 12 }, { type: 'autre', detail: 'cidre', cl: 33, abv: null }] }, '2026-12-19': { drank: false }, '2026-12-18': { drank: true, drinks: [] } }, '2026-12-25');
  assert.deepEqual(r.boissons, ['2 verres de vin blanc', '1 cocktail', '33 cl de cidre']);
  assert.deepEqual([r.semaine.avec, r.semaine.notes, +r.semaine.standard.toFixed(2)], [1, 2, 3.84]);
});
test('cycle : même phase et même décompte que l’appli Mon cycle, chaque jour, avec et sans contraception hormonale', () => {
  let compares = 0;
  for (const duree of [22, 28, 35]) for (const regles of [3, 5, 7]) for (const contraception of ['aucune', 'pilule']) {
    const jours = {}, debut = '2026-01-05', reglages = { contraception };
    for (let c = 0; c < 3; c++) for (let i = 0; i < regles; i++) jours[L.plus(debut, c * duree + i)] = { flow: 2 };
    for (let n = 2 * duree; n < 3 * duree + 5; n++) {
      const auj = L.plus(debut, n), connus = Object.fromEntries(Object.entries(jours).filter(([k]) => k <= auj));
      const a = C.analyse(connus, auj, reglages), r = L.resumeCycle({ ...C.resume(connus, auj, reglages), hormonal: C.isHormonal(reglages) }, auj);
      assert.deepEqual([r.jour, r.phase, r.avant], [a.day, a.phase, a.inDays], `${duree}/${regles}/${contraception}/${auj}`); compares++;
      if (r.bande) assert.equal(r.bande.reduce((x, y) => x + y[1], 0), a.cycleLen);
    }
  }
  assert.ok(compares > 500);
  const r = { dernierDebut: '2026-12-14', dernierJourRegles: '2026-12-18', dureeRegles: 5, prochainDebut: '2027-01-11' };
  assert.equal(L.resumeCycle(r, '2026-12-25').phase, null); // contraception inconnue : pas de phase devinée
  assert.equal(L.resumeCycle(null, '2026-12-25'), null);
  assert.equal(L.resumeCycle({ dernierDebut: null }, '2026-12-25'), null);
  assert.equal(L.ecart('2026-03-28', '2026-03-30'), 2);
});
test('agenda : horaire d’un rendez-vous qui déborde sur deux jours', () => {
  const t = (k, h) => L.lire(k).getTime() + h * 36e5, ev = { debut: t('2026-12-24', 15.5), fin: t('2026-12-25', 11.5) };
  assert.equal(L.horaire(ev, '2026-12-24'), '15:30'); assert.equal(L.horaire(ev, '2026-12-25'), 'Jusqu’à 11:30');
  assert.equal(L.horaire({ journee: true }, '2026-12-25'), 'Journée');
});
test('budget : mois périmé, échéances sur 7 jours, valeurs nulles', () => {
  const r = { mois: '2026-12', reste: 70, aVenir: [{ date: '2027-01-01', montant: 5 }, { date: '2026-12-26', montant: 9 }, { date: '2027-01-09', montant: 1 }], alertes: null };
  const b = L.resumeBudget(r, '2026-12-25');
  assert.equal(b.restants, 7); assert.equal(b.parJour, 10);
  assert.deepEqual(b.aVenir.map((x) => x.montant), [9, 5]);
  assert.equal(L.resumeBudget(r, '2027-01-01').perime, true);
  assert.equal(b.manque, '');
  assert.equal(L.resumeBudget({ ...r, comptesManquants: ['hello'] }, '2026-12-25').manque, 'Hello Bank');
  assert.equal(L.resumeBudget({ reste: null }, '2026-12-25'), null);
});

const TODO = (texte, o = {}) => ({ id: o.id || '0'.repeat(32), type: 'to_do', has_children: !!o.enfants, to_do: { checked: !!o.faite, color: 'default', rich_text: (Array.isArray(texte) ? texte : [[texte]]).map(([t, c]) => ({ plain_text: t, annotations: { color: c || 'default' } })) } });
const PAGE = (id, titre, cree = '2026-12-20T00:00:00Z') => ({ id, url: 'https://app.notion.com/p/' + id, created_time: cree, properties: { title: { type: 'title', title: [{ plain_text: titre }] } } });
function passerelle({ email = 'moi@test.dev', verifie = true, statutNotion = 200, pages = [], blocs = {}, agendas = [], fils = [], panneAgenda = false } = {}) {
  const appels = [], journal = [], requetes = [], rep = (c, o) => ({ getResponseCode: () => c, getContentText: () => JSON.stringify(o) });
  const ctx = vm.createContext({
    Session: { getEffectiveUser: () => ({ getEmail: () => 'moi@test.dev' }) }, Logger: { log: (t) => journal.push(t) }, Utilities: { formatDate: (d) => d.toISOString().slice(0, 10), parseDate: (t) => new Date(t.replace(' ', 'T') + 'Z') },
    CalendarApp: { GuestStatus: { NO: 'non' }, getAllCalendars() { if (panneAgenda) throw new Error('Service indisponible : détail interne'); return agendas; } },
    GmailApp: { search: (q, d, n) => { requetes.push(q); return fils.slice(d, n); } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (n) => 'secret-' + n }) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: (t) => ({ setMimeType: () => JSON.parse(t) }) },
    UrlFetchApp: { fetch(url, o) {
      appels.push({ url, o });
      if (url.includes('identitytoolkit')) return JSON.parse(o.payload).idToken === 'bon' ? rep(200, { users: [{ email, emailVerified: verifie }] }) : rep(400, {});
      if (statutNotion !== 200) return rep(statutNotion, {});
      if (url.endsWith('/search')) return rep(200, { results: pages });
      const m = url.match(/blocks\/([^/?]+)\/children\?page_size=100(&start_cursor=(\w+))?/);
      if (m) { const l = blocs[m[1]] || []; return m[3] || l.length < 3 ? rep(200, { results: m[3] ? l.slice(2) : l }) : rep(200, { results: l.slice(0, 2), has_more: true, next_cursor: 'suite' }); }
      return rep(200, {});
    } },
  });
  vm.runInContext(fs.readFileSync(new URL('../passerelle-notion/Code.gs', import.meta.url), 'utf8'), ctx);
  return { appels, requetes, journal, post: (q) => ctx.doPost({ postData: { contents: JSON.stringify(q) } }), ctx };
}
test('passerelle : refuse sans jeton, mauvais jeton, autre compte, adresse non vérifiée, sans jamais appeler Notion', () => {
  for (const [o, jeton] of [[{}, undefined], [{}, 'faux'], [{ email: 'autre@test.dev' }, 'bon'], [{ verifie: false }, 'bon']]) {
    const p = passerelle(o);
    assert.deepEqual(p.post({ action: 'lire', jeton, dates: ['2026-12-20'] }), { ok: false, erreur: 'non_autorise' });
    assert.ok(!p.appels.some((a) => a.url.includes('notion')));
  }
});
test('passerelle : reconnaît les deux formats de titre d’Élodie et pas les voisins', () => {
  const { ctx } = passerelle();
  assert.ok(ctx.titreCorrespond('To-do — dimanche 20 décembre', '2026-12-20'));
  assert.ok(ctx.titreCorrespond('To do samedi 26 décembre ', '2026-12-26'));
  assert.ok(ctx.titreCorrespond('To-do — vendredi 1er janvier', '2027-01-01'));
  assert.ok(!ctx.titreCorrespond('To-do — lundi 21 décembre', '2026-12-01'));
  assert.ok(!ctx.titreCorrespond('To do 26 décembre 2025', '2026-12-26'));
  assert.ok(!ctx.titreCorrespond('Idées 26 décembre', '2026-12-26'));
});
test('passerelle : toutes les lignes, sous-lignes, pagination, rouge partiel, page d’une autre année écartée', () => {
  const p = passerelle({
    pages: [PAGE('vieille', 'To do 20 décembre', '2025-12-19T00:00:00Z'), PAGE('jour', 'To-do — dimanche 20 décembre')],
    blocs: { jour: [TODO('Simple'), TODO([['Trouver un '], ['cadeau', 'red']]), { ...TODO('Cuisine', { faite: true, enfants: true }), id: 'cuisine' }, { type: 'paragraph', paragraph: { rich_text: [] } }], cuisine: [TODO('Four')] },
  });
  const r = p.post({ action: 'lire', jeton: 'bon', dates: ['2026-12-20', '2026-12-21'] });
  assert.deepEqual(r.jours[0].notion.lignes.map((l) => [l.texte, l.niveau, l.rouge, l.faite]), [['Simple', 0, false, false], ['Trouver un cadeau', 0, true, false], ['Cuisine', 0, false, true], ['Four', 1, false, false]]);
  assert.equal(r.jours[1].notion.trouvee, false);
  assert.ok(!JSON.stringify(r).includes('secret'));
});
test('passerelle : coche seulement une case, signale une clé expirée', () => {
  const p = passerelle();
  assert.equal(p.post({ action: 'cocher', jeton: 'bon', id: '../pages/x', faite: true }).erreur, 'ligne_invalide');
  assert.equal(p.post({ action: 'cocher', jeton: 'bon', id: 'a'.repeat(32), faite: true }).ok, true);
  assert.deepEqual(JSON.parse(p.appels.at(-1).o.payload), { to_do: { checked: true } });
  assert.equal(passerelle({ statutNotion: 401 }).post({ action: 'lire', jeton: 'bon', dates: ['2026-12-20'] }).erreurs.notion, 'cle_notion_refusee');
});
test('passerelle : le test manuel dit clairement ce qui va ou ne va pas', () => {
  const ok = passerelle(); ok.ctx.tester(); assert.equal(ok.journal.at(-1), 'Tout est bien relié.');
  const ko = passerelle({ statutNotion: 401 }); ko.ctx.tester(); assert.match(ko.journal.at(-1), /ÉCHEC notion : Notion refuse la clé/);
});
const EV = (titre, debut, fin, o = {}) => ({ getId: () => o.id || titre, getTitle: () => titre, getLocation: () => '', getStartTime: () => new Date(debut), getEndTime: () => new Date(fin), isAllDayEvent: () => !!o.journee, getMyStatus: () => o.statut || 'proprietaire' });
const AGENDA = (id, evs, cache = false) => ({ getId: () => id, isHidden: () => cache, getEvents: () => evs });
test('passerelle : agenda sans jours fériés, sans refus ni doublon, journées entières d’abord', () => {
  const p = passerelle({ agendas: [
    AGENDA('moi@test.dev', [EV('Soir', '2026-12-25T19:00Z', '2026-12-25T20:00Z'), EV('Matin', '2026-12-25T08:00Z', '2026-12-25T09:00Z'), EV('Refusé', '2026-12-25T08:00Z', '2026-12-25T09:00Z', { statut: 'non' }), EV('Vacances', '2026-12-25T00:00Z', '2026-12-26T00:00Z', { journee: true })]),
    AGENDA('famille@group.calendar.google.com', [EV('Matin', '2026-12-25T08:00Z', '2026-12-25T09:00Z')]),
    AGENDA('fr.french#holiday@group.v.calendar.google.com', [EV('Noël', '2026-12-25T00:00Z', '2026-12-26T00:00Z')]), AGENDA('masque', [EV('Masqué', '2026-12-25T08:00Z', '2026-12-25T09:00Z')], true)] });
  assert.deepEqual(p.post({ action: 'lire', jeton: 'bon', dates: ['2026-12-25'] }).jours[0].agenda.map((x) => x.titre), ['Vacances', 'Matin', 'Soir']);
});
test('passerelle : mails suivis d’abord, rappel en double une seule fois, contenu du mail jamais transmis', () => {
  const F = (de, sujet, suivi = false) => ({ getMessages: () => [{ getFrom: () => 'ancien' }, { getFrom: () => de, getPlainBody: () => 'CONTENU' }], getFirstMessageSubject: () => sujet, getPermalink: () => 'https://mail.google.com/x', hasStarredMessages: () => suivi });
  const r = passerelle({ fils: [F('"France Travail" <a@b.fr>', 'Rappel'), F('"France Travail" <a@b.fr>', 'Rappel'), F('Zoé <z@b.fr>', 'Projet', true)] }).post({ action: 'lire', jeton: 'bon', dates: ['2026-12-25'] });
  assert.deepEqual(r.mails.map((m) => [m.de, m.sujet]), [['Zoé', 'Projet'], ['France Travail', 'Rappel']]);
  assert.ok(!JSON.stringify(r).includes('CONTENU'));
});
test('passerelle : une source en panne n’empêche pas les autres et ne divulgue pas le détail', () => {
  const r = passerelle({ panneAgenda: true }).post({ action: 'lire', jeton: 'bon', dates: ['2026-12-25'] });
  assert.deepEqual(r.erreurs, { agenda: 'indisponible' }); assert.ok(r.jours[0].notion); assert.deepEqual(r.mails, []);
  assert.equal(passerelle().post({ action: 'lire', jeton: 'bon', dates: ['x'] }).erreur, 'date_invalide');
});

test('budget : part dépensée pour la jauge, absente sans montant', () => {
  const r = (o) => L.resumeBudget({ mois: '2026-12', aVenir: [], alertes: [], ...o }, '2026-12-10');
  assert.equal(r({ reste: 300, depenseMois: 700 }).part, 0.7);
  assert.equal(r({ reste: -20, depenseMois: 700 }).part, 1);
  assert.equal(r({ reste: 300 }).part, null);
});

test('alcool : les sept derniers jours, du plus ancien à aujourd’hui', () => {
  const s = L.resumeAlcool({ '2026-12-10': { drank: false, drinks: [] }, '2026-12-08': { drank: true, drinks: [] } }, '2026-12-10').sept;
  assert.equal(s.length, 7);
  assert.deepEqual(s.map((x) => x.bu), [null, null, null, null, true, null, false]);
  assert.equal(s[6].jour, 'jeudi');
});
