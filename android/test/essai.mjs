// Essai complet sur un téléphone Android simulé, avec les émulateurs Firebase et une fausse passerelle.
// Lancé par .github/workflows/android.yml. Captures dans android/captures/.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';
import * as L from '../../journee/src/logic.js';

const PAQUET = 'app.majournee.essai', SITE = process.argv[2], CAPTURES = 'android/captures/';
fs.mkdirSync(CAPTURES, { recursive: true });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 5e7 }), sh = (c) => adb('shell', c);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const capture = (nom) => { try { fs.writeFileSync(CAPTURES + nom + '.png', execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 5e7 })); } catch (e) { console.log('capture impossible', nom); } };
async function jusqua(quoi, f, s = 40) { let e; for (let i = 0; i < s; i++) { try { if (await f()) { console.log('ok :', quoi); return; } e = null; } catch (x) { e = x; } await pause(1000); } capture('echec'); throw new Error('jamais arrivé : ' + quoi + (e ? ' (' + e.message + ')' : '')); }

const auj = sh('date +%F').trim(), fuseau = sh('date +%z').trim();
console.log('date du téléphone', auj, fuseau);
let appels = 0, tacheFaite = false;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
http.createServer((q, r) => {
  let u = q.url.split('?')[0];
  if (u === '/passerelle') {
    let c = ''; q.on('data', (x) => (c += x)); q.on('end', () => {
      appels++; const p = JSON.parse(c); assert.ok(p.jeton);
      const l = (id, texte, rouge, faite = false) => ({ id, texte, rouge, faite, niveau: 0, type: 'tache' });
      r.writeHead(200, { 'content-type': 'application/json' });
      r.end(JSON.stringify({ ok: true, erreurs: {}, mails: [{ de: 'A', sujet: 'B', lien: '' }, { de: 'C', sujet: 'D', lien: '' }],
        jours: p.dates.map((date) => ({ date, agenda: [{ titre: 'Dentiste', lieu: '', debut: Date.now() + 36e5, fin: Date.now() + 72e5 }], notion: { trouvee: true, lien: 'https://app.notion.com/p/x', lignes: [l('a', 'Rappeler le garage', true), l('b', 'Envoyer le dossier', true, tacheFaite), l('c', 'Courses', false), l('d', 'Pain', false, true), l('e', 'Balade', false)] } })) }));
    });
    return;
  }
  if (u.endsWith('/')) u += 'index.html';
  const f = path.join(SITE, u);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(q.method === 'HEAD' ? undefined : fs.readFileSync(f));
}).listen(5055);

