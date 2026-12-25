// Calculs de Ma journée : aucune dépendance, aucun accès au réseau ni à la page.
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const pad = (n) => String(n).padStart(2, '0');
export const cle = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const lire = (k) => { const [a, m, j] = k.split('-').map(Number); return new Date(a, m - 1, j); };
export const plus = (k, n) => { const d = lire(k); d.setDate(d.getDate() + n); return cle(d); };
export const ecart = (a, b) => Math.round((lire(b) - lire(a)) / 864e5);
export const estDate = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);
export const nomJour = (k) => { const d = lire(k); return { jour: JOURS[d.getDay()], date: (d.getDate() === 1 ? '1er' : d.getDate()) + ' ' + MOIS[d.getMonth()] }; };
export const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: Math.abs(n) < 100 && n % 1 ? 2 : 0 });
const s = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');

/** Tout vient de l'appli Suivi alcool. Si aujourd'hui n'y est pas encore noté, la série s'arrête à hier. */
export function resumeAlcool(jours, auj) {
  if (!Object.keys(jours).length) return { vide: true, serie: 0, aujourdhui: null, boissons: [], semaine: null, sept: [] };
  let k = jours[auj] && jours[auj].drank != null ? auj : plus(auj, -1);
  let serie = 0;
  while (jours[k] && jours[k].drank === false) { serie++; k = plus(k, -1); }
  const e = jours[auj] || {}, semaine = { avec: 0, notes: 0, standard: 0 };
  for (let i = 0; i < 7; i++) {
    const j = jours[plus(auj, -i)];
    if (!j || j.drank == null) continue;
    semaine.notes++;
    if (j.drank) { semaine.avec++; for (const b of j.drinks || []) semaine.standard += (b.cl || 0) * (b.abv || 0) * 0.008; } // 10 g d'alcool pur
  }
  const sept = [6, 5, 4, 3, 2, 1, 0].map((n) => { const c = plus(auj, -n); return { jour: JOURS[lire(c).getDay()], bu: jours[c]?.drank ?? null }; });
  return { vide: false, sept, serie, aujourdhui: e.drank ?? null, boissons: e.drank ? (e.drinks || []).map(nomBoisson) : [], semaine };
}
const NOMS = { blanc: 'vin blanc', rouge: 'vin rouge', rose: 'rosé', bulles: 'champagne', biere: 'bière', rhum: 'rhum', fort: 'alcool fort', cocktail: 'cocktail', autre: 'autre' };
export const nombre = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
function nomBoisson(b) {
  const nom = b.type === 'autre' && b.detail ? b.detail : NOMS[b.type] || b.type;
  if (b.qty == null) return nombre(b.cl || 0) + ' cl de ' + nom;
  const unite = (b.unit || 'verre') + (b.qty >= 2 ? 's' : '');
  return nombre(b.qty) + ' ' + (b.unit === b.type ? unite : unite + ' de ' + nom);
}

export const PHASES = { regles: 'Règles', folliculaire: 'Phase folliculaire', ovulation: 'Ovulation', luteale: 'Phase lutéale', hors: 'Hors règles' };
/**
 * Le résumé ne contient que des dates : jour, phase et décompte restent justes même si Mon cycle n'a pas été ouverte.
 * Mêmes seuils que phaseOf dans cycle/src/logic.js (un test compare les deux).
 */
export function resumeCycle(r, auj) {
  if (!r || !estDate(r.dernierDebut) || r.dernierDebut > auj) return null;
  const jour = ecart(r.dernierDebut, auj) + 1;
  if (jour > 60 || !estDate(r.prochainDebut)) return null; // saisie trop ancienne pour être parlante
  const avant = ecart(auj, r.prochainDebut);
  const enRegles = r.dernierJourRegles >= auj || (r.reglesEnCours && jour <= r.dureeRegles);
  let phase = null;
  if (enRegles) phase = 'regles';
  else if (r.hormonal === true) phase = 'hors';
  else if (r.hormonal === false) { const o = 14 - avant; phase = o < -1 ? 'folliculaire' : o <= 1 ? 'ovulation' : 'luteale'; }
  const total = ecart(r.dernierDebut, r.prochainDebut), ovu = total - 14; // rang du jour d'ovulation, en partant de 0
  const bande = r.hormonal === false && ovu - 1 > r.dureeRegles ? [['regles', r.dureeRegles], ['folliculaire', ovu - 1 - r.dureeRegles], ['ovulation', 3], ['luteale', total - ovu - 2]] : null;
  return { jour, phase, avant, bande, position: Math.min(1, (jour - 0.5) / total) };
}

export function resumeBudget(r, auj) {
  if (!r || typeof r.reste !== 'number') return null;
  const perime = r.mois !== auj.slice(0, 7); // le « reste » d'un mois passé ne veut plus rien dire
  const [a, m] = auj.split('-').map(Number);
  const restants = new Date(a, m, 0).getDate() - Number(auj.slice(8)) + 1;
  const aVenir = (Array.isArray(r.aVenir) ? r.aVenir : [])
    .filter((x) => x && estDate(x.date) && x.date >= auj && x.date <= plus(auj, 7) && typeof x.montant === 'number')
    .sort((x, y) => x.date.localeCompare(y.date));
  const alertes = perime ? [] : (Array.isArray(r.alertes) ? r.alertes : []).filter((x) => x && x.texte);
  const banques = { bourso: 'Bourso', hello: 'Hello Bank' };
  const manque = (Array.isArray(r.comptesManquants) ? r.comptesManquants : []).map((x) => banques[x] || x).join(' et ');
  // part déjà dépensée de ce qui est dépensé ou encore disponible (budgetMois ne couvre que les enveloppes)
  const part = typeof r.depenseMois === 'number' && r.depenseMois > 0 ? (r.reste > 0 ? r.depenseMois / (r.depenseMois + r.reste) : 1) : null;
  return { perime, manque, part, depense: r.depenseMois, reste: r.reste, restants, parJour: r.reste > 0 ? r.reste / restants : 0, aVenir, alertes };
}

export function quand(k, auj) {
  const n = ecart(auj, k);
  return n === 0 ? 'aujourd’hui' : n === 1 ? 'demain' : nomJour(k).jour + ' ' + lire(k).getDate();
}

/** Lignes rouges d'abord, sans perdre l'ordre ni la hiérarchie du reste. */
export function rangerTaches(lignes) {
  const l = lignes.filter((x) => x.texte);
  const taches = l.filter((x) => x.type === 'tache');
  return { priorites: l.filter((x) => x.rouge), autres: l.filter((x) => !x.rouge), total: taches.length, faites: taches.filter((x) => x.faite).length };
}
export const resteAFaire = ({ total, faites }) => (!total ? '' : faites === total ? 'Tout est fait' : s(total - faites, 'tâche') + ' à faire sur ' + total);

const heure = (t) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
/** Heure affichée pour le jour demandé, y compris quand un rendez-vous déborde sur la veille ou le lendemain. */
export function horaire(ev, date) {
  const debut = lire(date).getTime(), fin = lire(plus(date, 1)).getTime();
  if (ev.journee || (ev.debut <= debut && ev.fin >= fin)) return 'Journée';
  if (ev.debut < debut) return 'Jusqu’à ' + heure(ev.fin);
  return heure(ev.debut);
}
