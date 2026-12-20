# Rendement interne — rapport trimestriel de l'IAEB

Application web (HTML / CSS / JavaScript, sans serveur ni base de données) pour produire le **Rapport de rendement interne** : saisie manuelle des chiffres, calculs automatiques, contrôles anti-erreurs, export **Word (.docx)** et **PDF**.

- Page 1 : couverture (présentation uniquement), en-tête saisi à la main.
- Pages 2 et suivantes : tableaux statistiques (2 pages par compétence), puis synthèse générale et analyse.

## Ce qui se saisit, ce qui se calcule

| À saisir (onglets En-tête, Effectifs, Admis, Textes) | Calculé automatiquement |
|---|---|
| En-tête : année, trimestre, titre, IAEB, lieu, date, signataire, logo, lignes administratives FR/EN | Totaux T = G + F (effectifs, présents, admis) |
| **Effectifs et présents** G/F, une seule fois par sous-système (Francophones, Anglophones, Privé, Informel) × 6 classes | Ligne TOTAL de chaque tableau |
| **Admis** G/F par compétence (11) × sous-système × classe | Pourcentages de réussite G / F / T |
| Textes : modifiables à volonté | **Secteur public = Francophones + Anglophones** |
| | **IAEB = Public + Privé + Informel** |
| | Tableau de synthèse générale |
| | Observations, points forts, défis (proposés d'après les chiffres, modifiables) |

## Contrôles (onglet « Contrôles »)

Erreurs : présents > effectifs ; admis > présents (taux > 100 %).
Avertissements : champs non renseignés ; moins de la moitié des élèves présents.

## Utilisation dans Termux

```bash
pkg update && pkg install git python
git clone https://github.com/<votre-compte>/rendement-interne.git
cd rendement-interne
python3 -m http.server 8080
```

Ouvrir `http://localhost:8080` dans Chrome, puis menu ⋮ → « Ajouter à l'écran d'accueil ». Après la première ouverture, l'application fonctionne **hors ligne**.

Les données sont enregistrées dans le navigateur du téléphone. Utiliser **Rapport → Sauvegarder les données** pour garder un fichier `.json` (et **Importer des données** pour le recharger). **Nouveau trimestre** conserve l'en-tête et efface les chiffres.

## Publication sur GitHub Pages

```bash
cd rendement-interne
git init && git add . && git commit -m "Rendement interne"
git branch -M main
git remote add origin https://github.com/<votre-compte>/rendement-interne.git
git push -u origin main
```

Puis sur GitHub : **Settings → Pages → Deploy from a branch → main / (root)**. L'adresse sera `https://<votre-compte>.github.io/rendement-interne/`.

> Attention : les données saisies restent sur le téléphone, jamais dans le dépôt. Ne publiez pas de fichiers `.json` de sauvegarde (le `.gitignore` les exclut déjà).

## Fichiers

```
index.html            écran principal
css/style.css         apparence (écran + impression)
js/core.js            données, calculs, contrôles
js/observations.js    textes d'observations et d'analyse
js/report.js          modèle du rapport
js/export-docx.js     export Word (couverture + tableaux)
js/preview.js         aperçu / impression PDF
js/app.js             interface
vendor/docx.iife.js   bibliothèque docx (génération Word, incluse)
tests/core.test.js    tests : node --test tests/core.test.js
```

## Taux de couverture et Android
- Page d'accueil : « Rendement interne » et « Taux de couverture » (sous-systèmes francophone / anglophone, préscolaire et primaire).
- Application Android : onglet Actions GitHub > « Construire l'application Android » > Run workflow ; l'APK est publié dans Releases (android-latest).
