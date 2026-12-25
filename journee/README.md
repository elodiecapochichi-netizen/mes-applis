# Ma journée

L'écran unique : to-do Notion du jour, reste à dépenser, jour du cycle, suivi alcool. Adresse : `/mes-applis/journee/` (`?apercu` pour des données inventées).

- Construire : `npm install` puis `./journee/build.sh` (produit `docs/journee/` seulement). À refaire quand `src/config.js` change.
- Tester : `node --test journee/test/journee.test.mjs`

## Données lues (Firestore, `users/{uid}/…`)

| Chemin | Écrit par | Contenu |
| --- | --- | --- |
| `resume/budget` | Budget | `{mois:"AAAA-MM", reste, budgetMois, depenseMois, aVenir:[{libelle, montant, date}], alertes:[{texte, niveau}], comptesManquants}` |
| `resume/cycle` | Mon cycle | `{dernierDebut, dureeCycle, dureeRegles, reglesEnCours, prochainDebut, dernierJourRegles}` |
| `alcool/{AAAA-MM-JJ}` | Suivi alcool et Ma journée | `{date, drank, drinks, ts}` ; Ma journée n'écrase jamais des boissons détaillées |
| `journee/{AAAA-MM-JJ}` | Ma journée | dernière to-do reçue, pour l'affichage hors ligne |
| `meta/journee` | Ma journée | `{passerelle}` |

## Notion

L'API de Notion demande une clé secrète, qui ne peut pas se trouver dans un site public. Elle reste donc dans un petit script Google (`passerelle-notion/Code.gs`), gratuit, dans le compte Google d'Élodie. Le script vérifie la connexion Google de l'appli et ne répond qu'à son propriétaire.

La page du jour est reconnue à son titre : « To-do » ou « To do », le numéro du jour et le mois. Une ligne contenant du texte rouge est une priorité.

Installation (Firebase doit être prêt) :

1. Sur notion.so/developers/tokens, créer un jeton personnel (*New token*), capacité *Notion API*, expiration 1 an. Le copier : il n'est affiché qu'une fois. Ne le coller dans aucune discussion.
2. Sur script.google.com, avec le même compte Google que les applis, créer un projet et y coller `Code.gs`.
3. Paramètres du projet > Propriétés du script : ajouter `NOTION_TOKEN` (le jeton) et `FIREBASE_API_KEY` (la valeur `apiKey` de la configuration Firebase).
4. Dans l'éditeur, exécuter `tester` une fois et accepter les autorisations.
5. Déployer > Nouveau déploiement > Application Web, exécutée en tant que « Moi », accessible à « Tout le monde ». Le script refuse lui-même tout autre compte.
6. Copier l'adresse finissant par `/exec` dans Ma journée > Réglages.

Le jeton expire au bout d'un an au plus : l'appli l'indique, il suffit alors de remplacer `NOTION_TOKEN`.
