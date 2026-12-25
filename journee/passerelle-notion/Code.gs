/**
 * Passerelle entre Notion et l'appli Ma journée.
 * À installer dans le compte Google d'Élodie (script.google.com). Voir README.md.
 *
 * La clé Notion reste ici, dans les propriétés du script : elle n'est jamais envoyée à l'appli
 * et ne doit être écrite ni dans ce fichier, ni dans le dépôt.
 * Chaque appel doit présenter la connexion Google de l'appli, et seul le compte propriétaire
 * de ce script obtient une réponse.
 *
 * Propriété du script attendue : NOTION_TOKEN.
 */
// Identifiant public du projet Firebase (le même que dans src/config.js) : ce n'est pas un secret.
var FIREBASE_API_KEY = 'AIzaSyDtoir2aOsUn0d93mUBHXpxGRXeGv3_pAI';
var FUSEAU = 'Europe/Paris';
var MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
var MOIS_ACCENTS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

function doGet() { return repondre({ ok: true, message: 'Passerelle Ma journée en service.' }); }

function doPost(e) {
  try {
    var q = JSON.parse(e.postData.contents);
    verifierIdentite(q.jeton);
    if (q.action === 'lire') return repondre({ ok: true, jours: (q.dates || []).slice(0, 3).map(lireJour) });
    if (q.action === 'cocher') { cocher(q.id, q.faite === true); return repondre({ ok: true }); }
    throw new Error('action_inconnue');
  } catch (err) {
    var code = String(err && err.message);
    return repondre({ ok: false, erreur: /^[a-z_]+$/.test(code) ? code : 'erreur_interne' });
  }
}

/** À lancer une fois à la main, dans l'éditeur, pour autoriser le script et vérifier la clé Notion. */
function tester() {
  Logger.log('Compte autorisé : ' + Session.getEffectiveUser().getEmail());
  try {
    [0, 1].forEach(function (n) {
      var date = Utilities.formatDate(new Date(Date.now() + n * 864e5), FUSEAU, 'yyyy-MM-dd'), j = lireJour(date);
      Logger.log((n ? 'Demain' : 'Aujourd’hui') + ' : ' + (j.trouvee ? 'to-do trouvée, ' + j.lignes.length + ' ligne(s).' : 'pas de page To-do.'));
    });
    Logger.log('Notion est bien relié.');
  } catch (e) {
    Logger.log('ÉCHEC : ' + ({ reglage_manquant: 'la propriété NOTION_TOKEN est absente ou mal nommée.', cle_notion_refusee: 'Notion refuse la clé, vérifie qu’elle est copiée en entier.' }[e.message] || e.message));
  }
}

function repondre(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function propriete(nom) { var v = PropertiesService.getScriptProperties().getProperty(nom); if (!v) throw new Error('reglage_manquant'); return v.trim(); }

function verifierIdentite(jeton) {
  if (typeof jeton !== 'string' || !jeton) throw new Error('non_autorise');
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FIREBASE_API_KEY, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: jeton }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('non_autorise');
  var u = (JSON.parse(r.getContentText()).users || [])[0];
  var proprietaire = Session.getEffectiveUser().getEmail();
  if (!u || !proprietaire || u.emailVerified !== true || String(u.email).toLowerCase() !== proprietaire.toLowerCase()) throw new Error('non_autorise');
}

function notion(methode, chemin, corps) {
  var o = { method: methode, contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + propriete('NOTION_TOKEN'), 'Notion-Version': '2026-03-11' } };
  if (corps) o.payload = JSON.stringify(corps);
  var r = UrlFetchApp.fetch('https://api.notion.com/v1/' + chemin, o), c = r.getResponseCode();
  if (c === 401) throw new Error('cle_notion_refusee');
  if (c === 429) throw new Error('notion_occupe');
  if (c >= 300) throw new Error('notion_indisponible');
  return JSON.parse(r.getContentText());
}

function lireJour(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('date_invalide');
  var page = trouverPage(date);
  return page ? { date: date, trouvee: true, lien: page.url, lignes: lireLignes(page.id, 0) } : { date: date, trouvee: false, lignes: [] };
}

function simplifier(t) { return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }

/** Reconnaît « To-do — dimanche 20 décembre » comme « To do samedi 26 décembre ». */
function titreCorrespond(titre, date) {
  var p = date.split('-').map(Number), t = simplifier(titre);
  if (!/^to ?do\b/.test(t)) return false;
  var annee = t.match(/\b20\d\d\b/);
  if (annee && Number(annee[0]) !== p[0]) return false;
  return new RegExp('\\b0?' + p[2] + '(er)? ' + MOIS[p[1] - 1] + '\\b').test(t);
}

function trouverPage(date) {
  var p = date.split('-').map(Number), vise = new Date(date + 'T12:00:00Z').getTime();
  var requetes = [p[2] + ' ' + MOIS_ACCENTS[p[1] - 1], 'To do'];
  for (var i = 0; i < requetes.length; i++) {
    var trouvees = notion('post', 'search', { query: requetes[i], page_size: 100, filter: { property: 'object', value: 'page' }, sort: { timestamp: 'last_edited_time', direction: 'descending' } }).results.filter(function (x) {
      if (x.in_trash || x.archived || !titreCorrespond(titreDe(x), date)) return false;
      return Math.abs(new Date(x.created_time).getTime() - vise) < 180 * 864e5; // écarte la même date d'une autre année
    });
    if (trouvees.length) return trouvees[0];
  }
  return null;
}
function titreDe(page) {
  for (var k in page.properties) if (page.properties[k].type === 'title') return texteDe(page.properties[k].title);
  return '';
}
function texteDe(rt) { return (rt || []).map(function (x) { return x.plain_text; }).join('').trim(); }
function estRouge(c) { return c === 'red' || c === 'red_background'; }

function lireLignes(id, niveau) {
  var lignes = [], suite = null;
  do {
    var r = notion('get', 'blocks/' + id + '/children?page_size=100' + (suite ? '&start_cursor=' + encodeURIComponent(suite) : ''));
    r.results.forEach(function (b) {
      var c = b[b.type] || {}, texte = texteDe(c.rich_text);
      if (texte) lignes.push({
        id: b.id, texte: texte, niveau: niveau,
        type: b.type === 'to_do' ? 'tache' : b.type.indexOf('heading') === 0 ? 'titre' : 'texte',
        faite: b.type === 'to_do' && c.checked === true,
        rouge: estRouge(c.color) || c.rich_text.some(function (x) { return x.plain_text.trim() && estRouge(x.annotations && x.annotations.color); })
      });
      if (b.has_children && b.type !== 'child_page' && b.type !== 'child_database' && niveau < 4) lignes = lignes.concat(lireLignes(b.id, texte ? niveau + 1 : niveau));
    });
    suite = r.has_more ? r.next_cursor : null;
  } while (suite);
  return lignes;
}

function cocher(id, faite) {
  if (!/^[0-9a-f-]{32,36}$/i.test(String(id))) throw new Error('ligne_invalide');
  notion('patch', 'blocks/' + id, { to_do: { checked: faite } });
}