for (const p of [5055, 9099, 8080]) adb('reverse', 'tcp:' + p, 'tcp:' + p);
const widget = async (nom, l, h) => { sh(`am start -W -S -n ${PAQUET}/app.majournee.EssaiWidget --ei l ${l} --ei h ${h}`); await pause(3500); capture(nom); };
const ouvrir = () => sh(`am start -W -n ${PAQUET}/app.majournee.MainActivity`);
/** Exécute du JavaScript dans la page affichée par l'appli. */
async function page(js) {
  const pid = sh('pidof ' + PAQUET).trim(); adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + pid);
  const l = await (await fetch('http://127.0.0.1:9333/json')).json(), w = new WebSocket(l.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await new Promise((r, e) => { w.onopen = r; w.onerror = e; });
  const rep = new Promise((r) => { w.onmessage = (m) => { const x = JSON.parse(m.data); if (x.id === 1) r(x); }; });
  w.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: js, awaitPromise: true, returnByValue: true, userGesture: true } }));
  const x = await rep; w.close();
  if (x.result.exceptionDetails) throw new Error(JSON.stringify(x.result.exceptionDetails.exception || x.result.exceptionDetails));
  return x.result.result.value;
}
/** Joue la connexion dans un vrai navigateur, avec la fenêtre Google de l'émulateur, et renvoie l'adresse de retour vers l'appli. */
async function navigateur(etat) {
  const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage();
  try {
    await p.goto(`http://localhost:5055/journee/?appli=${etat}&paquet=${PAQUET}`);
    const cdp = await p.context().newCDPSession(p); let retour = '';
    await cdp.send('Page.enable'); cdp.on('Page.frameRequestedNavigation', (x) => { if (x.url.startsWith('intent:')) retour = x.url; });
    await p.waitForTimeout(3000); // le bouton doit ouvrir la fenêtre sans attendre
    const [f] = await Promise.all([p.waitForEvent('popup'), p.click('#entrer')]);
    await f.waitForLoadState('load'); await f.waitForTimeout(1500);
    await f.evaluate(() => { document.getElementById('email-input').value = 'essai@test.dev'; const b = document.getElementById('sign-in'); b.disabled = false; b.click(); });
    await p.waitForSelector('text=Revenir dans Ma journée');
    fs.writeFileSync(CAPTURES + '3-retour-navigateur.png', await p.screenshot());
    for (let i = 0; i < 20 && !retour; i++) await p.waitForTimeout(200);
    if (!retour) { await p.click('#entrer'); await p.waitForTimeout(1000); }
    console.log('retour :', retour.slice(0, 60), retour.slice(-60));
    assert.ok(retour.endsWith(`#Intent;scheme=majournee;package=${PAQUET};end`));
    return retour.replace(/^intent:/, 'majournee:').replace(/#Intent.*$/, '');
  } finally { await b.close(); }
}
const prefs = () => sh(`run-as ${PAQUET} cat shared_prefs/majournee.xml 2>/dev/null || true`).replace(/&quot;/g, '"').replace(/&amp;/g, '&');

try {
  sh('settings put global hide_error_dialogs 1'); // l'écran d'accueil simulé est parfois lent à répondre
  sh('appwidget grantbind --package ' + PAQUET + ' --user 0');
  await widget('1-widget-avant-connexion', 370, 280);

  sh('am force-stop ' + PAQUET); ouvrir();
  await jusqua('écran de connexion', () => page("!document.getElementById('login').hidden && !!window.connexionAppli"));
  await pause(1500); capture('2-connexion');

  // la connexion part dans le navigateur, avec un numéro à usage unique
  const demander = async () => { await page("document.getElementById('entrer').click()"); await pause(2500); return prefs().match(/name="attente">([\w-]+)</)[1]; };
  const revenir = (etat, adresse) => sh(`am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d '${adresse || 'majournee://connexion?etat=' + etat + '&jeton=x'}' ${PAQUET}`);
  await demander(); capture('3-navigateur');
  const ecran = sh('dumpsys activity activities | grep -m3 -E "ResumedActivity|topResumed"'); console.log(ecran); assert.doesNotMatch(ecran, /MainActivity/);
  revenir('A'.repeat(32)); await pause(3000);
  assert.equal(await page("document.getElementById('login').hidden"), false); console.log('ok : retour de connexion non demandé refusé');
  const etat = await demander(); revenir(etat, await navigateur(etat));
  await jusqua('connecté', () => page("document.getElementById('login').hidden"));

  await jusqua('session transmise au widget', () => /"uid":"/.test(prefs()));
  const uid = prefs().match(/"uid":"([^"]+)"/)[1], base = `http://127.0.0.1:8080/v1/projects/demo-applis/databases/(default)/documents/users/${uid}/`;
  const v = (x) => (x === null ? { nullValue: null } : Array.isArray(x) ? { arrayValue: { values: x.map(v) } } : typeof x === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(x).map(([k, y]) => [k, v(y)])) } } : typeof x === 'boolean' ? { booleanValue: x } : typeof x === 'number' ? (Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x }) : { stringValue: x });
  const put = async (p, o) => { const r = await fetch(base + p, { method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ fields: v(o).mapValue.fields }) }); assert.equal(r.status, 200); };
  for (let i = 0; i < 8; i++) await put('alcool/' + L.plus(auj, -i), { date: L.plus(auj, -i), drank: i === 4, drinks: i === 4 ? [{ type: 'rouge', qty: 2, unit: 'verre', cl: 25, abv: 13 }] : [], ts: 1 });
  await put('resume/budget', { app: 'budget', schema: 1, mois: auj.slice(0, 7), reste: 312.4, depenseMois: 688, aVenir: [], alertes: [] });
  await put('resume/cycle', { app: 'cycle', dernierDebut: L.plus(auj, -18), dernierJourRegles: L.plus(auj, -14), dureeCycle: 28, dureeRegles: 5, reglesEnCours: false, hormonal: false, prochainDebut: L.plus(auj, 10) });
  await put('meta/journee', { passerelle: 'http://localhost:5055/passerelle' });
  await jusqua('données affichées', () => page("/Dentiste/.test(document.querySelector('.panneau').textContent) && /10 j/.test(document.getElementById('tCycle').textContent) && /4 jours/.test(document.getElementById('tAlcool').textContent)"));
  await jusqua('données transmises au widget', () => /Dentiste/.test(prefs()));
  assert.doesNotMatch(prefs(), /rouge","qty|"drinks"/);
  await pause(4000); assert.match(await page("document.querySelector('.panneau').textContent"), /Dentiste/); capture('4-appli');
  console.log('affichage', await page("document.visibilityState + ' ' + document.hasFocus() + ' ' + document.querySelector('.panneau').textContent.slice(0, 60) + ' ' + document.getElementById('etat').textContent"), await page("new Promise((r) => { const t = performance.now(); requestAnimationFrame(() => r('image en ' + Math.round(performance.now() - t) + ' ms')); setTimeout(() => r('aucune image'), 3000); })"));
  await pause(3000); capture('4b-appli'); await pause(8000); capture('4c-appli'); sh('input swipe 500 1500 500 1400'); await pause(2000); capture('4d-appli');

  await widget('5-widget-4x3', 370, 280); await widget('6-widget-4x2', 350, 170); await widget('7-widget-petit', 300, 230);
  sh('cmd uimode night yes'); sh('am force-stop ' + PAQUET); ouvrir(); await jusqua('toujours connecté après fermeture', () => page("document.getElementById('login').hidden && /10 j/.test(document.getElementById('tCycle').textContent)")); await pause(1500); capture('8-appli-sombre'); sh('cmd uimode night no');

  // appli fermée : le widget se met à jour seul
  await widget('tmp', 370, 280);
  await put('resume/budget', { app: 'budget', schema: 1, mois: auj.slice(0, 7), reste: -40, depenseMois: 1040, aVenir: [], alertes: [] });
  await put('alcool/' + auj, { date: auj, drank: true, drinks: [], ts: 2 });
  tacheFaite = true; const avant = appels;
  await jusqua('mise à jour régulière programmée', () => { try { sh(`cmd jobscheduler run -f ${PAQUET} 1`); return true; } catch (e) { return false; } }, 15);
  await jusqua('mise à jour en arrière-plan', () => appels > avant && /"reste":-40/.test(prefs()) && new RegExp('"' + auj + '":true').test(prefs()));
  await pause(2000); capture('9-widget-actualise-seul');

  // toucher la case du cycle ouvre Mon cycle dans l'appli
  const [, large] = sh('wm size').match(/(\d+)x\d+/), k = Number(sh('wm density').match(/(\d+)\s*$/)[1]) / 160;
  const xml = (sh('uiautomator dump /sdcard/e.xml >/dev/null; cat /sdcard/e.xml')), m = xml.match(/content-desc="Cycle, jour[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  assert.ok(m, 'zone cycle introuvable ' + large + ' ' + k);
  sh(`input tap ${(Number(m[1]) + Number(m[3])) / 2 | 0} ${(Number(m[2]) + Number(m[4])) / 2 | 0}`);
  await jusqua('Mon cycle ouvert et déjà connecté', async () => (await page('location.pathname')) === '/cycle/'); await pause(3000); capture('10-mon-cycle');
  sh('input keyevent BACK'); await jusqua('retour', async () => (await page('location.pathname').catch(() => '/journee/')) !== '/cycle/', 10);

  sh('am force-stop ' + PAQUET); ouvrir(); await jusqua('rouvert', () => page("document.getElementById('login').hidden"));
  await page("document.getElementById('sortir').click()"); await pause(2500);
  assert.doesNotMatch(prefs(), /uid|Dentiste/); console.log('ok : déconnexion, données du widget effacées');
  console.log('ESSAI ANDROID OK'); process.exit(0);
} catch (e) {
  console.error('ÉCHEC', e); console.log(adb('logcat', '-d', '-t', '400', '*:W').split('\n').filter((x) => /majournee|AndroidRuntime|MaJournee|chromium|AppWidget/i.test(x)).slice(-80).join('\n')); console.log(prefs().slice(0, 1500)); process.exit(1);
}
