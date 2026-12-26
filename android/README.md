# Appli Android Ma journée

Une seule appli à installer : l'écran Ma journée en plein écran (sans navigateur) et son widget.

- **Écran** : `MainActivity` affiche le site publié. Une mise à jour du site suffit donc, sans réinstaller l'appli. Mon cycle et Suivi alcool s'ouvrent dans la même fenêtre, déjà connectés ; les autres liens partent dans leur appli.
- **Connexion** : Google la refuse à l'intérieur d'une appli. Elle se fait dans le navigateur (`journee/?appli=…`), qui renvoie vers l'appli avec un numéro à usage unique.
- **Widget** : `Widget` place une image dessinée par `Dessin` à partir des calculs de `Donnees` (mêmes règles que `journee/src/logic.js`). `Synchro` relit les données toutes les 30 minutes environ, appli fermée comprise. Le budget y apparaît sans montant.
- **Données sur le téléphone** : la session et une copie des dernières données, dans l'espace privé de l'appli, effacées à la déconnexion. Des consommations d'alcool, le widget ne garde que « bu » ou « pas bu ».

## Construire et tester
`.github/workflows/android.yml` construit l'appli, compare les calculs du widget à ceux du site, puis rejoue l'usage complet sur un téléphone simulé avec les émulateurs Firebase. L'appli **non signée** et les captures sont déposées dans une version GitHub brouillon.

La clé de signature n'est pas dans ce dépôt. Il faut toujours signer avec la même, sinon Android refuse la mise à jour. Augmenter `versionCode` à chaque nouvelle version.
