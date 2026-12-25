# Mes applis

Applis personnelles installables (PWA), une par dossier : suivi alcool (racine), budget (`budget/`), cycle (`cycle/`).

- Construction : `npm install` puis `./build.sh`. Produit `docs/` (servi par GitHub Pages) et `dist/budget-claude.html` (version claude.ai du budget).
- Tests : `npm test` (règles de calcul et lecture des relevés).
- Données : Firebase (Auth Google + Firestore), chemin `users/{uid}/...`, protégé par `firestore.rules`. Aucune donnée personnelle dans ce dépôt, qui est public.
- `src/config.js` contient la configuration Firebase (publique par conception).

## Budget

- `budget/logic.js` : calculs, lecture des CSV, doublons. `budget/main.js` : écran. `budget/store-*.js` : stockage (Firebase ou claude.ai).
- Reste à dépenser = soldes connus + revenus attendus − charges à venir, jusqu'à la fin du mois.
- À chaque changement, l'appli écrit `users/{uid}/resume/budget`, lu par « Ma journée ».

## Mon cycle

Appli séparée, dans `cycle/` : `cycle/build.sh` produit `docs/cycle/` (adresse `/mes-applis/cycle/`), `npm test` dans `cycle/` vérifie les calculs. Données : `users/{uid}/cycle/{AAAA-MM-JJ}` ; résumé lu par « Ma journée » (dates et durées seulement) : `users/{uid}/resume/cycle`.
