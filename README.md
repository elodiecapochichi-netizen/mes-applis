# Mes applis

Appli personnelle installable (PWA). Premier module : suivi de consommation d'alcool.

- Code source : `src/` ; page : `index.html` ; construction : `npm install` puis `./build.sh` (produit `docs/`, servi par GitHub Pages).
- Données : Firebase (Auth Google + Firestore), chemin `users/{uid}/...`, protégé par `firestore.rules`.
- `src/config.js` contient la configuration Firebase (publique par conception).

## Mon cycle

Appli séparée, dans `cycle/` : `cycle/build.sh` produit `docs/cycle/` (adresse `/mes-applis/cycle/`), `npm test` dans `cycle/` vérifie les calculs. Données : `users/{uid}/cycle/{AAAA-MM-JJ}` ; résumé lu par « Ma journée » (dates et durées seulement) : `users/{uid}/resume/cycle`.
