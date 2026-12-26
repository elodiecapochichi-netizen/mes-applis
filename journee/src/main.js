import { cle, plus, nomJour, euros, resumeAlcool, resumeCycle, resumeBudget, rangerTaches, resteAFaire, quand, horaire, nombre, PHASES } from './logic.js';
import { configuree, demarrer, connexion, deconnexion, jetonGoogle, natif } from './store.js';
import { appeler, adresseValide, MESSAGES } from './notion.js';
import { exemple } from './exemple.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const auj = () => cle(new Date());
const vide = () => ({ taches: {}, budget: null, cycle: null, alcool: {}, mails: null, reglages: {} });
let recu = new Set(); // sources déjà lues au moins une fois
let d = vide(), base = null, demo = false, demain = false, charge = false, erreurs = [];

const dateVue = () => (demain ? plus(auj(), 1) : auj());
function message(t) { $('msg').textContent = t || ''; $('msg').hidden = !t; }

function rendre() {
  const a = auj(), n = nomJour(a);
  $('jour').textContent = n.jour; [$('quantieme').textContent, $('mois').textContent] = n.date.split(' ');
  $('apercu').hidden = !demo;
  rendreCases(a); rendreTaches(); rendreBudget(a); alimenterWidget();
}

// Appli Android : le widget reçoit les dernières données, puis se met à jour seul. De l'alcool, il ne reçoit que bu ou non.
let envoi = 0;
function alimenterWidget() {
  clearTimeout(envoi);
  if (!natif || demo || !base || recu.size < 5) return; // jamais de données partielles
  envoi = setTimeout(() => {
    if (!base) return;
    const t = d.taches, jours = Object.fromEntries([auj(), plus(auj(), 1)].filter((k) => t[k]).map((k) => [k, { notion: t[k].notion || null, agenda: t[k].agenda || null }]));
    const alcool = Object.fromEntries(Object.entries(d.alcool).filter(([, x]) => x.drank != null).map(([k, x]) => [k, x.drank]));
    natif.donnees(JSON.stringify({ session: { ...base.session(), passerelle: d.reglages.passerelle || '' }, etat: { budget: d.budget, cycle: d.cycle, alcool, jours, mails: d.mails ? d.mails.length : null } }));
  }, 600);
}

const jours = (n) => n + ' jour' + (n > 1 ? 's' : '');
const rien = (nom, texte) => nom + '<span class="rien">' + esc(texte) + '</span>';
const fort = (t) => '<strong' + (t.length > 7 ? ' class="long"' : '') + '>' + esc(t) + '</strong>';
// Arc de cercle : de et a vont de 0 à 1 sur l'étendue de la jauge (en degrés, 0 = en haut).
function arc(r, de, a, couleur, ep, debut = 0, etendue = 360, bout = 'butt') {
  const pt = (t) => { const x = ((debut + etendue * t - 90) * Math.PI) / 180; return (50 + r * Math.cos(x)).toFixed(2) + ' ' + (50 + r * Math.sin(x)).toFixed(2); };
  const m = (de + a) / 2; // passe par le milieu : un anneau complet reste dessinable
  return '<path d="M' + pt(de) + 'A' + r + ' ' + r + ' 0 0 1 ' + pt(m) + 'A' + r + ' ' + r + ' 0 0 1 ' + pt(a) + '" fill="none" stroke="' + couleur + '" stroke-width="' + ep + '" stroke-linecap="' + bout + '"/>';
}
const bille = (r, t, debut = 0, etendue = 360) => { const x = ((debut + etendue * t - 90) * Math.PI) / 180, cx = 50 + r * Math.cos(x), cy = 50 + r * Math.sin(x); return '<circle cx="' + cx + '" cy="' + cy + '" r="8.5" fill="#fff" stroke="#00000026"/><circle cx="' + (cx - 2.5) + '" cy="' + (cy - 3) + '" r="3" fill="#dfe5f7"/>'; };
const COULEURS = { regles: '#ee3358', folliculaire: '#b9cbff', ovulation: '#141c4d', luteale: '#ffbf1f' };

