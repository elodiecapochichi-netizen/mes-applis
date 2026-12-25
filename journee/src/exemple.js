import { plus } from './logic.js';
// Données inventées, affichées seulement en mode aperçu.
export function exemple(auj) {
  const t = (id, texte, rouge = false, faite = false, niveau = 0) => ({ id, texte, rouge, faite, niveau, type: 'tache' });
  const alcool = {};
  for (let i = 1; i <= 9; i++) alcool[plus(auj, -i)] = { drank: i === 6, drinks: [] };
  return {
    taches: {
      [auj]: { trouvee: true, majLe: Date.now(), lignes: [t('a', 'Rappeler le garage', true), t('b', 'Envoyer le dossier', true), t('c', 'Courses', false), t('d', 'Lait et œufs', false, true, 1), t('e', 'Pain', false, false, 1), t('f', 'Arroser les plantes', false, true), t('g', 'Balade')] },
      [plus(auj, 1)]: { trouvee: true, majLe: Date.now(), lignes: [t('h', 'Marché'), t('i', 'Appeler Mamie', true)] },
    },
    budget: { mois: auj.slice(0, 7), reste: 312, aVenir: [{ libelle: 'Abonnement téléphone', montant: 15.99, date: plus(auj, 1) }, { libelle: 'Assurance', montant: 42, date: plus(auj, 4) }], alertes: [{ texte: 'Enveloppe Loisirs presque vide', niveau: 'attention' }] },
    cycle: { dernierDebut: plus(auj, -11), dureeCycle: 28, dureeRegles: 5, prochainDebut: plus(auj, 17) },
    alcool,
  };
}
