import { cle, plus, nomJour, euros, resumeAlcool, resumeCycle, resumeBudget, rangerTaches, resteAFaire, quand } from './logic.js';
import { configuree, demarrer, connexion, deconnexion } from './store.js';
import { appeler, adresseValide } from './notion.js';
import { exemple } from './exemple.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const auj = () => cle(new Date());
const vide = () => ({ taches: {}, budget: null, cycle: null, alcool: {}, reglages: {}, alcoolLu: false });
let d = vide(), base = null, demo = false, demain = false, charge = false, erreurNotion = '';

const dateVue = () => (demain ? plus(auj(), 1) : auj());
function message(t) { $('msg').textContent = t || ''; $('msg').hidden = !t; }

function rendre() {
  const a = auj(), n = nomJour(a);
  $('jour').textContent = n.jour; $('date').textContent = n.date;
  $('apercu').hidden = !demo;
  rendreTuiles(a); rendreTaches(); rendreAlcool(a); rendreBudget(a);
}

function rendreTuiles(a) {
  const tuile = (id, nom, gros, petit) => { $(id).innerHTML = nom + (gros ? '<strong' + (gros.length > 7 ? ' class="long"' : '') + '>' + esc(gros) + '</strong>' : '') + '<span class="' + (gros ? '' : 'rien') + '">' + esc(petit) + '</span>'; };
  const b = resumeBudget(d.budget, a), c = resumeCycle(d.cycle, a), al = resumeAlcool(d.alcool, a);
  if (!b) tuile('tBudget', 'Budget', '', d.budget ? 'Solde à renseigner' : 'Pas encore de données');
  else if (b.perime) tuile('tBudget', 'Budget', '', 'Nouveau mois à ouvrir');
  else tuile('tBudget', 'Budget', euros(b.reste), b.manque ? 'sans ' + b.manque : b.reste < 0 ? 'dépassement' : 'reste ce mois');
  if (!c) tuile('tCycle', 'Cycle', '', d.cycle && d.cycle.dernierDebut ? 'À mettre à jour' : 'Pas encore de données'); else tuile('tCycle', 'Cycle', 'Jour ' + c.jour, c.suite);
  if (al.vide) tuile('tAlcool', 'Alcool', '', 'Pas encore de données');
  else tuile('tAlcool', 'Alcool', al.serie + ' j', 'sans alcool');
}

const ligne = (l) => {
  const marge = l.niveau && !l.rouge ? ' style="padding-left:' + Math.min(l.niveau, 3) * 26 + 'px"' : '';
  if (l.type !== 'tache') return '<li' + marge + '><span class="txt ' + (l.type === 'titre' ? 'titre' : '') + '">' + esc(l.texte) + '</span></li>';
  return '<li class="' + (l.faite ? 'faite' : '') + '"' + marge + '><label><input type="checkbox" data-id="' + esc(l.id) + '"' + (l.faite ? ' checked' : '') + '><span>' + esc(l.texte) + '</span></label></li>';
};

function rendreTaches() {
  $('bAuj').setAttribute('aria-pressed', !demain); $('bDem').setAttribute('aria-pressed', demain);
  const t = d.taches[dateVue()], relie = demo || !!d.reglages.passerelle;
  $('actualiser').hidden = demo || !relie; $('actualiser').disabled = charge; $('actualiser').textContent = charge ? 'Actualisation…' : 'Actualiser';
  const lien = t && t.lien && /^https:\/\/(www\.|app\.)?notion\.(so|com)\//.test(t.lien) ? t.lien : '';
  $('lienNotion').hidden = !lien; if (lien) $('lienNotion').href = lien;
  if (!t || !t.trouvee) {
    $('liste').innerHTML = '';
    $('etat').textContent = !relie ? 'Ta to-do Notion n’est pas encore reliée. L’adresse se colle dans Réglages, en bas.'
      : erreurNotion || (!t || charge ? 'Chargement de ta to-do…' : 'Pas de page « To-do » dans Notion pour ' + (demain ? 'demain' : 'aujourd’hui') + '.');
    return;
  }
  const r = rangerTaches(t.lignes);
  $('etat').textContent = [resteAFaire(r) || 'Ta page est vide pour l’instant.', erreurNotion].filter(Boolean).join('. ');
  $('liste').innerHTML = (r.priorites.length ? '<div class="prio"><h3>' + (r.priorites.length > 1 ? r.priorites.length + ' priorités' : 'Priorité') + '</h3><ul class="lignes">' + r.priorites.map(ligne).join('') + '</ul></div>' : '')
    + '<ul class="lignes">' + r.autres.map(ligne).join('') + '</ul>';
}

