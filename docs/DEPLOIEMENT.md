# Déploiement de CodeInsight AI sur Railway

Application en ligne : <https://codeinsight-ai.up.railway.app>

## Architecture

```
Navigateur
   |
   v
frontend (Next.js)  -- /api/* -->  codeinsight (WildFly, Java)
                                        |-- base PostgreSQL (Neon, externe à Railway)
                                        |-- API Google Gemini
```

L'utilisateur n'utilise qu'une seule URL. Le frontend relaie les appels `/api/*` vers le backend.

## Les deux services Railway

Les deux viennent du dépôt `mr-kasper/codeinsight`, branche `main`.

| | frontend | codeinsight (backend) |
|---|---|---|
| Dossier racine | `/codeinsight-frontend` | racine du dépôt |
| Construction | Railpack (automatique) | `Dockerfile` |
| Variables | `BACKEND_URL`, `PUBLIC_APP_URL` | `GEMINI_API_KEY`, `NEON_JDBC_URL`, `NEON_DB_USER`, `NEON_DB_PASSWORD` |

- `BACKEND_URL` : adresse du backend suivie de `/codeinsight-ai`, sans `/api`.
- `PUBLIC_APP_URL` : `https://codeinsight-ai.up.railway.app` (liens et QR codes des rapports).
- Les secrets se saisissent dans l'onglet **Variables** de Railway, jamais dans Git.

## Construction du backend (`Dockerfile`)

1. Maven compile le projet et produit `codeinsight-ai.war`.
2. L'image WildFly reçoit Git, curl, Maven et le pilote PostgreSQL.
3. `wildfly/configure.cli` crée la connexion à la base et vérifie chaque connexion avant de l'utiliser.
4. Le fichier WAR est déployé dans WildFly, qui écoute sur le port `PORT` (8080 par défaut).

## Publier une modification

1. Créer une branche, puis une pull request.
2. Fusionner la pull request dans `main`.
3. **Backend : lancer le déploiement à la main.** La fusion ne l'a pas mis à jour. Dans Railway, ouvrir le service `codeinsight` et lancer « Deploy Latest Commit » (palette `Ctrl+K`).
4. Vérifier que le déploiement du frontend et du backend affiche le bon commit et le statut « Success ».

## Vérification après déploiement

1. Ouvrir l'application et se connecter.
2. Importer un projet Maven (ZIP ou dépôt GitHub) et lancer l'analyse.

## Problèmes déjà rencontrés

| Message | Cause | Correction |
|---|---|---|
| Le WAR ne se déploie pas sur WildFly | Dépendances du module PostgreSQL incomplètes | PR #4 |
| `Cannot run program "mvn"` | Maven absent de l'image d'exécution | PR #5 |
| `This connection has been closed` | Connexion à la base fermée mais réutilisée | PR #6 |

## Limites à connaître

- Les fichiers importés sont stockés temporairement : après un redéploiement du backend, il faut réimporter les projets.
- L'analyse exécute le build Maven du projet importé sur le backend. Un projet malveillant pourrait lire les secrets : limiter l'inscription aux personnes de confiance.
