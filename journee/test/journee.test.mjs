import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as L from '../src/logic.js';

test('alcool : la série ignore un aujourd’hui non noté et s’arrête au premier jour bu ou vide', () => {
  const j = { '2026-12-24': { drank: false }, '2026-12-23': { drank: false }, '2026-12-22': { drank: true } };
  assert.equal(L.resumeAlcool(j, '2026-12-25').serie, 2);
  assert.equal(L.resumeAlcool({ ...j, '2026-12-25': { drank: true, drinks: [{}] } }, '2026-12-25').serie, 0);
  assert.equal(L.resumeAlcool({ '2026-12-20': { drank: false } }, '2026-12-25').serie, 0);
  assert.equal(L.resumeAlcool({}, '2026-12-25').vide, true);
});
test('cycle : jour, règles en cours, échéance, retard, changement d’heure', () => {
  const r = { dernierDebut: '2026-12-14', dureeRegles: 5, prochainDebut: '2027-01-11' };
  assert.deepEqual(L.resumeCycle(r, '2026-12-25'), { jour: 12, suite: 'règles dans 17 j' });
  assert.equal(L.resumeCycle(r, '2026-12-18').suite, 'règles en cours');
  assert.equal(L.resumeCycle(r, '2027-01-13').suite, 'prévues il y a 2 j');
  assert.equal(L.resumeCycle(null, '2026-12-25'), null);
  assert.equal(L.ecart('2026-03-28', '2026-03-30'), 2);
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
function passerelle({ email = 'moi@test.dev', verifie = true, statutNotion = 200, pages = [], blocs = {} } = {}) {
  const appels = [], journal = [], rep = (c, o) => ({ getResponseCode: () => c, getContentText: () => JSON.stringify(o) });
  const ctx = vm.createContext({
    Session: { getEffectiveUser: () => ({ getEmail: () => 'moi@test.dev' }) }, Logger: { log: (t) => journal.push(t) }, Utilities: { formatDate: (d) => d.toISOString().slice(0, 10) },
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
  return { appels, journal, post: (q) => ctx.doPost({ postData: { contents: JSON.stringify(q) } }), ctx };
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
  assert.deepEqual(r.jours[0].lignes.map((l) => [l.texte, l.niveau, l.rouge, l.faite]), [['Simple', 0, false, false], ['Trouver un cadeau', 0, true, false], ['Cuisine', 0, false, true], ['Four', 1, false, false]]);
  assert.equal(r.jours[1].trouvee, false);
  assert.ok(!JSON.stringify(r).includes('secret'));
});
test('passerelle : coche seulement une case, signale une clé expirée', () => {
  const p = passerelle();
  assert.equal(p.post({ action: 'cocher', jeton: 'bon', id: '../pages/x', faite: true }).erreur, 'ligne_invalide');
  assert.equal(p.post({ action: 'cocher', jeton: 'bon', id: 'a'.repeat(32), faite: true }).ok, true);
  assert.deepEqual(JSON.parse(p.appels.at(-1).o.payload), { to_do: { checked: true } });
  assert.equal(passerelle({ statutNotion: 401 }).post({ action: 'lire', jeton: 'bon', dates: ['2026-12-20'] }).erreur, 'cle_notion_refusee');
});
test('passerelle : le test manuel dit clairement ce qui va ou ne va pas', () => {
  const ok = passerelle(); ok.ctx.tester(); assert.equal(ok.journal.at(-1), 'Notion est bien relié.');
  const ko = passerelle({ statutNotion: 401 }); ko.ctx.tester(); assert.match(ko.journal.at(-1), /ÉCHEC : Notion refuse la clé/);
});
