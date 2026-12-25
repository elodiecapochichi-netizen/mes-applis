import { cle, plus, nomJour, euros, resumeAlcool, resumeCycle, resumeBudget, rangerTaches, resteAFaire, quand, horaire, nombre, PHASES } from './logic.js';
import { configuree, demarrer, connexion, deconnexion } from './store.js';
import { appeler, adresseValide, MESSAGES } from './notion.js';
import { exemple } from './exemple.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const auj = () => cle(new Date());
const vide = () => ({ taches: {}, budget: null, cycle: null, alcool: {}, mails: null, reglages: {} });
let d = vide(), base = null, demo = false, demain = false, charge = false, erreurs = [];

const dateVue = () => (demain ? plus(auj(), 1) : auj());
function message(t) { $('msg').textContent = t || ''; $('msg').hidden = !t; }

function rendre() {
  const a = auj(), n = nomJour(a);
  $('jour').textContent = n.jour; $('date').textContent = n.date;
  $('apercu').hidden = !demo;
  rendreTuiles(a); rendreTaches(); rendreAlcool(a); rendreBudget(a);
}

function rendreTuiles(a) {
  const tuile = (id, nom, gros, petit) => { $(id).innerHTML = '<svg class="objet" viewBox="0 0 48 48" aria-hidden="true">' + DEGRADES + OBJETS[id] + '</svg>' + nom + (gros ? '<strong' + (gros.length > 8 ? ' class="long"' : '') + '>' + esc(gros) + '</strong>' : '') + '<span class="' + (gros ? '' : 'rien') + '">' + esc(petit) + '</span>'; };
  const b = resumeBudget(d.budget, a), al = resumeAlcool(d.alcool, a);
  if (!b) tuile('tBudget', 'Budget', '', d.budget ? 'Solde à renseigner' : 'Pas encore de données');
  else if (b.perime) tuile('tBudget', 'Budget', '', 'Nouveau mois à ouvrir');
  else tuile('tBudget', 'Budget', euros(b.reste), b.manque ? 'sans ' + b.manque : b.reste < 0 ? 'dépassement' : 'reste ce mois');
  if (al.vide) tuile('tAlcool', 'Alcool', '', 'Pas encore de données');
  else if (al.aujourdhui) tuile('tAlcool', 'Alcool', '', al.boissons.join(', ') || 'Tu as bu aujourd’hui');
  else tuile('tAlcool', 'Alcool', jours(al.serie), 'sans alcool');
  rendreCycle(resumeCycle(d.cycle, a));
}

// Petits objets en relief : pièce de monnaie et verre.
const OBJETS = {
  tBudget: '<circle cx="24" cy="27" r="18" fill="#a86a00"/><circle cx="24" cy="23" r="18" fill="url(#or)"/><circle cx="24" cy="23" r="13" fill="none" stroke="#b87a08" stroke-width="2"/><path d="M29 17.500a7 7 0 1 0 0 11M16.500 21.500h9M16.500 25h8" fill="none" stroke="#8a5600" stroke-width="2.600" stroke-linecap="round"/><ellipse cx="17" cy="13" rx="6" ry="3" fill="#fff" opacity=".7" transform="rotate(-35 17 13)"/>',
  tAlcool: '<path d="M13 5h22c2 12-2 20-11 20S11 17 13 5Z" fill="#fff" opacity=".6"/><path d="M12.700 12h22.600c-.300 8-4.300 12-11.300 12s-11-4-11.300-12Z" fill="url(#vin)"/><path d="M24 25v13" stroke="#fff" stroke-width="3.500"/><ellipse cx="24" cy="40" rx="10" ry="3.500" fill="#fff"/><path d="M16 8c-.500 6 .500 10 3 13" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round" opacity=".85"/>',
};
const DEGRADES = '<defs><radialGradient id="or" cx=".35" cy=".25"><stop stop-color="#fff3b8"/><stop offset=".5" stop-color="#ffd23f"/><stop offset="1" stop-color="#eda212"/></radialGradient><linearGradient id="vin" x2="1" y2="1"><stop stop-color="#e8386a"/><stop offset="1" stop-color="#8f0f3a"/></linearGradient></defs>';

