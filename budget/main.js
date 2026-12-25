import { startStore, ecrire, telecharger, compteGoogle, signIn, signOutNow } from '#store';
import { COMPTES, CATS, catNom, iso, parseJour, plusMois, nombre, norm, motCle, lireReleve, comparer, bilan, resumeMois, classer, somme, restantes, moisDeFin, tombe, prochain, actualisation } from './logic.js';
import { couleur, icone } from './apparence.js';

const $ = (i) => document.getElementById(i);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const F = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const eur = (n) => F.format(n || 0).replace('-', '−');
const signe = (n) => (n > 0 ? 'pos' : n < 0 ? 'neg' : ''); // soldes : vert au-dessus de zéro, rouge en dessous
const saisi = (n) => (n == null || n === '' ? '' : String(n).replace('.', ','));
const jourCourt = (k) => parseJour(k).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const jourLong = (k) => parseJour(k).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const moisNom = (m) => { const t = parseJour(m + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); };
const uid = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const auj = () => iso(new Date());

const OPS = 'budget_ops', POSTES = 'budget_postes', META = 'budget_meta';
let D = { [OPS]: {}, [POSTES]: {}, [META]: {} }, recu = {}, pret = false;
let vue = 'accueil', mois = auj().slice(0, 7), cat = 'courses', cpt = 'bourso', dateChoisie = false, dernierResume = '';
const meta = (k, d) => (D[META][k] ? D[META][k].v : d);
const soldes = () => meta('soldes', {}), enveloppes = () => meta('enveloppes', []), regles = () => meta('regles', []);
const calcul = () => bilan({ ops: D[OPS], postes: D[POSTES], soldes: soldes(), enveloppes: enveloppes(), jour: auj(), regles: regles() });
const aDeclarer = (b) => actualisation(b.attendus, auj(), meta('actualisation', {}));

/* ---------- écriture ---------- */
const enCours = new Map(); // écritures pas encore confirmées : elles priment sur ce que renvoie le serveur
let file = Promise.resolve(), tToast;
function toast(t, annuler) {
  $('toast').firstElementChild.textContent = t; const b = $('toast').lastElementChild; b.hidden = !annuler;
  b.onclick = () => { $('toast').hidden = true; annuler(); };
  $('toast').hidden = false; clearTimeout(tToast); tToast = setTimeout(() => { $('toast').hidden = true; }, 6000);
}
function msg(t) { $('msg').textContent = t || ''; $('msg').hidden = !t; }
// Applique tout de suite à l'écran, puis enregistre dans l'ordre. Renvoie de quoi annuler.
function sauver(actions) {
  if (!pret) { msg("Tes données ne sont pas encore chargées. Réessaie dans un instant."); return null; }
  const avant = actions.map(([c, i]) => [c, i, D[c][i] || null]);
  for (const [c, i, v] of actions) { if (v) D[c][i] = v; else delete D[c][i]; }
  const jeton = {}; for (const [c, i, v] of actions) enCours.set(c + '/' + i, { c, i, v, jeton });
  rendre();
  const p = file = file.catch(() => {}).then(() => ecrire(actions.map(([c, i, v]) => [c, i, v && JSON.parse(JSON.stringify(v))])));
  p.catch(() => {}).then(() => { for (const [k, x] of enCours) if (x.jeton === jeton) enCours.delete(k); });
  p.catch(() => msg("Le dernier enregistrement n'a pas abouti. Vérifie ta connexion, puis recommence."));
  resumer();
  return () => sauver(avant);
}
const metaA = (k, v) => [META, k, { v }];
// Résumé lu par « Ma journée » : document resume/budget, format convenu entre les applis (schema 1)
function resumer() {
  const b = calcul(), vide = !Object.keys(b.comptes).length, env = enveloppes(), nb = Object.values(D[POSTES]).filter((p) => p.averifier).length;
  const date = (n) => { const f = +b.fin.slice(8); return n ? `${b.mois}-${String(Math.min(n, f)).padStart(2, '0')}` : null; };
  const r = { app: 'budget', schema: 1, mois: b.mois, reste: vide ? null : b.reste, parJour: vide ? null : b.parJour, comptesManquants: b.manquants,
    budgetMois: env.length ? somme(env.map((e) => e.budget)) : null, depenseMois: b.mois_.sorties,
    aVenir: b.charges.filter((c) => !c.vu).map((c) => ({ libelle: c.label, montant: c.montant, date: date(c.jour) })),
    alertes: [...Object.entries(b.manque).map(([c, v]) => ({ texte: `Il manque ${eur(v)} sur ${COMPTES[c]} pour les prélèvements du mois`, niveau: 'urgent' })), ...(aDeclarer(b) ? [{ texte: `Actualisation France Travail de ${moisNom(aDeclarer(b)).toLowerCase()} à faire`, niveau: 'attention' }] : []), ...(!vide && b.avantEnv < 0 ? [{ texte: `Il manque ${eur(-b.avantEnv)} pour finir le mois`, niveau: 'urgent' }] : []),
      ...b.enveloppes.filter((e) => e.reste < 0).map((e) => ({ texte: `${e.nom} : budget dépassé de ${eur(-e.reste)}`, niveau: 'attention' })),
      ...b.manquants.map((c) => ({ texte: `Solde ${COMPTES[c]} à indiquer`, niveau: 'info' })), ...(nb ? [{ texte: `${nb} ligne${nb > 1 ? 's' : ''} régulière${nb > 1 ? 's' : ''} à confirmer`, niveau: 'info' }] : [])] };
  const t = JSON.stringify(r); if (t === dernierResume) return; dernierResume = t;
  file = file.catch(() => {}).then(() => ecrire([['resume', 'budget', { ...r, majLe: Date.now() }]])).catch(() => { dernierResume = ''; });
}