function rendreAlcool(a) {
  const r = resumeAlcool(d.alcool, a), pret = demo || (base && d.alcoolLu);
  $('pasBu').setAttribute('aria-pressed', r.aujourdhui === false); $('bu').setAttribute('aria-pressed', r.aujourdhui === true);
  $('pasBu').disabled = !pret || r.boissons; $('bu').disabled = !pret; // ne jamais effacer des boissons déjà détaillées
  $('alcoolEtat').innerHTML = r.aujourdhui === true ? (r.boissons ? 'Tes boissons sont notées. ' : '') + '<a href="../">' + (r.boissons ? 'Modifier' : 'Préciser les quantités') + ' dans Suivi alcool</a>' : r.aujourdhui === false ? 'C’est noté.' : 'Pas encore noté.';
}

function rendreBudget(a) {
  const b = resumeBudget(d.budget, a);
  $('budget').hidden = !b || (!b.aVenir.length && !b.alertes.length);
  if ($('budget').hidden) return;
  $('budgetListe').innerHTML = b.alertes.map((x) => '<p class="alerte ' + (x.niveau === 'urgent' ? 'urgent' : '') + '">' + esc(x.texte) + '</p>').join('')
    + b.aVenir.map((x) => '<div class="dep"><span>' + esc(x.libelle) + '<small>' + esc(quand(x.date, a)) + '</small></span><b>' + esc(euros(x.montant)) + '</b></div>').join('');
}

async function actualiser() {
  if (demo || !base || !d.reglages.passerelle || charge) return;
  const b = base; charge = true; erreurNotion = ''; rendreTaches();
  try {
    const r = await appeler(d.reglages.passerelle, { action: 'lire', jeton: await b.jeton(), dates: [auj(), plus(auj(), 1)] });
    if (b !== base) return; // déconnexion ou changement de compte entre-temps
    for (const j of r.jours) {
      const t = { trouvee: j.trouvee, lien: j.lien || '', lignes: j.lignes, majLe: Date.now() };
      d.taches[j.date] = t; b.garderTaches(j.date, t).catch(() => {}); // copie pour l'affichage hors ligne
    }
  } catch (e) { erreurNotion = e.message; } finally { charge = false; rendreTaches(); }
}

$('liste').onchange = async (ev) => {
  const id = ev.target.dataset.id, date = dateVue(), b = base, faite = ev.target.checked;
  const poser = (v) => { const t = d.taches[date]; if (!t) return; d.taches[date] = { ...t, lignes: t.lignes.map((l) => (l.id === id ? { ...l, faite: v } : l)) }; rendreTaches(); };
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

function noter(bu) {
  const a = auj();
  if (resumeAlcool(d.alcool, a).aujourdhui === bu) return;
  d.alcool = { ...d.alcool, [a]: { date: a, drank: bu, drinks: [] } }; rendre();
  if (!demo) base.noterAlcool(a, bu).catch(() => message('L’enregistrement a échoué. Réessaie dans un instant.'));
}
$('pasBu').onclick = () => noter(false); $('bu').onclick = () => noter(true);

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

document.addEventListener('click', (ev) => {
  if (demo && ev.target.closest('a[href^="../"]')) { ev.preventDefault(); message('Dans la vraie appli, ce bouton ouvre l’appli concernée.'); scrollTo(0, 0); }
});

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
  utilisateur(u, b) { base = b; demo = false; d = vide(); erreurNotion = ''; $('login').hidden = !!u; $('sortir').hidden = !u; $('reglages').hidden = false; $('qui').textContent = u ? 'Connectée avec ' + u.email : ''; rendre(); },
  alcool(o) { d.alcool = o; d.alcoolLu = true; if (!demo) rendre(); },
  budget(o) { d.budget = o; if (!demo) rendre(); },
  cycle(o) { d.cycle = o; if (!demo) rendre(); },
  taches(o) { if (demo || charge) return; d.taches = { ...d.taches, ...o }; rendreTaches(); },
  reglages(o) { const avant = d.reglages.passerelle; d.reglages = o; $('url').value = o.passerelle || ''; rendreTaches(); if (o.passerelle && o.passerelle !== avant) actualiser(); },
  erreur(nom) { message('Impossible de charger une partie de tes données (' + nom + ').'); },
});
if ('serviceWorker' in navigator && !window.__APERCU__) navigator.serviceWorker.register('sw.js').catch(() => {});