// Le montant reste masqué : la jauge suffit d'un coup d'œil, l'œil l'affiche quelques secondes.
const OEIL = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
let montre = false, minuteur = 0;
function montrer(v) {
  montre = v; clearTimeout(minuteur);
  if (v) minuteur = setTimeout(() => montrer(false), 10000);
  rendreCaseBudget(resumeBudget(d.budget, auj()));
}
function rendreCaseBudget(b) {
  const utile = b && !b.perime;
  $('oeil').hidden = !utile;
  if (!utile) { $('tBudget').innerHTML = 'Budget<span>' + (b ? 'Nouveau mois à ouvrir' : d.budget ? 'Solde à renseigner' : 'Pas encore de données') + '</span>'; return; }
  const g = (x, k) => arc(42, 0, x, k, 13, -110, 220, 'round'), moins = b.reste < 0;
  $('tBudget').innerHTML = '<span class="graphe jauge"><svg viewBox="0 1 100 68" aria-hidden="true">' + g(1, 'var(--piste)') + (moins ? g(1, 'var(--jRouge)') : b.part ? g(b.part, 'var(--jBudget)') : '') + '</svg></span>'
    + (montre ? '<span><b' + (moins ? ' class="negatif"' : '') + '>' + esc(euros(b.reste)) + '</b> ' + (moins ? 'de dépassement' : 'restants') + '<br>' + esc([b.part ? euros(b.depense) + ' dépensés' : '', b.manque ? 'sans ' + b.manque : ''].filter(Boolean).join(', ')) + '</span>' : 'Budget')
    + (b.alertes.some((x) => x.niveau === 'urgent') ? '<i class="point" role="img" aria-label="Alerte à lire"></i>' : '');
  $('oeil').innerHTML = OEIL + (montre ? '<path d="M4 4l16 16"/>' : '') + '</svg>';
  $('oeil').setAttribute('aria-label', 'Afficher le montant'); $('oeil').setAttribute('aria-pressed', montre);
}
$('oeil').onclick = () => montrer(!montre);