/* ---------- affichage ---------- */
const boutons = (l, actif, attr) => l.map(([k, n]) => `<button type="button" data-${attr}="${k}" aria-pressed="${k === actif}">${esc(n)}</button>`).join('');
const optCats = (sel, tous) => (tous ? '<option value="">Toutes</option>' : '') + CATS.map(([k, n]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${n}</option>`).join('');
const optCpt = (sel) => Object.entries(COMPTES).map(([k, n]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${n}</option>`).join('');
const RAPIDES = ['courses', 'restos', 'loisirs', 'shopping', 'maison', 'transport', 'sante'];
const COURTS = { restos: 'Restos', loisirs: 'Loisirs', shopping: 'Achats', maison: 'Maison', transport: 'Transport', beaute: 'Beauté', abos: 'Abonnements', logement: 'Logement', credits: 'Crédits', frais: 'Frais', especes: 'Espèces', proches: 'Proches' };
let toutesCats = false, choisie = false, banqueChoisie = false;
function rendreCats() {
  const l = CATS.filter(([k]) => (toutesCats ? !['revenus', 'interne', 'aclasser'].includes(k) : RAPIDES.includes(k) || k === cat));
  $('sCats').innerHTML = l.map(([k, n]) => `<button type="button" data-cat="${k}" aria-pressed="${k === cat}" style="--c:${couleur(k)}">${icone(k)}${esc(COURTS[k] || n)}</button>`).join('') + (toutesCats ? '' : '<button type="button" data-a="toutesCats"><span class="ic" style="background:var(--mute)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></span>Autre</button>');
  $('sCpt').innerHTML = boutons(Object.entries(COMPTES), cpt, 'cpt');
}
const ligneOp = (o) => `<button class="li k" data-op="${esc(o.id)}">${icone(o.cat)}<span><b>${esc(o.label || catNom(o.cat))}</b><small>${esc(catNom(o.cat))} · ${esc(COMPTES[o.cpt] || '')}${o.src === 'main' ? ' · saisie' : o.src === 'reprise' ? ' · repris, jour inconnu' : ''}</small></span><span class="m${o.montant > 0 ? ' plus' : ''}">${o.montant > 0 ? '+' : ''}${eur(o.montant)}</span></button>`;
const quand = (p) => (p.jour ? 'le ' + (p.jour === 1 ? '1er' : p.jour) : 'date à préciser');
function lignePoste(p, coche) {
  const st = p.averifier ? 'à confirmer' : p.vu ? (p.type === 'revenu' ? 'reçu' : 'passé') + (p.jour ? ', ' + quand(p) : '') : tombe(p, auj().slice(0, 7)) ? quand(p) : (p.une ? 'prévu en ' : 'prochaine fois en ') + moisNom(prochain(p, auj().slice(0, 7))).toLowerCase();
  const m = p.reste ?? restantes(p, auj().slice(0, 7), p.vu), nom = esc(p.label) + (m > 0 ? ` (${m} mensualité${m > 1 ? 's' : ''} restante${m > 1 ? 's' : ''})` : m === 0 ? ' (terminé)' : p.credit ? ' (mensualités à préciser)' : '');
  return `<div class="li${coche ? ' k' : ''}${p.vu ? ' vu' : ''}">${coche ? `<input type="checkbox" data-coche="${esc(p.id)}" aria-label="${esc(p.label)} : ${p.type === 'revenu' ? 'reçu' : 'passé'}"${p.vu ? ' checked' : ''}${p.vu && !p.main ? ' disabled' : ''}>` : ''}<span><b>${nom}</b><small>${st} · ${esc(COMPTES[p.cpt] || 'banque à préciser')}</small></span><span class="m">${p.type === 'revenu' ? '+' : ''}${eur(p.reel ?? p.montant)} <button class="lien" data-poste="${esc(p.id)}" aria-label="Modifier ${esc(p.label)}">${p.averifier ? 'Vérifier' : 'Modifier'}</button></span></div>`;
}
function rendre() {
  if (!pret) return;
  const b = calcul(), vide = !Object.keys(b.comptes).length;
  $('hTitre').textContent = `Reste à dépenser d'ici le ${jourCourt(b.fin)}`;
  $('hReste').textContent = vide ? '–' : eur(b.reste); $('hReste').className = 'big ' + (vide ? '' : signe(b.reste));
  $('hSous').textContent = vide ? 'Indique le solde de tes comptes pour commencer.'
    : (b.reste > 0 ? `Soit ${eur(b.parJour)} par jour pendant ${b.jours} jour${b.jours > 1 ? 's' : ''}.${b.reserve ? ' Tout ce qui est prévu est déjà déduit, tes enveloppes aussi.' : ' Tout ce qui est prévu est déjà déduit.'}` : b.avantEnv >= 0 ? 'Il ne reste rien en dehors de ce qui est prévu et de tes enveloppes.' : 'Tout ce qui est attendu dépasse ce que tu as sur tes comptes.')
      + (b.manquants.length ? ` ${b.manquants.map((c) => COMPTES[c]).join(' et ')} n'est pas compté.` : '');
  $('hCalc').hidden = vide;
  $('hCalc').innerHTML = [[b.total, 'sur tes comptes'], [-b.aPayer, 'encore à payer'], [b.aRecevoir, 'encore à recevoir'], ...(b.reserve ? [[-b.reserve, 'pour tes enveloppes']] : [])].map(([n, t]) => `<div><b class="${signe(n)}">${eur(n)}</b><span>${t}</span></div>`).join('');
  for (const v of ['accueil', 'mois', 'regulier', 'banques']) $('v-' + v).hidden = v !== vue;
  document.querySelectorAll('nav button').forEach((x) => (x.dataset.v === vue ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current')));
  ({ accueil: rAccueil, mois: rMois, regulier: rRegulier, banques: rBanques })[vue](b);
}
function rAccueil(b) {
  if (!dateChoisie) $('sDate').value = auj();
  if (!banqueChoisie) { const d = Object.values(D[OPS]).filter((o) => o.src === 'main').sort((a, x) => x.ts - a.ts)[0]; if (d && d.cpt !== cpt) { cpt = d.cpt; rendreCats(); } } // même banque que la dernière saisie
  const conf = Object.values(D[POSTES]).filter((p) => p.averifier).length, tri = Object.values(D[OPS]).filter((o) => o.cat === 'aclasser').length, t = [];
  for (const c of b.manquants) t.push([`Indique ton solde ${COMPTES[c]}`, 'Sans lui, ce compte et ses charges ne sont pas dans le calcul.', `data-solde="${c}"`, 'Indiquer']);
  if (aDeclarer(b)) t.push([`Fais ton actualisation France Travail de ${moisNom(aDeclarer(b)).toLowerCase()}`, 'Le versement arrive en général le 1er ou le 2 si tout est déclaré dès le 28. Garde tes bulletins de paie sous la main.', 'data-a="actu"', 'C\'est fait']);
  if (b.retard.length) t.push(['Importe un relevé récent', `${b.retard.map((p) => `${esc(p.label)} (${eur(p.montant)})`).join(', ')} : prévu le mois dernier, pas encore vu. C'est déduit par prudence.`, 'data-v="banques"', 'Importer']);
  if (conf) t.push([`${conf} ligne${conf > 1 ? 's' : ''} régulière${conf > 1 ? 's' : ''} à confirmer`, 'Elles ne sont pas comptées tant que tu ne les as pas validées.', 'data-v="regulier"', 'Vérifier']);
  if (tri) t.push([`${tri} opération${tri > 1 ? 's' : ''} à classer`, 'Tu peux appliquer ton choix à toutes celles du même commerçant.', 'data-a="trier"', 'Classer']);
  $('urgent').innerHTML = Object.entries(b.manque).map(([c, v]) => `<section class="avis rouge"><h2>Il manque ${eur(v)} sur ${COMPTES[c]}</h2><p>Prélèvements attendus d'ici la fin du mois : ${[...b.retard.map((p) => ({ ...p, jour: null })), ...b.charges.filter((p) => !p.vu)].filter((p) => p.cpt === c).map((p) => `${esc(p.label)} ${eur(p.montant)}${p.jour ? ' ' + quand(p) : ''}`).join(', ')}.</p></section>`).join('');
  $('aFaire').innerHTML = t.length ? `<section class="avis"><h2>À compléter</h2><div class="liste">${t.map(([x, y, a, z]) => `<div class="li"><span><b>${x}</b><small>${y}</small></span><button class="lien" ${a}>${z}</button></div>`).join('')}</div></section>` : '';
  $('envs').innerHTML = b.enveloppes.length ? b.enveloppes.map((e) => `<button class="env${e.reste < 0 ? ' trop' : ''}" data-env="${esc(e.id)}"><div><b class="ci">${icone(e.cats[0])}${esc(e.nom)}</b><span class="r ${signe(e.reste)}">${e.reste < 0 ? 'dépassé de ' + eur(-e.reste) : 'reste ' + eur(e.reste)}</span></div><i><u style="width:${e.budget > 0 ? Math.min(100, e.depense / e.budget * 100) : e.depense > 0 ? 100 : 0}%${e.reste < 0 ? '' : ';background:' + couleur(e.cats[0])}"></u></i><span class="note">${eur(e.depense)} dépensés sur ${eur(e.budget)}</span></button>`).join('') : '<p class="note">Une enveloppe fixe un budget pour une ou plusieurs catégories, par exemple 150 € de courses.</p>';
  const r = [...b.attendus, ...b.charges].filter((p) => !p.vu);
  $('avenir').innerHTML = r.length ? r.map((p) => lignePoste(p, true)).join('') : '<p class="note">Rien d\'autre n\'est attendu d\'ici la fin du mois parmi tes lignes confirmées.</p>';
}
function rMois() {
  const O = Object.values(D[OPS]), r = resumeMois(O, mois), net = Math.round((r.entrees - r.sorties) * 100) / 100, max = r.parCat[0]?.[1] || 1;
  $('mTitre').textContent = moisNom(mois);
  $('mBilan').innerHTML = `<div class="duo"><p><b class="${signe(r.entrees)}" style="font-size:26px">${eur(r.entrees)}</b><br><span class="note">reçus</span></p><p><b class="${signe(-r.sorties)}" style="font-size:26px">${eur(-r.sorties)}</b><br><span class="note">dépensés</span></p><p><b class="${signe(net)}" style="font-size:26px">${net > 0 ? '+' : ''}${eur(net)}</b><br><span class="note">balance du mois</span></p></div><p class="note" style="margin-top:8px">Les virements entre tes comptes ne sont pas comptés.</p>`;
  $('mCats').innerHTML = r.parCat.map(([k, v]) => `<button class="env" data-filtre="${k}"><div><span class="ci">${icone(k)}${esc(catNom(k))}</span><b>${eur(v)}</b></div><i><u style="background:${couleur(k)};width:${v / max * 100}%"></u></i></button>`).join('');
  if (!$('mCat').options.length) $('mCat').innerHTML = optCats('', true);
  const q = norm($('mCherche').value), f = $('mCat').value;
  const l = O.filter((o) => o.date.slice(0, 7) === mois && (!f || o.cat === f) && (!q || norm(o.label + ' ' + (o.brut || '') + ' ' + Math.abs(o.montant).toFixed(2)).includes(q))).sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0));
  let j = ''; $('mOps').innerHTML = l.map((o) => (o.date !== j ? `<div class="jour">${jourLong(j = o.date)}</div>` : '') + ligneOp(o)).join('') || '<p class="note">Aucune opération à afficher.</p>';
}
function rRegulier(b) {
  for (const [t, el, l] of [['charge', 'rCharges', b.charges], ['revenu', 'rRevenus', b.attendus]]) {
    const v = Object.values(D[POSTES]).filter((p) => p.averifier && p.type === t), f = Object.values(D[POSTES]).filter((p) => !p.averifier && p.type === t && p.fin && p.fin < b.mois), g = Object.values(D[POSTES]).filter((p) => !p.averifier && p.type === t && !f.includes(p) && !tombe(p, b.mois));
    $(el).innerHTML = (v.length ? '<div class="jour">À confirmer, pas encore compté</div>' + v.map((p) => lignePoste(p)).join('') + (l.length ? '<div class="jour">Confirmé</div>' : '') : '') + l.map((p) => lignePoste(p, true)).join('') + (g.length ? '<div class="jour">Pas ce mois-ci</div>' + g.map((p) => lignePoste(p)).join('') : '') + (f.length ? '<div class="jour">Terminé</div>' + f.map((p) => lignePoste(p)).join('') : '') || '<p class="note">Rien pour le moment.</p>';
  }
}
function rBanques(b) {
  $('bComptes').innerHTML = Object.entries(COMPTES).map(([c, n]) => { const s = soldes()[c];
    return `<div class="li"><span><b>${n}</b><small>${s ? `${s.origine === 'csv' ? 'relevé' : 'solde indiqué'} du ${jourCourt(s.date)} : ${eur(s.montant)}` : 'solde inconnu'}</small></span><span class="m">${s ? `<span class="${signe(b.comptes[c])}">${eur(b.comptes[c])}</span>` : ''} <button class="lien" data-solde="${c}">${s ? 'Corriger' : 'Indiquer'}</button></span></div>`; }).join('');
  const n = Object.keys(D[OPS]).length; $('bInfo').textContent = `${n} opération${n > 1 ? 's' : ''} enregistrée${n > 1 ? 's' : ''}, synchronisée${n > 1 ? 's' : ''} entre tes appareils.`;
}

/* ---------- fenêtres ---------- */
function ouvrir(titre, corps, onOk, sup, ok = 'Enregistrer') {
  $('dForm').innerHTML = `<h2 id="dTitre">${esc(titre)}</h2>${corps}<p class="note" id="dErr" role="alert" hidden></p><div class="fin">${sup ? `<button type="button" class="sup" id="dSup">${sup[0]}</button>` : ''}<button type="button" id="dNon">Annuler</button><button class="go" type="submit">${ok}</button></div>`;
  $('dForm').onsubmit = (e) => { e.preventDefault(); const err = onOk(); if (typeof err === 'string') { $('dErr').textContent = err; $('dErr').hidden = false; } else $('dlg').close(); };
  $('dNon').onclick = () => $('dlg').close(); if (sup) $('dSup').onclick = () => { $('dlg').close(); sup[1](); };
  if (!$('dlg').open) $('dlg').showModal();
}
const val = (i) => $(i).value.trim();
function ouvrirOp(o) {
  const mot = motCle(o), pareil = Object.values(D[OPS]).filter((x) => x.id !== o.id && mot && motCle(x) === mot && Math.sign(x.montant) === Math.sign(o.montant));
  ouvrir('Modifier l\'opération', `${o.brut ? `<p class="note">Libellé de la banque : ${esc(o.brut)}</p>` : ''}<label>Nom<input id="dLabel" maxlength="60" value="${esc(o.label)}"></label><label>Catégorie<select id="dCat">${optCats(o.cat)}</select></label>
    ${o.src !== 'csv' ? `<div class="duo"><label>Montant (€)<input id="dMontant" inputmode="decimal" value="${saisi(Math.abs(o.montant))}"></label><label>Date<input id="dDate" type="date" value="${o.date}"></label><label>Banque<select id="dCpt">${optCpt(o.cpt)}</select></label></div>` : `<p>${eur(o.montant)}, le ${jourCourt(o.date)}</p>`}
    ${mot ? `<label class="c"><input type="checkbox" id="dTous"${o.cat === 'aclasser' ? ' checked' : ''}>Même catégorie pour ce commerçant, ${pareil.length ? `y compris ses ${pareil.length} autre${pareil.length > 1 ? 's' : ''} opération${pareil.length > 1 ? 's' : ''}` : 'à chaque import'}</label>` : ''}`,
  () => {
    const n = { ...o, label: val('dLabel'), cat: val('dCat') };
    if (o.src !== 'csv') { const m = nombre(val('dMontant')); if (!m || !val('dDate')) return 'Indique un montant et une date.'; Object.assign(n, { montant: Math.sign(o.montant) * Math.abs(m), date: val('dDate'), cpt: val('dCpt') }); }
    const a = [[OPS, o.id, n]];
    if (mot && $('dTous').checked) { a.push(metaA('regles', [...regles().filter((r) => r.mot !== mot), { mot, cat: n.cat }])); for (const x of pareil) a.push([OPS, x.id, { ...x, cat: n.cat }]); }
    const u = sauver(a); if (u) toast('Modification enregistrée', u);
  }, ['Supprimer', () => { const u = sauver([[OPS, o.id, null]]); if (u) toast('Opération supprimée', u); }]);
}
function ouvrirPoste(p, type, une) {
  const n = !p, mois = auj().slice(0, 7), e = calcul(), vu = p ? [...e.charges, ...e.attendus].some((x) => x.id === p.id && x.vu) : false; p = p || { id: uid(), type, label: '', montant: '', jour: '', cpt: 'bourso', mot: '', ...(une ? { une, ref: mois } : {}) };
  ouvrir(une ? 'Ajouter une dépense prévue' : p.averifier ? 'Confirmer cette ligne' : (n ? 'Ajouter ' : 'Modifier ') + (p.type === 'revenu' ? 'un revenu' : 'une charge'), `${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}<label>Nom<input id="dLabel" maxlength="60" value="${esc(p.label)}"></label>
    <div class="duo"><label>Montant (€)<input id="dMontant" inputmode="decimal" value="${saisi(p.montant)}"></label><label>Jour du mois<input id="dJour" type="number" inputmode="numeric" min="1" max="31" value="${p.jour || ''}"></label></div>
    <div class="duo"><label>Revient<select id="dTous">${[[0, 'une seule fois'], [1, 'chaque mois'], [2, 'tous les 2 mois'], [3, 'tous les 3 mois'], [6, 'tous les 6 mois'], [12, 'tous les ans']].map(([v, x]) => `<option value="${v}"${v === (p.une ? 0 : p.tous || 1) ? ' selected' : ''}>${x}</option>`).join('')}</select></label><label>Mois concerné<input id="dRef" type="month" placeholder="AAAA-MM" value="${prochain(p, mois)}"></label></div>
    <label>Mensualités restantes (facultatif)<input id="dReste" type="number" inputmode="numeric" min="0" max="480" value="${restantes(p, mois, vu) ?? ''}"></label><p class="note">Pour un crédit ou un paiement en plusieurs fois${vu ? ', sans celle de ce mois, déjà passée' : ', celle de ce mois comprise'}. Le nombre baisse tout seul et la ligne s'arrête après la dernière.</p>
    <label>Banque<select id="dCpt">${p.cpt ? '' : '<option value="">À choisir</option>'}${optCpt(p.cpt)}</select></label>
    <label>Mot à repérer dans le relevé (facultatif)<input id="dMot" maxlength="60" value="${esc(p.mot || '')}" placeholder="ex. CANAL"></label><p class="note">Quand ce mot apparaît dans un relevé, la ligne est cochée toute seule pour le mois.</p>`,
  () => {
    const m = nombre(val('dMontant')); if (!val('dLabel') || !m || m < 0) return 'Indique un nom et un montant.'; if (!val('dCpt')) return 'Choisis la banque.';
    const { averifier, note, fin, tous, ref, une, ...r } = p, f = +val('dTous'), k = val('dReste') === '' ? null : Math.min(480, Math.max(0, parseInt(val('dReste'), 10) || 0));
    if (f !== 1) { if (!/^\d{4}-\d{2}$/.test(val('dRef'))) return 'Indique le prochain mois, par exemple 2027-01.'; if (k !== null) return 'Le nombre de mensualités ne marche que pour une ligne mensuelle.'; r.ref = val('dRef'); if (f) r.tous = f; else { r.une = true; r.fin = r.ref; } }
    if (k !== null) r.fin = k === restantes(p, mois, vu) ? fin : moisDeFin(k, mois, vu);
    const u = sauver([[POSTES, p.id, { ...r, label: val('dLabel'), montant: m, jour: Math.min(31, Math.max(0, parseInt(val('dJour'), 10) || 0)) || null, cpt: val('dCpt'), mot: norm(val('dMot')) }]]);
    if (u) toast(averifier ? 'Ligne confirmée' : 'Ligne enregistrée', u);
  }, n ? null : [p.averifier ? 'Retirer' : 'Supprimer', () => { const u = sauver([[POSTES, p.id, null]]); if (u) toast(`« ${p.label} » supprimé`, u); }], p.averifier ? 'Confirmer' : 'Enregistrer');
  // Les mensualités n'ont pas de sens pour une dépense unique
  const l = $('dReste').parentElement, maj = () => { l.hidden = l.nextElementSibling.hidden = val('dTous') !== '1'; if (l.hidden) $('dReste').value = ''; }; $('dTous').onchange = maj; maj();
}
function ouvrirEnv(e) {
  const n = !e; e = e || { id: uid(), nom: '', budget: '', cats: [] }; const ailleurs = enveloppes().filter((x) => x.id !== e.id).flatMap((x) => x.cats);
  ouvrir(n ? 'Nouvelle enveloppe' : 'Modifier l\'enveloppe', `<div class="duo"><label>Nom<input id="dLabel" maxlength="40" value="${esc(e.nom)}"></label><label>Budget du mois (€)<input id="dMontant" inputmode="decimal" value="${saisi(e.budget)}"></label></div><h3>Catégories comprises</h3><div class="duo" style="gap:0 12px">${CATS.filter(([k]) => !['revenus', 'interne', 'aclasser'].includes(k)).map(([k, t]) => `<label class="c"><input type="checkbox" name="ec" value="${k}"${e.cats.includes(k) ? ' checked' : ''}${ailleurs.includes(k) ? ' disabled' : ''}>${t}</label>`).join('')}</div>`,
  () => {
    const m = nombre(val('dMontant')), cats = [...document.querySelectorAll('[name=ec]:checked')].map((x) => x.value); if (!val('dLabel') || m == null || m < 0 || !cats.length) return 'Indique un nom, un budget et au moins une catégorie.';
    const v = { id: e.id, nom: val('dLabel'), budget: m, cats }, l = enveloppes(); const u = sauver([metaA('enveloppes', n ? [...l, v] : l.map((x) => (x.id === e.id ? v : x)))]); if (u) toast('Enveloppe enregistrée', u);
  }, n ? null : ['Supprimer', () => { const u = sauver([metaA('enveloppes', enveloppes().filter((x) => x.id !== e.id))]); if (u) toast('Enveloppe supprimée', u); }]);
}
function ouvrirSolde(c) {
  ouvrir('Solde ' + COMPTES[c], `<label>Solde affiché par ta banque aujourd'hui (€)<input id="dMontant" inputmode="text" autocomplete="off" placeholder="ex. 250,40 ou -80" value=""></label><p class="note">Mets un signe moins si le compte est à découvert. Les dépenses notées ensuite seront déduites de ce montant.</p>`, () => {
    const m = nombre(val('dMontant')); if (m == null) return 'Indique un montant, par exemple 250,40.';
    const u = sauver([metaA('soldes', { ...soldes(), [c]: { montant: m, date: auj(), ts: Date.now(), origine: 'main' } })]); if (u) toast('Solde enregistré', u);
  });
}
async function importer(f) {
  if (!pret) { msg("Tes données ne sont pas encore chargées. Réessaie dans un instant."); return; }
  const o = await f.arrayBuffer(); let t = new TextDecoder().decode(o); if (t.includes(String.fromCharCode(65533))) t = new TextDecoder('windows-1252').decode(o);
  const r = lireReleve(t, regles());
  if (r.autre) { toast(`Ce fichier est celui de ton compte « ${r.autre} ». Choisis celui du compte de chèques.`); return; }
  if (!r.ops.length) { toast("Aucune opération reconnue dans ce fichier"); return; }
  const dates = r.ops.map((x) => x.dateBanque).sort();
  const resume = () => { const c = r.cpt || $('dCpt').value, x = comparer(r.ops, c, D[OPS]), s = r.solde && (!soldes()[c] || r.solde.date >= soldes()[c].date);
    $('dRes').innerHTML = `<div class="li"><b>Nouvelles</b><span class="m">${x.nouvelles.length}</span></div><div class="li"><b>Déjà connues, ignorées</b><span class="m">${x.deja}</span></div><div class="li"><b>Reliées à tes saisies</b><span class="m">${x.rapprochees.length}</span></div>${s ? `<div class="li"><b>Solde au ${jourCourt(r.solde.date)}</b><span class="m">${eur(r.solde.montant)}</span></div>` : ''}<p class="note">Exemple : ${esc(r.ops[0].label)}, ${eur(r.ops[0].montant)}, le ${jourCourt(r.ops[0].date)}.</p>${r.solde ? '' : '<p class="note">Ce fichier ne donne pas le solde du compte. Pense à le mettre à jour ensuite.</p>'}`; return { c, x, s }; };
  ouvrir('Importer ce relevé', `<p>${r.ops.length} opérations, du ${jourCourt(dates[0])} au ${jourCourt(dates[dates.length - 1])}.</p>${r.cpt ? `<p>Compte reconnu : ${COMPTES[r.cpt]}</p>` : `<label>Ce relevé vient de<select id="dCpt">${optCpt('hello')}</select></label>`}<div class="liste" id="dRes"></div>`, () => {
    const { c, x, s } = resume(), ts = Date.now(), a = x.nouvelles.map((op) => [OPS, op.id, { ...op, ts }]).concat(x.rapprochees.map((i) => [OPS, i, null]));
    if (s) a.push(metaA('soldes', { ...soldes(), [c]: { ...r.solde, ts, origine: 'csv' } }));
    const u = a.length && sauver(a); toast(x.nouvelles.length ? `${x.nouvelles.length} opérations importées` : 'Ce relevé était déjà à jour', u || null);
  }, null, 'Importer');
  resume(); if ($('dCpt')) $('dCpt').onchange = resume;
}
async function exporter(csv) {
  const q = (v) => { v = String(v ?? ''); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const data = csv ? '\ufeff' + [['date', 'libelle', 'categorie', 'banque', 'montant']].concat(Object.values(D[OPS]).sort((a, b) => a.date.localeCompare(b.date)).map((o) => [o.date, o.label, catNom(o.cat), COMPTES[o.cpt], saisi(o.montant)])).map((r) => r.map(q).join(';')).join('\n')
    : JSON.stringify({ app: 'mon-budget', schema: 1, ops: D[OPS], postes: D[POSTES], meta: { soldes: soldes(), enveloppes: enveloppes(), regles: regles() } }, null, 1);
  try { await telecharger(`mon-budget-${auj()}.${csv ? 'csv' : 'json'}`, data); } catch (e) { toast("Le téléchargement n'a pas abouti"); }
}
async function restaurer(f) {
  try {
    const j = JSON.parse(await f.text()); if (j.app !== 'mon-budget' || !j.ops || !j.postes || !j.meta) throw 0;
    const a = [...Object.entries(j.ops).map(([i, v]) => [OPS, i, v]), ...Object.entries(j.postes).map(([i, v]) => [POSTES, i, v]), ...['soldes', 'enveloppes', 'regles'].filter((k) => j.meta[k]).map((k) => metaA(k, j.meta[k]))];
    ouvrir('Reprendre cette sauvegarde', `<p>Elle contient ${Object.keys(j.ops).length} opérations et ${Object.keys(j.postes).length} lignes régulières. Les éléments déjà présents seront remplacés par ceux de la sauvegarde.</p>`, () => { const u = sauver(a); if (u) toast('Sauvegarde reprise', u); }, null, 'Reprendre');
  } catch (e) { toast("Ce fichier n'est pas une sauvegarde de Mon budget"); }
}

/* ---------- gestes ---------- */
const ACTIONS = {
  toutesCats() { toutesCats = true; rendreCats(); }, env: () => ouvrirEnv(), charge: () => ouvrirPoste(null, 'charge'), prevue: () => ouvrirPoste(null, 'charge', true),
  actu() { const m = aDeclarer(calcul()), u = m && sauver([metaA('actualisation', { ...meta('actualisation', {}), [m]: Date.now() })]); if (u) toast('Actualisation notée', u); }, revenu: () => ouvrirPoste(null, 'revenu'),
  moisPrec() { mois = plusMois(mois, -1); rendre(); }, moisSuiv() { mois = plusMois(mois, 1); rendre(); },
  trier() { const o = Object.values(D[OPS]).filter((x) => x.cat === 'aclasser').sort((a, b) => b.date.localeCompare(a.date))[0]; vue = 'mois'; mois = o.date.slice(0, 7); $('mCat').innerHTML = optCats('aclasser', true); rendre(); $('mOps').scrollIntoView(); },
  fichier: () => $('bFichier').click(), restaurer: () => $('bRestaure').click(), expJson: () => exporter(false), expCsv: () => exporter(true), deconnexion: () => signOutNow(),
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.a) ACTIONS[d.a](); else if (d.v) { vue = d.v; rendre(); scrollTo(0, 0); }
  else if (d.cat) { cat = d.cat; choisie = true; toutesCats = false; rendreCats(); } else if (d.cpt) { cpt = d.cpt; banqueChoisie = true; rendreCats(); }
  else if (d.op) ouvrirOp(D[OPS][d.op]); else if (d.poste) ouvrirPoste(D[POSTES][d.poste]); else if (d.solde) ouvrirSolde(d.solde);
  else if (d.env) ouvrirEnv(enveloppes().find((x) => x.id === d.env)); else if (d.filtre) { $('mCat').value = d.filtre; rendre(); $('mOps').scrollIntoView({ block: 'nearest' }); }
});
// Coché : l'argent était-il déjà parti au moment du dernier solde connu ? 1 = oui, sinon l'heure du geste.
document.addEventListener('change', (e) => {
  const i = e.target.dataset.coche; if (!i) return; const p = D[POSTES][i], m = auj().slice(0, 7), s = soldes()[p.cpt], rev = p.type === 'revenu';
  const poser = (v) => { const t = { ...(p.pointe || {}) }; if (v) t[m] = v; else delete t[m]; const u = sauver([[POSTES, i, { ...p, pointe: t }]]); if (u) toast(v ? `« ${p.label} » coché` : `« ${p.label} » décoché`, u); };
  if (!e.target.checked) return poser(0);
  if (!s || s.date.slice(0, 7) !== m) return poser(Date.now());
  if (p.jour) return poser(p.jour <= +s.date.slice(8) ? 1 : Date.now());
  ouvrir(`« ${p.label} »`, `<p>Ton dernier solde ${COMPTES[p.cpt]} est de ${eur(s.montant)}, le ${jourCourt(s.date)}. ${eur(p.montant)} ${rev ? 'y étaient-ils déjà arrivés' : 'en étaient-ils déjà partis'} ?</p><label class="c"><input type="radio" name="deja" value="1" checked style="width:22px;min-height:22px">Oui, c'était déjà passé</label><label class="c"><input type="radio" name="deja" value="" style="width:22px;min-height:22px">Non, ça vient de passer</label>`,
    () => poser(document.querySelector('[name=deja]:checked').value ? 1 : Date.now()));
  $('dlg').addEventListener('close', () => rendre(), { once: true });
});
$('sDate').onchange = () => { dateChoisie = $('sDate').value !== auj(); };
// La catégorie se choisit seule d'après le nom tapé (« Aldi » → Courses), sauf si on en a touché une
$('sLabel').oninput = () => { if (choisie) return; const c = classer(val('sLabel'), -1, '', regles()); if (c !== 'aclasser' && c !== 'interne' && c !== 'revenus' && c !== cat) { cat = c; rendreCats(); } };
$('mCherche').oninput = $('mCat').onchange = () => rendre();
$('bFichier').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) importer(f); };
$('bRestaure').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) restaurer(f); };
$('saisie').onsubmit = (e) => {
  e.preventDefault(); const m = nombre($('sMontant').value); if (!m) { toast('Indique un montant, par exemple 12,50'); $('sMontant').focus(); return; }
  const o = { id: uid(), date: $('sDate').value || auj(), label: val('sLabel'), montant: -Math.abs(m), cat, cpt, src: 'main', ts: Date.now() };
  const u = sauver([[OPS, o.id, o]]); if (!u) return;
  $('sMontant').value = ''; $('sLabel').value = ''; $('sPlus').open = false; choisie = false; dateChoisie = false; $('sDate').value = auj(); $('sMontant').blur(); toast(`${eur(-o.montant)} noté en ${catNom(o.cat)}`, u);
};
// Une nouvelle version recharge la page : on garde la dépense en cours de saisie
window.claude?.hot?.snapshot?.(() => ({ m: $('sMontant').value, l: $('sLabel').value, cat, cpt, vue }));
window.claude?.hot?.ready?.((d) => { if (!d || !('m' in d)) return; $('sMontant').value = d.m; $('sLabel').value = d.l; cat = d.cat; cpt = d.cpt; vue = d.vue; rendreCats(); rendre(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && pret) { rendre(); resumer(); } });

rendreCats(); $('sDate').value = auj();
startStore({
  collections: [OPS, POSTES, META],
  onUser(u) { $('login').hidden = !!u || !compteGoogle; if (compteGoogle) { $('bCompte').hidden = !u; $('bQui').textContent = u ? u.email : ''; } if (!u) { D = { [OPS]: {}, [POSTES]: {}, [META]: {} }; recu = {}; pret = false; dernierResume = ''; $('hReste').textContent = '–'; $('hCalc').hidden = true; } },
  onData(col, o, serveur) {
    for (const { c, i, v } of enCours.values()) if (c === col) { if (v) o[i] = v; else delete o[i]; }
    D[col] = o; if (serveur) recu[col] = true;
    if (!pret && [OPS, POSTES, META].every((c) => recu[c])) { pret = true; msg(''); rendre(); resumer(); } else rendre();
  },
  onError: msg,
});
$('loginBtn').onclick = () => signIn().catch(() => { $('loginBtn').textContent = 'Réessayer la connexion'; });
if (compteGoogle && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
