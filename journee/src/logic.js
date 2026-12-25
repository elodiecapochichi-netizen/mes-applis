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

/** Série de jours sans alcool. Si aujourd'hui n'est pas encore noté, la série s'arrête à hier. */
export function resumeAlcool(jours, auj) {
  if (!Object.keys(jours).length) return { vide: true, serie: 0, aujourdhui: null, boissons: false };
  let k = jours[auj] && jours[auj].drank != null ? auj : plus(auj, -1);
  let serie = 0;
  while (jours[k] && jours[k].drank === false) { serie++; k = plus(k, -1); }
  const e = jours[auj] || {};
  return { vide: false, serie, aujourdhui: e.drank ?? null, boissons: !!(e.drinks && e.drinks.length) };
}

/** Le document ne contient que des dates : le jour du cycle reste juste même si l'appli Mon cycle n'a pas été ouverte. */
export function resumeCycle(r, auj) {
  if (!r || !estDate(r.dernierDebut) || r.dernierDebut > auj) return null;
  const jour = ecart(r.dernierDebut, auj) + 1;
  if (jour > 60 && !estDate(r.prochainDebut)) return null; // saisie trop ancienne pour être parlante
  let suite = '';
  if ((r.dureeRegles && jour <= r.dureeRegles) || r.dernierJourRegles === auj) suite = 'règles en cours';
  else if (estDate(r.prochainDebut)) {
    const n = ecart(auj, r.prochainDebut);
    suite = n > 0 ? 'règles dans ' + n + ' j' : n === 0 ? 'règles prévues aujourd’hui' : 'prévues il y a ' + -n + ' j';
  }
  return { jour, suite };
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
  return { perime, manque, reste: r.reste, restants, parJour: r.reste > 0 ? r.reste / restants : 0, aVenir, alertes };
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
