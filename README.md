# Mes applis

Appli personnelle installable (PWA). Premier module : suivi de consommation d'alcool.

- Code source : `src/` ; page : `index.html` ; construction : `npm install` puis `./build.sh` (produit `docs/`, servi par GitHub Pages).
- Données : Firebase (Auth Google + Firestore), chemin `users/{uid}/...`, protégé par `firestore.rules`.
- `src/config.js` contient la configuration Firebase (publique par conception).