function rendreCases(a) {
  const b = resumeBudget(d.budget, a), al = resumeAlcool(d.alcool, a), c = resumeCycle(d.cycle, a);
  rendreCaseBudget(b);
  if (!c) $('tCycle').innerHTML = rien('Cycle', d.cycle && d.cycle.dernierDebut ? 'À mettre à jour' : 'Pas encore de données');
  else {
    let t = 0; const total = c.bande ? c.bande.reduce((x, [, n]) => x + n, 0) : 0;
    const anneau = c.bande ? c.bande.map(([p, n]) => (p === 'ovulation' ? arc(41, t / total + 0.004, (t + n) / total - 0.004, '#aebbff', 14) : '') + arc(41, t / total + 0.01, (t += n) / total - 0.01, COULEURS[p], p === 'ovulation' ? 10 : 12)).join('') : arc(41, 0, 0.9999, 'var(--piste)', 12) + arc(41, 0, c.position * 0.9999, COULEURS.regles, 12);
    $('tCycle').innerHTML = 'Cycle, jour ' + c.jour + '<div class="graphe"><svg viewBox="0 0 100 100" aria-hidden="true">' + anneau + bille(41, c.position) + '</svg><div>'
      + (c.avant === 0 ? fort('Jour J') + '<span>règles prévues</span>' : fort(Math.abs(c.avant) + ' j') + '<span>' + (c.avant > 0 ? 'avant règles' : 'de retard') + '</span>') + '</div></div>'
      + '<span>' + (c.phase ? '<strong class="long">' + esc(PHASES[c.phase].replace('Phase f', 'F').replace('Phase l', 'L')) + '</strong><br>' + (['folliculaire', 'ovulation', 'luteale'].includes(c.phase) ? 'phase estimée' : '') : '') + '</span>';
  }
  if (al.vide) $('tAlcool').innerHTML = '<span class="pleine">Alcool</span><span class="pleine">Pas encore de données</span>';
  else {
    const std = al.semaine.standard ? '. Sur 7 jours : ' + nombre(al.semaine.standard) + ' verres standard' : '';
    $('tAlcool').innerHTML = '<span>Alcool' + fort(' ' + jours(al.serie)).replace('<strong', '<br><strong') + '<br>sans alcool</span>'
      + '<span class="semaine">' + al.sept.map((x) => '<span><i class="' + (x.bu === null ? 'vide' : x.bu ? 'avec' : 'sans') + '" role="img" aria-label="' + x.jour + ' : ' + (x.bu === null ? 'non noté' : x.bu ? 'avec alcool' : 'sans alcool') + '"></i>' + x.jour[0].toUpperCase() + '</span>').join('') + '</span>'
      + '<span class="pleine">Aujourd’hui : ' + esc(al.aujourdhui === null ? 'pas encore noté' : al.aujourdhui ? al.boissons.join(', ') || 'quantités à préciser' : 'rien bu') + esc(std) + '</span>';
  }
  const jour = d.taches[a] || {}, relie = demo || !!d.reglages.passerelle, r = rangerTaches((jour.notion && jour.notion.lignes) || []);
  const suivant = (jour.agenda || []).filter((x) => !x.journee && x.debut > Date.now())[0], encours = (jour.agenda || []).find((x) => x.journee || x.fin > Date.now());
  const ev = suivant || encours;
  $('cRdv').innerHTML = !relie ? rien('Agenda', 'À relier dans Réglages') : !jour.agenda ? rien('Agenda', charge ? 'Chargement…' : 'Indisponible') : !ev ? rien('Agenda', 'Plus rien de prévu') : (suivant ? 'Prochain rendez-vous' : 'En ce moment') + fort(horaire(ev, a)) + '<span class="titre">' + esc(ev.titre) + '</span>';
  $('cTaches').innerHTML = '<div class="graphe petit"><svg viewBox="0 0 100 100" aria-hidden="true">' + arc(42, 0, 0.9999, 'var(--piste)', 13) + (r.faites ? arc(42, 0, (r.faites / r.total) * 0.9999, 'var(--jTaches)', 13, 0, 360, 'round') : '') + '</svg><div><strong>' + (r.total ? r.total - r.faites : '–') + '</strong></div></div><span>à faire</span>';
  $('cRdv').href = relie ? 'https://calendar.google.com/calendar/r/day/' + a.split('-').map(Number).join('/') : '#reglages';
  $('cTaches').href = relie ? lienSur(jour.notion && jour.notion.lien, NOTION) || 'https://www.notion.so/' : '#reglages';
  $('cMails').innerHTML = '<div class="graphe petit"><svg viewBox="0 0 100 100" aria-hidden="true"><rect x="8" y="22" width="84" height="60" rx="14" fill="#fff"/><path d="M13 32l37 28 37-28" fill="none" stroke="#a06be0" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg></div><span><b>' + (d.mails ? d.mails.length : '–') + '</b> mail' + (d.mails && d.mails.length < 2 ? '' : 's') + '</span>';
}

const ligne = (l) => {
  const marge = l.niveau && !l.rouge ? ' style="padding-left:' + Math.min(l.niveau, 3) * 26 + 'px"' : '';
  if (l.type !== 'tache') return '<li' + marge + '><span class="txt ' + (l.type === 'titre' ? 'titre' : '') + '">' + esc(l.texte) + '</span></li>';
  return '<li class="' + (l.faite ? 'faite' : '') + '"' + marge + '><label><input type="checkbox" data-id="' + esc(l.id) + '"' + (l.faite ? ' checked' : '') + '><span>' + esc(l.texte) + '</span></label></li>';
};