const jours = (n) => n + ' jour' + (n > 1 ? 's' : '');
function rendreCycle(c) {
  if (!c) { $('tCycle').innerHTML = 'Cycle<span class="rien">' + (d.cycle && d.cycle.dernierDebut ? 'À mettre à jour' : 'Pas encore de données') + '</span>'; return; }
  const estimee = c.phase === 'folliculaire' || c.phase === 'ovulation' || c.phase === 'luteale';
  $('tCycle').innerHTML = '<div class="duo"><div>Cycle, jour ' + c.jour + '<strong>' + esc(c.phase ? PHASES[c.phase] : 'Jour ' + c.jour) + '</strong><span>' + (estimee ? 'phase estimée' : '') + '</span></div>'
    + '<div>' + (c.avant < 0 ? 'Règles attendues' : 'Prochaines règles') + '<strong>' + (c.avant > 0 ? 'dans ' + c.avant + ' j' : c.avant === 0 ? 'aujourd’hui' : 'il y a ' + -c.avant + ' j') + '</strong></div></div>'
    + (c.bande ? '<div class="bande" aria-hidden="true">' + c.bande.map(([p, n]) => '<i class="' + p + '" style="flex:' + n + '"></i>').join('') + '<b style="left:' + c.position * 100 + '%"></b></div>' : '');
}

const ligne = (l) => {
  const marge = l.niveau && !l.rouge ? ' style="padding-left:' + Math.min(l.niveau, 3) * 26 + 'px"' : '';
  if (l.type !== 'tache') return '<li' + marge + '><span class="txt ' + (l.type === 'titre' ? 'titre' : '') + '">' + esc(l.texte) + '</span></li>';
  return '<li class="' + (l.faite ? 'faite' : '') + '"' + marge + '><label><input type="checkbox" data-id="' + esc(l.id) + '"' + (l.faite ? ' checked' : '') + '><span>' + esc(l.texte) + '</span></label></li>';
};

