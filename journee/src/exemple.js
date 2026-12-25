import { plus, lire } from './logic.js';
// Données inventées, affichées seulement en mode aperçu.
export function exemple(auj) {
  const t = (id, texte, rouge = false, faite = false, niveau = 0) => ({ id, texte, rouge, faite, niveau, type: 'tache' });
  const dem = plus(auj, 1), a = (k, h, m = 0) => lire(k).getTime() + (h * 60 + m) * 6e4;
  const alcool = {};
  for (let i = 1; i <= 9; i++) alcool[plus(auj, -i)] = i === 5 ? { drank: true, drinks: [{ type: 'blanc', qty: 2, unit: 'verre', cl: 25, abv: 12 }] } : { drank: false, drinks: [] };
  return {
    taches: {
      [auj]: {
        notion: { trouvee: true, lignes: [t('a', 'Rappeler le garage', true), t('b', 'Envoyer le dossier', true), t('c', 'Courses'), t('d', 'Lait et œufs', false, true, 1), t('e', 'Pain', false, false, 1), t('g', 'Balade')] },
        agenda: [{ titre: 'Dentiste', lieu: '12 rue des Lilas', debut: a(auj, 9, 30), fin: a(auj, 10) }, { titre: 'Dîner chez Paul', lieu: '', debut: a(auj, 20), fin: a(auj, 23, 30) }],
      },
      [dem]: { notion: { trouvee: true, lignes: [t('h', 'Marché'), t('i', 'Appeler Mamie', true)] }, agenda: [{ titre: 'Yoga', lieu: '', debut: a(dem, 18), fin: a(dem, 19) }] },
    },
    mails: [{ de: 'Centre de formation', sujet: 'Questionnaire à remplir avant le 5 janvier', lien: '', suivi: true }, { de: 'Assurance', sujet: 'Votre attestation est disponible', lien: '', suivi: false }],
    budget: { mois: auj.slice(0, 7), reste: 312, depenseMois: 688, aVenir: [{ libelle: 'Abonnement téléphone', montant: 15.99, date: dem }, { libelle: 'Assurance', montant: 42, date: plus(auj, 4) }], alertes: [] },
    cycle: { dernierDebut: plus(auj, -18), dernierJourRegles: plus(auj, -14), dureeCycle: 28, dureeRegles: 5, reglesEnCours: false, hormonal: false, prochainDebut: plus(auj, 10) },
    alcool,
  };
}
