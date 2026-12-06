# Sakina — سكينة

Sakina est une application web progressive (PWA) pour lire le Coran, écouter des récitations et suivre ses habitudes de lecture. L’interface est principalement en arabe et s’adapte aux téléphones, tablettes et ordinateurs.

![Capture de l’accueil de Sakina](screenshots/home.png)

## Fonctionnalités

- **Lecture du Coran** : mushaf de 604 pages, navigation par page et par sourate, signets et reprise de la dernière lecture.
- **Étude des versets** : sélection d’un verset, affichage du tafsir disponible, partage et outils de mémorisation.
- **Écoute** : choix du récitateur, lecteur complet, liste de lecture, commandes persistantes et minuterie de sommeil.
- **Accès hors ligne** : téléchargement du mushaf complet ou par sourate; jusqu’à 20 récitations audio peuvent être conservées dans le cache local.
- **Suivi quotidien** : verset du jour, raccourcis vers les sourates et planification d’une khatma avec suivi de progression.
- **Adhkār** : compteurs pour les adhkār du matin et du soir.
- **Horaires de prière** : recherche de ville, compte à rebours vers la prochaine prière et mode nuit automatique.
- **Section Ramadan** : suivi du jeûne et compte à rebours jusqu’à l’iftar, affichés pendant le mois de Ramadan.
- **Personnalisation** : plusieurs thèmes, réglage de la date hijri et choix du récitateur préféré.
- **Installation PWA** : installation depuis un navigateur compatible sur mobile ou ordinateur.

## Prérequis

- Node.js 18 ou version ultérieure
- npm 9 ou version ultérieure

## Installation et développement

Clone le dépôt, installe les dépendances et configure les identifiants de l’API Quran Foundation :

```bash
git clone https://github.com/zoubayerBS/sakinah.git
cd sakinah
npm install
```

Crée un fichier `.env` à la racine du projet :

```env
QURAN_CLIENT_ID=ton_client_id
QURAN_CLIENT_SECRET=ton_client_secret
```

Ces identifiants sont utilisés par le serveur Express. Garde-les dans des variables côté serveur et ne les ajoute pas au dépôt.

Démarre le serveur API local et l’application Vite ensemble :

```bash
npm run dev:all
```

- Application : <http://localhost:5173>
- Proxy API : <http://localhost:3001>

Pour démarrer les processus séparément, utilise `npm run server` pour l’API et `npm run dev` pour Vite.

## Commandes npm

| Commande | Description |
| --- | --- |
| `npm run dev` | Démarre Vite en mode développement et l’expose sur le réseau local. |
| `npm run server` | Démarre le serveur API Express sur le port `3001` par défaut. |
| `npm run dev:all` | Démarre Vite et le serveur API ensemble. |
| `npm run build` | Génère la version de production dans `dist/`. |
| `npm run preview` | Sert localement la version de production. |
| `npm test` | Exécute la suite de tests Vitest. |
| `npm run test:watch` | Lance Vitest en mode surveillance. |

## Configuration et services externes

- **Quran Foundation** fournit les données coraniques, les versets, les pages du mushaf et les tafsirs. Le serveur utilise `QURAN_CLIENT_ID` et `QURAN_CLIENT_SECRET`.
- **MP3Quran** fournit le catalogue des récitants et les liens de récitation. Une petite liste de récitants de secours est prévue si le catalogue est indisponible.
- **AlQuran Cloud** sert de solution de repli pour certaines métadonnées des sourates.

Sans identifiants Quran Foundation, le serveur affiche un avertissement et les fonctionnalités dépendantes de cette API peuvent échouer. Les fonctions hors ligne nécessitent d’avoir téléchargé le contenu au préalable; leur disponibilité dépend aussi du stockage accordé par le navigateur.

## Déploiement

Le dépôt contient `vercel.json` et `api/index.js` pour servir l’API avec les fonctions serverless de Vercel. Configure `QURAN_CLIENT_ID` et `QURAN_CLIENT_SECRET` dans les variables d’environnement du projet avant le déploiement. La commande de build Vite est `npm run build`.

Pour héberger le serveur Express séparément, démarre `npm run server` et configure le proxy `/api` du frontend vers ce serveur. Le port peut être défini avec la variable `PORT`.

## Organisation du projet

```text
.
├── api/                  # Point d’entrée API serverless
├── public/               # Icônes PWA et ressources statiques
├── server/               # Proxy Express et routes API
├── src/
│   ├── components/       # Interface et composants du mushaf/khatma
│   ├── context/          # État partagé du lecteur audio
│   ├── data/             # Données statiques et pagination des sourates
│   ├── hooks/            # Hooks React
│   ├── pages/            # Écrans de l’application
│   ├── services/         # API, IndexedDB et téléchargements hors ligne
│   ├── styles/           # Système de design, animations et styles
│   └── utils/            # Stockage, dates, audio et fonctions partagées
├── screenshots/          # Captures de l’application
├── index.html
├── package.json
└── vite.config.js
```

## Technologies

- React 19 et Vite 5
- Tailwind CSS 4 et Lucide
- Express 5 pour le proxy API
- Quran Foundation SDK (`@quranjs/api`)
- Dexie / IndexedDB et Cache Storage pour les données locales
- Vitest et Testing Library pour les tests

## Licence

Le projet déclare la licence MIT dans `package.json`. Les données, polices et services fournis par des tiers restent soumis à leurs propres conditions d’utilisation.