const NOTION = /^https:\/\/(www\.|app\.)?notion\.(so|com)\//;
const lienSur = (u, motif) => (u && motif.test(u) ? u : '');
function rendreTaches() {
  $('bAuj').setAttribute('aria-pressed', !demain); $('bDem').setAttribute('aria-pressed', demain);
  const date = dateVue(), t = d.taches[date] || {}, n = t.notion, relie = demo || !!d.reglages.passerelle, mails = demain ? [] : d.mails || [];
  $('actualiser').hidden = demo || !relie; $('actualiser').disabled = charge; $('actualiser').textContent = charge ? 'Actualisation…' : 'Actualiser';
  const lien = lienSur(n && n.lien, NOTION);
  $('lienNotion').hidden = !lien; if (lien) $('lienNotion').href = lien;
  if (!relie) { $('liste').innerHTML = ''; $('etat').textContent = 'Ton agenda, ta to-do Notion et tes mails ne sont pas encore reliés. L’adresse se colle dans Réglages, en bas.'; return; }
  const r = rangerTaches((n && n.lignes) || []), agenda = t.agenda || [];
  const bilan = [resteAFaire(r), agenda.length ? agenda.length + ' rendez-vous' : '', mails.length ? mails.length + ' mail' + (mails.length > 1 ? 's' : '') + ' à traiter' : ''].filter(Boolean).join(', ');
  $('etat').textContent = [bilan || (charge ? 'Chargement…' : erreurs.length ? '' : 'Rien de prévu.'), ...erreurs].filter(Boolean).join('. ').replace(/\.\. /g, '. ');
  const groupe = (nom, id, titre, corps) => (corps ? '<section class="bloc ' + nom + '" id="' + id + '"><h3>' + titre + '</h3><ul class="lignes">' + corps + '</ul></section>' : '');
  $('liste').innerHTML = (r.priorites.length ? '<section class="bloc prio"><h3>' + (r.priorites.length > 1 ? r.priorites.length + ' priorités' : 'Priorité') + '</h3><ul class="lignes">' + r.priorites.map(ligne).join('') + '</ul></section>' : '')
    + groupe('agenda', 'gAgenda', 'Agenda', agenda.map((x) => '<li class="' + (!demain && x.fin < Date.now() ? 'passe' : '') + '"><a class="rdv" target="_blank" rel="noopener" href="https://calendar.google.com/calendar/r/day/' + date.split('-').map(Number).join('/') + '"><time>' + esc(horaire(x, date)) + '</time><span>' + esc(x.titre) + (x.lieu ? '<small>' + esc(x.lieu) + '</small>' : '') + '</span></a></li>').join(''))
    + groupe('notion', 'gNotion', 'Notion', r.autres.map(ligne).join('') || (n && !n.trouvee ? '<li><span class="txt">Pas de page « To-do » pour ' + (demain ? 'demain' : 'aujourd’hui') + '.</span></li>' : ''))
    + groupe('b-mails', 'gMails', 'Mails à traiter', mails.map((x) => '<li><a class="mail" target="_blank" rel="noopener" href="' + esc(lienSur(x.lien, /^https:\/\/mail\.google\.com\//) || 'https://mail.google.com/') + '"><span>' + esc(x.sujet) + '<small>' + esc(x.de) + (x.suivi ? ', suivi' : '') + '</small></span></a></li>').join(''));
}

function rendreBudget(a) {
  const b = resumeBudget(d.budget, a);
  $('budget').hidden = !b || (!b.aVenir.length && !b.alertes.length);
  if ($('budget').hidden) return;
  $('budgetListe').innerHTML = b.alertes.map((x) => '<p class="alerte ' + (x.niveau === 'urgent' ? 'urgent' : '') + '">' + esc(x.texte) + '</p>').join('')
    + b.aVenir.map((x) => '<div class="dep"><span>' + esc(x.libelle) + '<small>' + esc(quand(x.date, a)) + '</small></span><b>' + esc(euros(x.montant)) + '</b></div>').join('');
}

const NOMS = { notion: 'Notion', agenda: 'L’agenda', mails: 'Les mails' };
async function actualiser() {
  if (demo || !base || !d.reglages.passerelle || charge) return;
  const b = base; charge = true; erreurs = []; rendreTaches();
  try {
    const r = await appeler(d.reglages.passerelle, { action: 'lire', jeton: await b.jeton(), dates: [auj(), plus(auj(), 1)] });
    if (b !== base) return; // déconnexion ou changement de compte entre-temps
    erreurs = Object.entries(r.erreurs || {}).map(([k, v]) => MESSAGES[v] || (NOMS[k] || k) + ' : lecture impossible pour le moment.');
    if (r.mails) d.mails = r.mails; // jamais recopiés dans le stockage de l'appli
    for (const j of r.jours) {
      const avant = d.taches[j.date] || {}; // une source en panne garde sa dernière version connue
      const t = { notion: j.notion || avant.notion || null, agenda: j.agenda || avant.agenda || null, majLe: Date.now() };
      d.taches[j.date] = t; b.garderTaches(j.date, t).catch(() => {}); // copie pour l'affichage hors ligne
    }
  } catch (e) { erreurs = [e.message]; } finally { charge = false; rendre(); }
}

$('liste').onchange = async (ev) => {
  const id = ev.target.dataset.id, date = dateVue(), b = base, faite = ev.target.checked;
  const poser = (v) => { const t = d.taches[date]; if (!t || !t.notion) return; d.taches[date] = { ...t, notion: { ...t.notion, lignes: t.notion.lignes.map((l) => (l.id === id ? { ...l, faite: v } : l)) } }; rendre(); };
  poser(faite); message('');
  $('liste').querySelector('[data-id="' + CSS.escape(id) + '"]')?.focus();
  if (demo) return;
  try {
    await appeler(d.reglages.passerelle, { action: 'cocher', jeton: await b.jeton(), id, faite });
    if (b === base) b.garderTaches(date, d.taches[date]).catch(() => {});
  } catch (e) { if (b === base) { poser(!faite); message('Cette tâche n’a pas pu être modifiée dans Notion. ' + e.message); } }
};
const vue = (v) => { demain = v; rendreTaches(); };
$('bAuj').onclick = () => vue(false); $('bDem').onclick = () => vue(true);
$('actualiser').onclick = actualiser;

$('fNotion').onsubmit = async (ev) => {
  ev.preventDefault();
  const u = $('url').value.trim();
  if (!base) { $('urlEtat').textContent = 'Connecte-toi d’abord.'; return; }
  if (u && !adresseValide(u)) { $('urlEtat').textContent = 'Cette adresse doit commencer par https://script.google.com/macros/s/ et finir par /exec.'; return; }
  try { await base.reglages({ passerelle: u }); $('urlEtat').textContent = 'Enregistré.'; } catch (e) { $('urlEtat').textContent = 'L’enregistrement a échoué.'; }
};
$('entrer').onclick = () => connexion().catch(() => { $('loginTxt').textContent = 'La connexion n’a pas abouti. Réessaie.'; });
$('sortir').onclick = () => deconnexion();
$('voir').onclick = apercu;
function apercu() { demo = true; d = { ...vide(), ...exemple(auj()) }; $('login').hidden = true; $('reglages').hidden = true; rendre(); }

// Chaque case ouvre son appli. Mon budget peut ne pas être encore en ligne : on le dit plutôt que d'ouvrir une page d'erreur.
document.querySelector('.panneau').addEventListener('click', async (ev) => {
  const l = ev.target.closest('a'); if (!l) return;
  if (l.getAttribute('href') === '#reglages') { ev.preventDefault(); $('reglages').open = true; $('reglages').scrollIntoView(); return; }
  if (l.id !== 'tBudget') return;
  ev.preventDefault();
  const absente = window.__APERCU__ || await fetch(l.href, { method: 'HEAD' }).then((r) => r.status === 404, () => false);
  if (absente) message('Mon budget n’est pas encore en ligne. Cette case l’ouvrira dès qu’il le sera.'); else location.href = l.href;
});
if (window.__APERCU__) for (const id of ['tCycle', 'tAlcool']) { // l'aperçu est hébergé ailleurs que les applis
  $(id).href = new URL($(id).getAttribute('href'), 'https://elodiecapochichi-netizen.github.io/mes-applis/journee/'); $(id).target = '_blank'; $(id).rel = 'noopener';
}

let jourAffiche = auj();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { montrer(false); $('budget').open = false; return; }
  if (auj() !== jourAffiche) { jourAffiche = auj(); demain = false; }
  rendre(); actualiser();
});

// Page ouverte dans le navigateur par l'appli Android, le temps de choisir son compte Google.
function connexionPourAppli(etat, paquet) {
  demarrer(null); $('login').hidden = false; $('voir').hidden = true;
  $('loginTxt').textContent = 'Choisis le même compte Google que tes autres applis. Tu reviendras ensuite dans l’appli.';
  $('entrer').onclick = async () => {
    try {
      const retour = 'intent://connexion?etat=' + etat + '&jeton=' + encodeURIComponent(await jetonGoogle()) + '#Intent;scheme=majournee;package=' + paquet + ';end';
      $('loginTxt').textContent = 'C’est bon. Touche le bouton pour revenir dans l’appli.';
      $('entrer').textContent = 'Revenir dans Ma journée'; $('entrer').onclick = () => { location.href = retour; };
      location.href = retour;
    } catch (e) { $('loginTxt').textContent = 'La connexion n’a pas abouti. Réessaie.'; }
  };
}

rendre();
const params = new URLSearchParams(location.search), etatAppli = params.get('appli') || '';
if (!natif && /^[\w-]{32}$/.test(etatAppli)) connexionPourAppli(etatAppli, params.get('paquet') === 'app.majournee.essai' ? 'app.majournee.essai' : 'app.majournee');
else if (params.has('apercu') || window.__APERCU__) apercu();
else if (!configuree) { $('login').hidden = false; $('entrer').hidden = true; $('loginTxt').textContent = 'L’appli n’est pas encore reliée à ton stockage. Tu peux déjà voir à quoi elle ressemble.'; }
else demarrer({
  utilisateur(u, b) { base = b; demo = false; recu = new Set(); d = vide(); erreurs = []; $('login').hidden = !!u; $('sortir').hidden = !u; $('reglages').hidden = false; $('qui').textContent = u ? 'Connectée avec ' + u.email : ''; rendre(); },
  alcool(o) { recu.add('alcool'); d.alcool = o; if (!demo) rendre(); },
  budget(o) { recu.add('budget'); d.budget = o; if (!demo) rendre(); },
  cycle(o) { recu.add('cycle'); d.cycle = o; if (!demo) rendre(); },
  taches(o) { recu.add('to-do'); if (demo) return; d.taches = charge ? { ...o, ...d.taches } : { ...d.taches, ...o }; rendre(); },
  reglages(o) { recu.add('réglages'); const avant = d.reglages.passerelle; d.reglages = o; $('url').value = o.passerelle || ''; rendre(); if (o.passerelle && o.passerelle !== avant) actualiser(); },
  erreurConnexion() { $('loginTxt').textContent = 'La connexion n’a pas abouti. Réessaie.'; },
  erreur(nom) { message('Impossible de charger une partie de tes données (' + nom + ').'); },
});
if ('serviceWorker' in navigator && !window.__APERCU__) navigator.serviceWorker.register('sw.js').catch(() => {});
