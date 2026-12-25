# CodeInsight AI : Guide technique du frontend

Ce guide est la référence détaillée pour comprendre, maintenir et étendre le frontend Next.js. Pour l’installation rapide, les commandes principales, les technologies et les routes essentielles, consultez d’abord le [README](README.md).

> Ce guide décrit uniquement l’état vérifié dans le code frontend. Une fonctionnalité dépendante du backend est indiquée comme telle. Aucun script de test automatisé n’est actuellement configuré dans `package.json`.

## Sommaire

1. [Prérequis](#1-prérequis)
2. [Architecture générale](#2-architecture-générale)
3. [Démarrer le projet pas à pas](#3-démarrer-le-projet-pas-à-pas)
4. [Parcours utilisateur, étape par étape](#4-parcours-utilisateur-étape-par-étape)
5. [Routes et organisation du code](#5-routes-et-organisation-du-code)
6. [Communication avec le backend](#6-communication-avec-le-backend)
7. [Modifier ou ajouter une fonctionnalité](#7-modifier-ou-ajouter-une-fonctionnalité)
8. [Vérifier le frontend](#8-vérifier-le-frontend)
9. [Dépannage](#9-dépannage)
10. [Sécurité et bonnes pratiques](#10-sécurité-et-bonnes-pratiques)

## 1. Prérequis

- Node.js **20.9.0 ou supérieur** (exigence du Next.js installé).
- npm, fourni avec Node.js.
- Le backend Java démarré et déployé sur WildFly pour tester les connexions, l’authentification et les données.
- PostgreSQL et les autres dépendances backend configurées si le backend les nécessite.
- Un navigateur récent.

Le frontend peut afficher certaines pages sans backend, mais les appels d’API échoueront tant que WildFly n’est pas joignable.

## 2. Architecture générale

Le navigateur envoie ses requêtes à l’origine du frontend, sur `/api/...`. Le serveur Next.js relaie ensuite ces requêtes au backend. Le navigateur n’appelle donc pas directement WildFly et n’a pas à gérer de configuration CORS pour ce trajet.

```mermaid
flowchart LR
    U[Utilisateur / navigateur] -->|Pages Next.js| F[Frontend Next.js + React]
    F -->|fetch same-origin /api/*| P[Route proxy Next.js]
    P -->|HTTP, JSON ou multipart + cookie de session| B[API backend Java]
    B --> D[(Données backend)]
    B --> A[Services d’analyse backend]
    B -->|Réponse JSON, PDF, QR et cookie| P
    P --> F
```

Les responsabilités principales sont :

- **Pages et interactions** : routes définies dans l’arborescence App Router de Next.js.
- **Session de navigation** : [dashboard-shell.tsx](src/components/dashboard-shell.tsx) vérifie la session avant d’afficher l’espace connecté.
- **Requêtes API** : [api.ts](src/lib/api.ts) centralise les appels, les erreurs, les cookies same-origin et le traitement JSON/FormData.
- **Proxy backend** : [route.ts](src/app/api/%5B...path%5D/route.ts) relaie les appels vers WildFly et adapte le chemin du cookie de session.
- **Types partagés** : [types.ts](src/lib/types.ts) définit les formes TypeScript des utilisateurs, projets, analyses et problèmes.
- **Style global** : [globals.css](src/app/globals.css) contient le thème et les règles responsive.

## 3. Démarrer le projet pas à pas

### Étape 1 — Ouvrir le bon dossier

Dans un terminal, placez-vous dans le dossier frontend :

```bash
cd codeinsight-frontend
```

Les commandes npm ci-dessous doivent être lancées depuis ce dossier, celui qui contient `package.json`.

### Étape 2 — Vérifier Node et npm

```bash
node --version
npm --version
```

Si Node est inférieur à `20.9.0`, installez une version compatible puis ouvrez un nouveau terminal.

### Étape 3 — Installer les dépendances

La première fois, ou après la récupération du projet :

```bash
npm ci
```

`npm ci` installe exactement les versions du fichier [package-lock.json](package-lock.json). Si vous modifiez les dépendances intentionnellement, utilisez `npm install` et vérifiez les changements du lockfile.

### Étape 4 — Démarrer le backend

Démarrez PostgreSQL, puis déployez le backend Java sur WildFly conformément à son [README](../codeinsight-backend/README.md). L’URL habituelle de l’application est :

```text
http://localhost:8080/codeinsight-ai
```

Vérifiez que le backend répond à une route d’API avant de diagnostiquer le frontend.

### Étape 5 — Configurer l’adresse du backend

Le proxy lit `BACKEND_URL`. Dans le dossier frontend, créez `.env.local` s’il n’existe pas déjà, puis vérifiez qu’il ne contient que les réglages nécessaires. Ne remplacez pas des variables existantes sans les examiner. La variable doit désigner le contexte de l’application WildFly, sans ajouter `/api` à la fin. Exemple :

```dotenv
BACKEND_URL=http://127.0.0.1:8080/codeinsight-ai
```

L’adresse ci-dessus est un exemple local : choisissez `localhost` ou `127.0.0.1` selon l’adresse sur laquelle WildFly écoute dans votre environnement. Ne mettez jamais de clé Gemini, mot de passe de base de données ou autre secret dans une variable accessible au navigateur. Les secrets backend restent uniquement dans la configuration backend.

Après toute modification du fichier [.env.local](.env.local), arrêtez puis redémarrez le serveur Next.js.

### Étape 6 — Lancer Next.js en mode développement

```bash
npm run dev
```

Ouvrez l’adresse indiquée dans le terminal. Next.js utilise normalement `http://localhost:3000`. Si ce port est déjà utilisé, Next.js sélectionne le suivant, par exemple `http://localhost:3001` : utilisez exactement l’URL affichée.

Pour choisir un port explicitement :

```bash
npm run dev -- --port 3001
```

Le serveur de développement recharge généralement les changements de code automatiquement. Pour l’arrêter, revenez au terminal et faites `Ctrl+C`.

### Étape 7 — Se connecter et tester

- Créez un compte développeur sur `/register`, ou utilisez un compte existant sur `/login`.
- Importez une archive ZIP Java avec un `pom.xml` à la racine du projet Maven.
- Lancez une analyse depuis la page Projets.
- Ouvrez le rapport, vérifiez son statut puis testez la recherche, le filtre et le tri.
- Pour vérifier la page d’administration, connectez-vous avec un compte ayant le rôle `ADMINISTRATEUR`.

Une réponse `401` sur `/api/auth/me` avant la connexion signifie normalement qu’aucune session n’est ouverte. Une réponse `502` indique plutôt que le proxy ne parvient pas à joindre le backend.

## 4. Parcours utilisateur, étape par étape

### 4.1 Ouverture de l’application

La route `/` vérifie la session via `GET /api/auth/me` :

- session valide → redirection vers `/projets` ;
- session absente ou expirée → redirection vers `/login`.

### 4.2 Inscription ou connexion

Les pages `/login` et `/register` partagent le composant [auth-card.tsx](src/components/auth-card.tsx).

- Connexion : le formulaire envoie `email` et `motDePasse` à `POST /api/auth/login`.
- Inscription : il envoie `nom`, `email`, `motDePasse` et `confirmation` à `POST /api/auth/register`.
- En cas de succès, l’utilisateur arrive sur `/projets`.
- En cas d’échec, le message du backend est affiché dans une alerte.

Le cookie de session est conservé sur l’origine Next.js par le proxy. Le code frontend ne stocke pas de mot de passe ni de jeton dans le stockage local du navigateur.

### 4.3 Tableau de bord Projets

La page [projets/page.tsx](src/app/projets/page.tsx) charge `GET /api/projets`, puis l’historique de chaque projet via `GET /api/projets/{id}/analyses`.

Elle présente :

- le nombre de projets et d’analyses terminées ;
- le score moyen calculé à partir de la dernière analyse terminée de chaque projet qui possède un score ;
- les nombres de problèmes critiques et élevés trouvés dans la dernière analyse terminée de chaque projet ;
- le statut de la dernière analyse de chaque projet et l’historique récent trié par date ;
- une action pour démarrer une nouvelle analyse.

Ces indicateurs viennent des réponses API. Si un historique individuel ne peut pas être chargé, il est traité comme vide pour que le tableau de bord reste consultable ; vérifiez alors le backend si les chiffres paraissent incomplets.

### 4.4 Importer un projet ZIP

La route `/projets/import` est implémentée dans [import/page.tsx](src/app/projets/import/page.tsx).

1. Saisissez un nom de projet.
2. Choisissez un fichier ou déposez-le dans la zone prévue.
3. Le navigateur vérifie l’extension `.zip` et affiche le nom du fichier.
4. Cliquez sur **Importer le projet**.
5. Le frontend envoie un `FormData` à `POST /api/projets`, avec `nom` et `archive`.
6. Après succès, l’utilisateur revient à `/projets`.

La progression affichée est indéterminée : le backend ne transmet pas de pourcentage d’envoi. La vérification de l’extension côté navigateur n’est pas une validation de sécurité ; le backend reste responsable de vérifier le contenu réel de l’archive et la structure Maven.

### 4.5 Analyser un projet et consulter le rapport

Depuis une ligne de projet, **Analyser** envoie `POST /api/projets/{id}/analyses`. Le backend crée une analyse asynchrone et renvoie son identifiant ; le frontend ouvre `/analyses/{id}`.

La page [analyses/[id]/page.tsx](src/app/analyses/%5Bid%5D/page.tsx) :

1. charge `GET /api/analyses/{id}` ;
2. répète la lecture toutes les trois secondes quand le statut est `EN_ATTENTE` ou `EN_COURS` ;
3. présente le score, la synthèse, le nombre de problèmes par gravité et les résultats détaillés ;
4. permet de chercher dans la catégorie, le fichier, le message et l’explication ;
5. filtre par gravité et trie par gravité ou par fichier/ligne ;
6. propose le PDF via `GET /api/analyses/{id}/rapport.pdf` et le QR code via `GET /api/analyses/{id}/qr.png` ;
7. propose une relance si l’analyse est en échec.

Les filtres et le tri sont appliqués côté navigateur aux résultats reçus ; ils ne modifient pas les données backend.

### 4.6 Profil et déconnexion

La route `/projets/profil`, dans [profil/page.tsx](src/app/projets/profil/page.tsx), charge l’utilisateur, ses projets et leurs historiques. Le bouton de déconnexion appelle `POST /api/auth/logout`, puis retourne à `/login`, même si la session a déjà expiré.

### 4.7 Administration

La route `/admin/utilisateurs` charge l’utilisateur courant et la liste via `GET /api/admin/utilisateurs`. Elle permet :

- de promouvoir un développeur avec `POST /api/admin/utilisateurs/{id}/promouvoir` ;
- de supprimer un compte avec `DELETE /api/admin/utilisateurs/{id}`, après confirmation ;
- d’empêcher la suppression du compte actuellement connecté depuis l’interface.

La navigation d’administration est affichée aux administrateurs. Ce contrôle d’interface n’est pas une frontière de sécurité : le backend doit lui aussi vérifier le rôle pour chaque opération administrative.

## 5. Routes et organisation du code

| URL frontend | Fonction | Fichier principal |
|---|---
| `/` | Vérifie la session puis redirige | [page.tsx](src/app/page.tsx) |
| `/login` | Connexion | [login/page.tsx](src/app/login/page.tsx) |
| `/register` | Création de compte | [register/page.tsx](src/app/register/page.tsx) |
| `/projets` | Tableau de bord et historique | [projets/page.tsx](src/app/projets/page.tsx) |
| `/projets/import` | Import ZIP | [import/page.tsx](src/app/projets/import/page.tsx) |
| `/projets/profil` | Profil et projets personnels | [profil/page.tsx](src/app/projets/profil/page.tsx) |
| `/analyses/{id}` | Rapport d’analyse | [analyses/[id]/page.tsx](src/app/analyses/%5Bid%5D/page.tsx) |
| `/admin/utilisateurs` | Gestion des comptes | [admin/utilisateurs/page.tsx](src/app/admin/utilisateurs/page.tsx) |
| `/api/{...path}` | Proxy vers l’API Java | [api/[...path]/route.ts](src/app/api/%5B...path%5D/route.ts) |

Le layout racine [layout.tsx](src/app/layout.tsx) définit la langue française, les métadonnées et importe la feuille CSS. Les espaces connectés utilisent des layouts dédiés et le [DashboardShell](src/components/dashboard-shell.tsx).

## 6. Communication avec le backend

Le tableau ci-dessous montre les principaux endpoints utilisés par l’interface. Les chemins envoyés par le navigateur commencent tous par `/api`.

| Méthode | Endpoint | Utilisation frontend |
|---|---|---|
| `GET` | `/api/auth/me` | Vérifier la session et afficher l’utilisateur |
| `POST` | `/api/auth/login` | Connexion |
| `POST` | `/api/auth/register` | Inscription |
| `POST` | `/api/auth/logout` | Déconnexion |
| `GET` | `/api/projets` | Charger les projets accessibles |
| `POST` | `/api/projets` | Importer un projet en multipart/form-data |
| `GET` | `/api/projets/{id}/analyses` | Charger l’historique d’un projet |
| `POST` | `/api/projets/{id}/analyses` | Démarrer une analyse asynchrone |
| `GET` | `/api/analyses/{id}` | Charger et suivre un rapport |
| `GET` | `/api/analyses/{id}/rapport.pdf` | Récupérer le rapport PDF |
| `GET` | `/api/analyses/{id}/qr.png` | Afficher le QR code |
| `GET` | `/api/admin/utilisateurs` | Lister les utilisateurs (administrateur) |
| `POST` | `/api/admin/utilisateurs/{id}/promouvoir` | Promouvoir un compte |
| `DELETE` | `/api/admin/utilisateurs/{id}` | Supprimer un compte |

Le détail des contrats backend figure dans la section [API Documentation du README backend](../codeinsight-backend/README.md#api-documentation).

Le proxy [route.ts](src/app/api/%5B...path%5D/route.ts) :

- construit l’URL backend avec `BACKEND_URL` ;
- transmet la méthode, les paramètres de recherche, les en-têtes utiles et le cookie de session ;
- transmet le corps des requêtes, y compris les archives multipart ;
- retourne le statut et le corps du backend ;
- réécrit le chemin du cookie de session pour l’origine du frontend ;
- renvoie `502` si la connexion au backend échoue.

Le client [api.ts](src/lib/api.ts) fixe `Accept`, ajoute `Content-Type: application/json` pour les corps JSON, laisse le navigateur définir le boundary multipart pour `FormData`, désactive le cache et transforme les erreurs HTTP en `ApiError`.

## 7. Modifier ou ajouter une fonctionnalité

Procédure recommandée :

1. **Identifier le parcours** : quelle route, quel rôle et quelle étape utilisateur sont concernés ?
2. **Vérifier le contrat API** dans le README backend ou le code du endpoint Java avant de supposer la forme des données.
3. **Mettre à jour les types** dans [types.ts](src/lib/types.ts) si les réponses API changent.
4. **Créer ou modifier la page** dans l’arborescence App Router ; les routes sont déterminées par les dossiers et fichiers de page.
5. **Utiliser le client partagé** de [api.ts](src/lib/api.ts), plutôt qu’un `fetch` direct vers WildFly.
6. **Préserver tous les états** : chargement, erreur, absence de données, réussite, et action en cours.
7. **Utiliser le layout approprié** : `DashboardShell` pour les pages connectées ; conserver l’accès admin conditionnel.
8. **Ajouter les labels et retours accessibles** : libellés de formulaire associés, `role="alert"` pour les erreurs, `role="status"` pour les opérations en cours, titres et captions de tableaux.
9. **Ajouter le style dans** [globals.css](src/app/globals.css), en réutilisant les tokens existants, les états de focus visibles, les couleurs de gravité et les breakpoints mobile.
10. **Tester** avec `npm run lint`, `npm run build`, puis parcourir le flux réel avec backend et session.

Ne remplacez pas une réponse API par des chiffres ou des données statiques pour faire paraître une page complète. Les valeurs d’exemple éventuelles doivent être explicitement identifiées comme données de démonstration et ne doivent pas apparaître dans les pages connectées réelles.

### Extension des composants et des pages

- Pour une nouvelle page App Router, créez `src/app/<route>/page.tsx` et ajoutez un layout dédié uniquement si plusieurs pages du même espace doivent partager une enveloppe.
- Placez un composant dans `src/components/` lorsqu’il est réellement partagé. Gardez la logique spécifique à une page dans son fichier `page.tsx`.
- Réutilisez `DashboardShell` pour les pages qui doivent vérifier la session. Son contrôle est une aide d’interface, pas une frontière de sécurité.
- Pour une réponse API nouvelle ou modifiée, mettez d’abord à jour `src/lib/types.ts`, puis utilisez `api.get<T>`, `api.post<T>` ou `api.delete<T>`.
- Préservez les états de chargement, erreur, réponse vide, succès et action en cours.
- Pour les formulaires, utilisez des champs HTML associés avec `name`, `required`, longueurs ou types appropriés, puis affichez les erreurs retournées par `ApiError` avec `role="alert"`.
- Pour `FormData`, passez l’objet directement à `api.post`; ne définissez pas manuellement `Content-Type: multipart/form-data`.
- Ajoutez les classes existantes et les variables CSS de `src/app/globals.css` avant d’introduire des styles propres à une seule page.
- Les filtres et tris restent locaux aux données reçues sauf si le backend fournit une nouvelle pagination ou recherche serveur.

### Intégrer un endpoint backend

1. Vérifiez la méthode, le chemin, le corps, le statut attendu et les champs réels avec la documentation ou le code backend.
2. Ajoutez le type de réponse dans `src/lib/types.ts` si nécessaire.
3. Appelez `/api/<route-relative>` avec le client partagé; n’ajoutez pas `/api` dans `BACKEND_URL`.
4. Gérez les réponses `204`, JSON et texte selon le comportement réel du client commun.
5. Préservez les cookies de session côté proxy; ne stockez pas de jeton dans `localStorage` ou `sessionStorage`.
6. Testez avec une session, sans session, avec une erreur HTTP, une réponse vide et le backend indisponible.

### Maintenir les styles

Le projet n’utilise pas une bibliothèque de composants ni une configuration Tailwind séparée. La majeure partie du rendu est portée par les classes de `src/app/globals.css`. Réutilisez les variables `--brand`, `--surface`, `--line`, `--critical`, `--high`, `--medium`, `--low` et `--danger`, puis vérifiez les breakpoints `900px`, `700px` et `420px`.

## 8. Vérifier le frontend

### Contrôles automatiques

À la racine du dossier frontend :

```bash
npm run lint
npm run build
```

Le script `lint` lance ESLint ; le script `build` compile Next.js et exécute la vérification TypeScript. Il n’existe pas actuellement de script `test` dans [package.json](package.json).

### Démarrer la version de production localement

Après un build réussi :

```bash
npm run start
```

Next.js démarre normalement sur le port 3000. Pour choisir explicitement un autre port :

```bash
npm run start -- --port 3101
```

### Vérifier les routes HTTP

Avec le serveur local démarré sur le port 3001, par exemple :

```bash
for route in / /login /register /projets /projets/import /projets/profil /admin/utilisateurs /analyses/1; do
  printf '%-24s ' "$route"
  curl -sS -o /dev/null -w '%{http_code}\n' "http://127.0.0.1:3001$route"
done
```

Un `200` sur une route vérifie que Next.js peut servir la page, mais ne prouve pas qu’une session backend est valide ni que les données métier ont chargé. Pour cela, réalisez aussi les tests manuels suivants :

- inscription et connexion ;
- redirection vers les projets et déconnexion ;
- import d’un ZIP Maven valide, puis tentative avec une extension non-ZIP ;
- lancement d’une analyse, affichage de son statut et du rapport terminé ;
- recherche, filtre et tri des résultats ;
- téléchargement PDF et chargement du QR code ;
- promotion/suppression d’utilisateur avec un compte administrateur ;
- affichage sur une fenêtre étroite et navigation au clavier.

## 9. Dépannage

### Le frontend affiche `502 Bad Gateway`

Le proxy n’a pas pu joindre WildFly. Vérifiez dans cet ordre :

1. WildFly est démarré et l’application `codeinsight-ai` est déployée.
2. Le contexte d’application est correct, généralement `/codeinsight-ai`.
3. `BACKEND_URL` correspond au protocole, à l’hôte et au port d’écoute réels de WildFly.
4. Il n’y a pas de `/api` ajouté à la fin de `BACKEND_URL`.
5. Le serveur Next.js a été redémarré après modification du fichier [.env.local](.env.local).
6. Le backend et le frontend s’exécutent dans le même environnement réseau ; dans un conteneur, `localhost` désigne le conteneur lui-même.

Une erreur `502` sur `POST /api/auth/login`, `POST /api/auth/register` ou `GET /api/auth/me` signale généralement une indisponibilité réseau/configuration backend, pas une erreur de mot de passe. Une réponse `401` de `/api/auth/me` sans session est normale.

### Le port 3000 est déjà utilisé

Next.js peut choisir automatiquement le port 3001. Lisez la ligne `Local:` du terminal et ouvrez cette adresse au lieu d’en lancer une autre. Le message seul n’indique pas une panne.

### Avertissement d’hydratation avec `cz-shortcut-listen`

Cette propriété peut être ajoutée à `<body>` par une extension du navigateur avant l’hydratation. Testez en navigation privée ou désactivez temporairement l’extension concernée. Si le message disparaît, il ne vient pas du rendu applicatif ; ne modifiez pas les données ou le rendu des pages pour masquer une injection du navigateur.

### Une page connectée revient vers `/login`

Vérifiez que le backend renvoie son cookie de session, que le proxy le relaie, que `BACKEND_URL` est correct et que vous n’êtes pas en train de changer de port/origine entre deux requêtes. Les cookies de session ne sont pas partagés entre des origines différentes.

### Le build ou ESLint échoue

Lisez la première erreur réelle dans la sortie du terminal. Corrigez la source, puis relancez `npm run lint` et `npm run build`. N’éditez pas manuellement le contenu généré par Next.js.

## 10. Sécurité et bonnes pratiques

- Ne commitez pas le fichier [.env.local](.env.local) et ne copiez aucun secret backend dans le frontend.
- N’effectuez pas d’appels navigateur directs vers WildFly : utilisez le proxy `/api` et le client partagé.
- Ne considérez pas la visibilité d’un bouton ou d’une route comme une autorisation ; le backend doit valider l’identité et le rôle.
- Le contrôle d’extension ZIP est une aide UX, pas une validation de contenu. Conservez les contrôles côté backend.
- Ne journalisez pas de mots de passe, cookies de session, jetons ou contenu privé des projets.
- Gardez les états de chargement, erreurs et réponses vides : ils sont nécessaires pour expliquer les problèmes d’API plutôt que d’afficher des données inventées.
