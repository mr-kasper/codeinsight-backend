# Déploiement de CodeInsight AI sur Railway

Application : <https://codeinsight-ai.up.railway.app>

## 1. Architecture

```
Navigateur
   |  https://codeinsight-ai.up.railway.app
   v
Service "frontend" (Next.js)
   |  /api/*  ->  BACKEND_URL/api/*
   v
Service "codeinsight" (backend Java, WildFly)
   |-- PostgreSQL chez Neon (externe à Railway)
   |-- API Google Gemini
```

Les deux services viennent du même dépôt : `mr-kasper/codeinsight`, branche `main`.

## 2. Déployer depuis zéro

### Étape 1 : la base de données

Créer une base PostgreSQL sur Neon et noter l'hôte, le nom de la base, l'utilisateur et le mot de passe.

### Étape 2 : le service backend

1. Dans Railway, créer un projet, puis un service depuis le dépôt GitHub. Le nommer `codeinsight`.
2. Laisser le dossier racine à la racine du dépôt. Railway construit avec le `Dockerfile`.
3. Dans l'onglet **Variables**, ajouter :

| Variable | Valeur |
|---|---|
| `NEON_JDBC_URL` | `jdbc:postgresql://HOTE/BASE?sslmode=require` |
| `NEON_DB_USER` | utilisateur Neon |
| `NEON_DB_PASSWORD` | mot de passe Neon |
| `GEMINI_API_KEY` | clé Google Gemini |

Facultatif : `GEMINI_MODEL` (par défaut `gemini-2.5-flash`), `GITHUB_CLONE_TOKEN` (dépôts privés).

4. Dans **Settings > Networking**, générer un domaine (port 8080).
5. Déployer. Les tables sont créées automatiquement au démarrage.
6. Vérifier : `https://DOMAINE-BACKEND/codeinsight-ai/api/auth/me` doit répondre `401` (non connecté). C'est normal.

### Étape 3 : le service frontend

1. Dans le même projet, ajouter un second service depuis le même dépôt. Le nommer `frontend`.
2. Dans **Settings**, mettre **Root Directory** à `/codeinsight-frontend`.
3. Dans **Settings > Networking**, générer un domaine, puis le renommer (ex. `codeinsight-ai`).
4. Ajouter les variables de la section 3 et déployer.

## 3. Lier le frontend et le backend

Dans le service **frontend**, onglet **Variables** :

```
BACKEND_URL=https://codeinsight-production.up.railway.app/codeinsight-ai
PUBLIC_APP_URL=https://codeinsight-ai.up.railway.app
```

Règles pour `BACKEND_URL` :
- garder `/codeinsight-ai` (nom de l'application dans WildFly) ;
- ne pas ajouter `/api` : le frontend l'ajoute lui-même.

Ce qui se passe lors d'une connexion :
1. Le navigateur appelle `/api/auth/login` sur le frontend.
2. Le fichier `codeinsight-frontend/src/app/api/[...path]/route.ts` transmet l'appel à `BACKEND_URL/api/auth/login`.
3. Le backend répond, et le frontend renvoie la réponse et le cookie de session au navigateur.

Le navigateur ne contacte jamais directement le backend : aucune configuration CORS n'est nécessaire.

`PUBLIC_APP_URL` sert aux liens et aux QR codes des rapports.

**Test :** `https://codeinsight-ai.up.railway.app/api/auth/me` doit répondre `401`. Une réponse `502` signifie que le frontend n'arrive pas à joindre le backend.

## 4. Publier une modification

1. Créer une branche, puis une pull request.
2. Fusionner dans `main`. Le frontend se déploie automatiquement.
3. **Backend : déployer à la main.** Ouvrir le service `codeinsight`, palette `Ctrl+K`, « Deploy Latest Commit ».
4. Vérifier que les deux services affichent « Success » et le bon commit.

## 5. Les corrections apportées

### Correction 1 : le WAR ne se déployait pas (PR #4)
Fichier `wildfly/postgresql-module.xml`. Il manquait des dépendances au module PostgreSQL :

```xml
<module name="java.management"/>
<module name="java.naming"/>
<module name="java.security.jgss"/>
<module name="java.security.sasl"/>
<module name="java.transaction.xa"/>
```

### Correction 2 : `Cannot run program "mvn"` (PR #5)
L'analyse utilise Maven, absent de l'image finale. Ajout dans `Dockerfile` :

```dockerfile
COPY --from=build /usr/share/maven /usr/share/maven
RUN ln -s /usr/share/maven/bin/mvn /usr/local/bin/mvn \
    && mkdir -p /opt/jboss/.m2 \
    && chown jboss:root /opt/jboss/.m2
```

### Correction 3 : `This connection has been closed` (PR #6)
Le backend réutilisait des connexions déjà fermées. Ajout à la source de données dans `wildfly/configure.cli` :

```
validate-on-match=true
background-validation=false
valid-connection-checker-class-name=org.jboss.jca.adapters.jdbc.extensions.postgres.PostgreSQLValidConnectionChecker
exception-sorter-class-name=org.jboss.jca.adapters.jdbc.extensions.postgres.PostgreSQLExceptionSorter
idle-timeout-minutes=4
```

(Dans le fichier, ces options sont sur la même ligne que `data-source=CodeInsightDS:add(...)`, séparées par des virgules.)

### Changement d'adresse
Le domaine `frontend-production-74b33263` a été renommé `codeinsight-ai`, et `PUBLIC_APP_URL` mis à jour. L'ancienne adresse ne fonctionne plus.

## 6. Les 3 branches de correction

| Branche | PR | Contenu |
|---|---|---|
| `fix-postgres-module` | #4 | dépendances du module PostgreSQL |
| `add-maven-runtime` | #5 | Maven dans l'image du backend |
| `db-reconnect` | #6 | vérification des connexions à la base |

**Pourquoi une branche par correction :**
- ne pas modifier `main` directement, car un changement sur `main` peut partir en production ;
- relire chaque changement dans une pull request avant de le fusionner ;
- pouvoir annuler une correction sans toucher aux autres.

Les 3 sont fusionnées dans `main`. On peut les garder comme repères ou les supprimer sans perdre le code.

## 7. Limites à connaître

- Après un redéploiement du backend, il faut réimporter les projets : les fichiers importés ne sont pas conservés.
- L'analyse exécute le build Maven du projet importé sur le backend. Un projet malveillant pourrait lire les secrets : réserver l'inscription aux personnes de confiance.