const lienSur = (u, motif) => (u && motif.test(u) ? u : '');
function rendreTaches() {
  $('bAuj').setAttribute('aria-pressed', !demain); $('bDem').setAttribute('aria-pressed', demain);
  const date = dateVue(), t = d.taches[date] || {}, n = t.notion, relie = demo || !!d.reglages.passerelle, mails = demain ? [] : d.mails || [];
  $('actualiser').hidden = demo || !relie; $('actualiser').disabled = charge; $('actualiser').textContent = charge ? 'Actualisation…' : 'Actualiser';
  const lien = lienSur(n && n.lien, /^https:\/\/(www\.|app\.)?notion\.(so|com)\//);
  $('lienNotion').hidden = !lien; if (lien) $('lienNotion').href = lien;
  if (!relie) { $('liste').innerHTML = ''; $('etat').textContent = 'Ton agenda, ta to-do Notion et tes mails ne sont pas encore reliés. L’adresse se colle dans Réglages, en bas.'; return; }
  const r = rangerTaches((n && n.lignes) || []), agenda = t.agenda || [];
  const bilan = [resteAFaire(r), agenda.length ? agenda.length + ' rendez-vous' : '', mails.length ? mails.length + ' mail' + (mails.length > 1 ? 's' : '') + ' à traiter' : ''].filter(Boolean).join(', ');
  $('etat').textContent = [bilan || (charge ? 'Chargement…' : erreurs.length ? '' : 'Rien de prévu.'), ...erreurs].filter(Boolean).join('. ').replace(/\.\. /g, '. ');
  const groupe = (nom, titre, corps) => (corps ? '<h3 class="g ' + nom + '">' + titre + '</h3><ul class="lignes">' + corps + '</ul>' : '');
  $('liste').innerHTML = (r.priorites.length ? '<div class="prio"><h3>' + (r.priorites.length > 1 ? r.priorites.length + ' priorités' : 'Priorité') + '</h3><ul class="lignes">' + r.priorites.map(ligne).join('') + '</ul></div>' : '')
    + groupe('agenda', 'Agenda', agenda.map((x) => '<li class="' + (!demain && x.fin < Date.now() ? 'passe' : '') + '"><a class="rdv" target="_blank" rel="noopener" href="https://calendar.google.com/calendar/r/day/' + date.split('-').map(Number).join('/') + '"><time>' + esc(horaire(x, date)) + '</time><span>' + esc(x.titre) + (x.lieu ? '<small>' + esc(x.lieu) + '</small>' : '') + '</span></a></li>').join(''))
    + groupe('notion', 'Notion', r.autres.map(ligne).join('') || (n && !n.trouvee ? '<li><span class="txt">Pas de page « To-do » pour ' + (demain ? 'demain' : 'aujourd’hui') + '.</span></li>' : ''))
    + groupe('mails', 'Mails à traiter', mails.map((x) => '<li><a class="mail" target="_blank" rel="noopener" href="' + esc(lienSur(x.lien, /^https:\/\/mail\.google\.com\//) || 'https://mail.google.com/') + '"><span>' + esc(x.sujet) + '<small>' + esc(x.de) + (x.suivi ? ', suivi' : '') + '</small></span></a></li>').join(''));
}

/** Lecture seule : la consommation se note dans l'appli Suivi alcool. */
function rendreAlcool(a) {
  const r = resumeAlcool(d.alcool, a);
  $('alcool').hidden = r.vide;
  if (r.vide) return;
  const rang = (nom, val) => '<div class="dep"><span>' + nom + '</span><b>' + esc(val) + '</b></div>', s = r.semaine;
  $('alcoolListe').innerHTML = rang('Aujourd’hui', r.aujourdhui === null ? 'pas encore noté' : r.aujourdhui ? r.boissons.join(', ') || 'quantités à préciser' : 'rien bu')
    + rang('7 derniers jours', s.avec ? jours(s.avec) + ' avec alcool' : 'aucun jour avec alcool')
    + (s.standard ? rang('Verres standard sur 7 jours', nombre(s.standard)) : '')
    + '<p class="pied"><a href="../">Ouvrir Suivi alcool</a></p>';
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
  } catch (e) { erreurs = [e.message]; } finally { charge = false; rendreTaches(); }
}

$('liste').onchange = async (ev) => {
  const id = ev.target.dataset.id, date = dateVue(), b = base, faite = ev.target.checked;
  const poser = (v) => { const t = d.taches[date]; if (!t || !t.notion) return; d.taches[date] = { ...t, notion: { ...t.notion, lignes: t.notion.lignes.map((l) => (l.id === id ? { ...l, faite: v } : l)) } }; rendreTaches(); };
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
function apercu() { demo = true; $('palettes').hidden = false; d = { ...vide(), ...exemple(auj()) }; $('login').hidden = true; $('reglages').hidden = true; rendre(); }

document.addEventListener('click', (ev) => {
  if (demo && ev.target.closest('a[href^="../"]')) { ev.preventDefault(); message('Dans la vraie appli, ce bouton ouvre l’appli concernée.'); scrollTo(0, 0); }
});

$('palettes').onclick = (ev) => { // comparaison des styles, en aperçu seulement
  const b = ev.target.closest('button'); if (!b) return;
  document.documentElement.dataset.palette = b.dataset.p;
  for (const x of $('palettes').children) x.setAttribute('aria-pressed', x === b);
};

let jourAffiche = auj();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (auj() !== jourAffiche) { jourAffiche = auj(); demain = false; }
  rendre(); actualiser();
});

rendre();
if (new URLSearchParams(location.search).has('apercu') || window.__APERCU__) apercu();
else if (!configuree) { $('login').hidden = false; $('entrer').hidden = true; $('loginTxt').textContent = 'L’appli n’est pas encore reliée à ton stockage. Tu peux déjà voir à quoi elle ressemble.'; }
else demarrer({
  utilisateur(u, b) { base = b; demo = false; d = vide(); erreurs = []; $('login').hidden = !!u; $('sortir').hidden = !u; $('reglages').hidden = false; $('qui').textContent = u ? 'Connectée avec ' + u.email : ''; rendre(); },
  alcool(o) { d.alcool = o; if (!demo) rendre(); },
  budget(o) { d.budget = o; if (!demo) rendre(); },
  cycle(o) { d.cycle = o; if (!demo) rendre(); },
  taches(o) { if (demo || charge) return; d.taches = { ...d.taches, ...o }; rendreTaches(); },
  reglages(o) { const avant = d.reglages.passerelle; d.reglages = o; $('url').value = o.passerelle || ''; rendreTaches(); if (o.passerelle && o.passerelle !== avant) actualiser(); },
  erreur(nom) { message('Impossible de charger une partie de tes données (' + nom + ').'); },
});
if ('serviceWorker' in navigator && !window.__APERCU__) navigator.serviceWorker.register('sw.js').catch(() => {});
