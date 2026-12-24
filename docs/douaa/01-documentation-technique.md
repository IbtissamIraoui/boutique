# Documentation technique — Qualité, tests, métriques et SonarQube

Responsable : **Douaa** (Scrum Master + Qualité) · User stories : US01, US04, US05, US12
Branche : `douaa/qualite-metrics` (créée depuis `main` au commit `e7a5f46`)
Date des vérifications : 21/12/2026, sous Windows 11, Node.js 24.17.0, npm 11.13.0, Docker 29.8.2.

---

## 0. Prérequis

| Outil | Version testée | Utilisé pour |
|---|---|---|
| Node.js | 24.17.0 (le projet demande 20+) | dépendances, tests, build |
| npm | 11.13.0 | scripts du projet |
| Git | 2.54 | versionnement |
| Docker Desktop | 29.8.2 | SonarQube local et scanner |
| PostgreSQL | non nécessaire pour les tests | la base est simulée dans les tests |

```powershell
git clone https://github.com/IbtissamIraoui/boutique.git
cd boutique
git switch douaa/qualite-metrics     # une fois la branche publiée
npm ci
```

---

## 1. US01 — Dépôt Git et collaboration

### Réalisé

| Fichier | Contenu |
|---|---|
| `CONTRIBUTING.md` | branches `<prénom>/<sujet>`, cycle de travail, format des commits, règles de pull request, secrets, protection de `main` |
| `.github/pull_request_template.md` | modèle rempli automatiquement à chaque pull request (vérifications, user story, fichiers d'autres membres) |
| `.gitignore` | complété : clés et certificats (`*.pem`, `*.key`, …), `credentials.json`, `.npmrc`, éditeurs, cache SonarQube (`.scannerwork/`), artefact `ecr-image.txt`, état Terraform (`.terraform/`, `*.tfstate`) |
| `.gitattributes` | fins de ligne LF forcées pour `Jenkinsfile`, `Dockerfile`, `*.sh`, `*.yml` (l'équipe est sur Windows et Mac, Jenkins sur Linux) ; images et modèles 3D marqués binaires |

### Vérifications

```powershell
git ls-files -ci --exclude-standard   # fichiers suivis devenus ignorés : aucun
git ls-files --eol | Select-String "i/crlf"   # fichiers CRLF dans le dépôt : aucun
```

Recherche de secrets dans les fichiers suivis (clés AWS `AKIA…`, clés privées, tokens GitHub `ghp_…`,
mots de passe en dur) : **aucun résultat**. Seul `.env.example` est suivi, avec des valeurs factices.

### Reste à faire (hors de mon accès)

La protection de la branche `main` se règle dans GitHub (*Settings → Branches*) : seule la propriétaire du dépôt
(Ibtissam) peut l'activer. Réglages recommandés dans `CONTRIBUTING.md`, section 7.

---

## 2. US04 — Tests

### Existant analysé

8 fichiers Vitest, 55 tests, tous réussis. Rapport JUnit (`reports/junit.xml`) et LCOV déjà configurés.
Couverture des lignes : **81,55 %**. Routes sans aucun test : `register`, `logout`, `me`, `products` ;
`orders` couverte à 19,67 %.

Deux problèmes trouvés :

1. `npm run test:coverage` exige `@vitest/coverage-v8`, absent de `main`. Ibtissam l'avait déjà ajouté sur sa branche
   `feature/cicd-jenkins` (commit `c184397`, non fusionné). Je l'ai repris tel quel (`git cherry-pick -x`) pour éviter
   un conflit sur `package-lock.json` lors des fusions.
2. `npm run typecheck` échouait juste après `npm ci` (8 erreurs `implicitly has an 'any' type`) car le client Prisma
   n'était pas encore généré. Ajout de `"pretypecheck": "prisma generate"` dans `package.json`.
   (Jenkins n'était pas touché : il lance déjà `npx prisma generate` à l'étape Install.)

### Ajouté

| Fichier | Tests | Ce qui est vérifié |
|---|---|---|
| `tests/routes.test.ts` | 20 | inscription (201, mot de passe haché, cookie httpOnly, 400 × 5 cas, 409 e-mail déjà pris, 500 panne de base) ; déconnexion ; `/api/auth/me` (401, 200, jeton falsifié) ; catalogue (fusion fiche + prix/stock de la base) ; commandes (401, 400 panier vide ou taille inexistante, 201 au prix de la base et non du navigateur, stock décrémenté, 409 stock pris entre-temps, 409 article désactivé, panne de base) |
| `tests/metrics.test.ts` | 18 | voir US05 |
| `tests/middleware.test.ts` | 4 | redirection de `/compte` et `/commande` vers `/connexion`, jeton invalide, client connecté |

Configuration (`vitest.config.ts`) : `middleware.ts` ajouté à la couverture, résumé `text-summary` lisible dans les logs Jenkins.

Contrôle de la pertinence des tests : j'ai volontairement cassé deux comportements (le compteur d'erreurs et le contrôle de
stock des commandes) ; **4 tests ont échoué** comme attendu, puis les fichiers ont été restaurés.

### Commandes et résultats réels

```powershell
npm test                 # tests + reports/junit.xml
npm run test:coverage    # + coverage/lcov.info
npm run lint
npm run typecheck
$env:DATABASE_URL="postgresql://ci:ci@localhost:5432/ci"; npm run build
```

| Vérification | Résultat (21/12/2026) |
|---|---|
| Tests | **11 fichiers, 97 tests, 0 échec** |
| Couverture des lignes | **96,2 %** (761/791) — avant : 81,55 % |
| Couverture des branches | 89,28 % (225/252) |
| Couverture des fonctions | 89,36 % (42/47) |
| Routes API et middleware | 100 % des lignes |
| Lint | 0 erreur, 2 avertissements **préexistants** dans `components/ui/product-rail-gallery.tsx` (hors de mon périmètre) |
| TypeScript | 0 erreur |
| Build de production | réussi |

Rapports générés (ignorés par Git) : `reports/junit.xml` (Jenkins) et `coverage/lcov.info` (SonarQube).

---

## 3. US05 — API Metrics

### Point d'accès

| Élément | Valeur |
|---|---|
| URL | `GET /api/metrics` |
| Port | `3000` (port de l'application Next.js, `npm run dev` ou `npm start`) |
| Format | texte d'exposition Prometheus 0.0.4 |
| Content-Type | `text/plain; version=0.0.4; charset=utf-8` |
| Cache | `Cache-Control: no-store` |
| Accès | libre par défaut ; si `METRICS_TOKEN` est défini, en-tête `Authorization: Bearer <jeton>` obligatoire (sinon 401) |
| Libellé commun | `app="boutique"` sur toutes les séries |

### Métriques disponibles

| Métrique | Type | Libellés | Signification |
|---|---|---|---|
| `http_requests_total` | counter | `method`, `route`, `status` | nombre de requêtes API |
| `http_request_errors_total` | counter | `method`, `route`, `status` | **ajoutée** : requêtes terminées en 5xx ou par une exception |
| `http_request_duration_seconds` | histogram | `method`, `route`, `status` | durée des requêtes (seaux 10 ms → 5 s) |
| `boutique_app_info` | gauge | `version` | **ajoutée** : version déployée (`APP_VERSION`), valeur 1 |
| `boutique_orders_total` | counter | — | commandes créées |
| `boutique_revenue_mad_total` | counter | — | chiffre d'affaires en MAD |
| `boutique_signups_total` | counter | — | comptes créés |
| `boutique_logins_total` | counter | `result` (`success`/`failure`) | tentatives de connexion |
| `process_*`, `nodejs_*` | divers | — | métriques par défaut de Node.js (CPU, mémoire, boucle d'événements, GC) |

Routes instrumentées : `/api/auth/login`, `/api/auth/register`, `/api/auth/logout`, `/api/auth/me`, `/api/products`, `/api/orders`.
Non instrumentées volontairement : `/api/health` (sondes très fréquentes, partie d'Ibtissam) et `/api/metrics` elle-même.

### Données sensibles

Les libellés ne contiennent que la méthode, le **gabarit** de route (`/api/orders`, jamais l'URL reçue ni ses paramètres)
et le code HTTP. Vérifié par les tests : aucune adresse e-mail, aucun `AUTH_SECRET`, aucune URL de base de données.

> Remarque : `boutique_revenue_mad_total` est une donnée commerciale. Si `/api/metrics` est exposé sur Internet
> (EC2), définir `METRICS_TOKEN` ou bloquer ce chemin au niveau du réseau.

### Vérifier

```powershell
npm run dev
curl.exe -s http://localhost:3000/api/metrics | Select-String "^http_|^boutique_"
curl.exe -s -D - -o NUL http://localhost:3000/api/metrics       # en-têtes
```

Avec jeton :

```powershell
$env:METRICS_TOKEN="un-jeton-local"; npm run dev
curl.exe -s -o NUL -w "%{http_code}" http://localhost:3000/api/metrics                                        # 401
curl.exe -s -o NUL -w "%{http_code}" -H "Authorization: Bearer un-jeton-local" http://localhost:3000/api/metrics  # 200
```

### Résultat réel (application construite puis lancée avec `next start`)

Après un appel à `/api/auth/me` (401) et un login mal formé (400) :

```
content-type: text/plain; version=0.0.4; charset=utf-8
cache-control: no-store
boutique_app_info{version="demo-1",app="boutique"} 1
http_requests_total{method="GET",route="/api/auth/me",status="401",app="boutique"} 1
http_requests_total{method="POST",route="/api/auth/login",status="400",app="boutique"} 1
http_request_duration_seconds_count{app="boutique",method="GET",route="/api/auth/me",status="401"} 1
```

223 lignes au total. Avec `METRICS_TOKEN` : **401** sans jeton, **200** avec le bon jeton.

### Exemples de requêtes PromQL (pour Grafana / alertes)

```promql
sum(rate(http_requests_total{app="boutique"}[5m])) by (route)                        # débit par route
sum(rate(http_request_errors_total{app="boutique"}[5m]))
  / sum(rate(http_requests_total{app="boutique"}[5m]))                               # taux d'erreurs 5xx
histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket{app="boutique"}[5m])) by (le, route))  # p95
```

---

## 4. US12 — SonarQube

### Fichiers

| Fichier | Rôle |
|---|---|
| `sonar-project.properties` | clé `boutique`, sources `app, components, lib, middleware.ts`, tests `tests/**/*.test.ts`, `tsconfig.json`, couverture `coverage/lcov.info`, exclusions |
| `sonar/docker-compose.yml` | serveur SonarQube Community local, port 9000 |
| `scripts/sonar-scan.ps1` | analyse locale sous Windows : tests + couverture, conversion des chemins LCOV, scanner Docker, attente de la Quality Gate |
| `Jenkinsfile` | étapes `SonarQube` et `Quality Gate` à l'emplacement réservé par Ibtissam |

### Choix de configuration

- **Exclusions d'analyse** : `node_modules`, `.next`, `coverage`, `reports`, `public`, fichiers `*.d.ts`.
- **Exclusions de couverture** : `components/**` et `app/**/*.tsx` (interface React et rendu 3D, non couverts par des tests unitaires).
  Ces fichiers **restent analysés** pour les bugs, vulnérabilités et duplications ; ils sont seulement retirés du calcul
  de couverture, pour que le pourcentage corresponde au périmètre réellement testé (le même que `vitest.config.ts`).
- **Duplications** : les tests sont exclus du calcul (données d'exemple répétées volontairement).
- La Quality Gate par défaut (*Sonar way*) **n'est pas modifiée**, et elle **bloque** le pipeline (`abortPipeline: true`).
- Aucun jeton ni mot de passe dans le dépôt : `SONAR_TOKEN` / `SONAR_HOST_URL` en variables d'environnement, ou `withSonarQubeEnv` dans Jenkins.

### Analyse locale (Windows)

```powershell
# 1. Démarrer SonarQube (1re fois : téléchargement ~2,4 Go, démarrage ~1 à 2 min)
docker compose -f sonar/docker-compose.yml up -d
curl.exe -s http://localhost:9000/api/system/status      # attendre "status":"UP"
```

2. Ouvrir http://localhost:9000, se connecter avec `admin` / `admin`, choisir un nouveau mot de passe.
3. *My Account → Security → Generate Tokens* : nom `local-douaa`, type *Global Analysis Token*, copier le jeton.

```powershell
# 4. Lancer l'analyse : le script demande le jeton en saisie masquée (jamais écrit dans un fichier)
powershell -ExecutionPolicy Bypass -File scripts/sonar-scan.ps1
```

5. Résultat : http://localhost:9000/dashboard?id=boutique

Pourquoi la conversion LCOV : sous Windows, Vitest écrit `SF:app\api\...` ; le scanner tourne dans un conteneur Linux
et ne retrouverait pas ces fichiers (couverture affichée à 0 %). Le script remplace les `\` par des `/`.
Dans Jenkins (Linux), les chemins sont déjà corrects.

### Résultat réel (21/12/2026)

Première analyse (commit `2ef72ce`) : **Quality Gate *Sonar way* : Passed** — 1 bug, 0 vulnérabilité,
0 Security Hotspot, 4 code smells, couverture 94,5 %, duplications 0,0 %, 3 894 lignes de code.

Attention : *Sonar way* ne juge que le nouveau code ; lors d'une première analyse, aucune condition n'est évaluée.
Le problème signalé dans ma partie (`lib/server/metrics.ts`, expression régulière super-linéaire, règle S8786) a été corrigé
(commit `17b3459`). Les 4 autres concernent l'interface et l'essayage 3D (détail et suite dans le chapitre du rapport, section 5).

Deuxième analyse après la correction (commit `bfd885f`) : **Quality Gate Passed avec 3 conditions réellement évaluées**
sur le nouveau code — couverture 91,7 % (seuil 80 %), duplications 0,0 % (seuil 3 %), 0 nouveau problème.
Le problème S8786 a disparu ; restent 1 bug et 3 code smells dans le code d'interface (hors de ma partie).
Jetons utilisés pour les analyses : révoqués après usage ou à révoquer (*My Account → Security*).

### Intégration Jenkins (avec Ibtissam)

Le plugin `sonar` est déjà dans `jenkins/plugins.txt`. Dans Jenkins :

1. *Administrer Jenkins → Credentials → Global* : **Secret text**, ID `sonar-token`, valeur = jeton SonarQube.
2. *Administrer Jenkins → System → SonarQube servers* : cocher *Environment variables*, nom **`sonarqube`**,
   URL `http://host.docker.internal:9000` (Jenkins et SonarQube dans Docker Desktop), jeton `sonar-token`.
3. *Administrer Jenkins → Tools → SonarQube Scanner installations* : nom **`sonar-scanner`**, *Install automatically*.
4. *Administrer Jenkins → System → Global properties → Environment variables* : `SONARQUBE_ENABLED` = `true`.
5. Dans SonarQube : *Administration → Configuration → Webhooks → Create* :
   URL `http://host.docker.internal:8080/sonarqube-webhook/` (nécessaire pour `waitForQualityGate`).

Tant que `SONARQUBE_ENABLED` n'est pas défini, les deux étapes sont ignorées et le pipeline reste identique à celui d'Ibtissam.

Ordre du pipeline : Install → Lint + Typecheck → Tests (couverture) → **SonarQube → Quality Gate** → Image Docker → Test de fumée → Push ECR.

Guide pas à pas complet (avec les deux corrections ci-dessous) : `docs/douaa/07-sonarqube-jenkins.md`.

**Résultat dans Jenkins (24/12/2026, exécuté par Safaa).** Build n° 11, version `11-544e3a7`, vert de bout en bout
(SonarQube, Quality Gate, image, push ECR, déploiement EC2). Deuxième analyse sur ce serveur (la première : build n° 10).
Quality Gate **Passed** : 0 nouveau problème ; couverture et duplications du nouveau code non calculées, car les deux
analyses portent sur le même commit (pas de nouvelles lignes). Code global : couverture 89,6 %, duplications 0,0 %,
sécurité A (0 problème), fiabilité C (6 problèmes), maintenabilité A (4 problèmes), environ 4 700 lignes.

Corrections nécessaires, trouvées par Safaa : image Jenkins en Node.js 22 (SonarQube 26.12 refuse Node.js 20) et
IP de `host.docker.internal` autorisée dans *Administration → Security → Webhooks → Allowed addresses*.

Limite : SonarQube Community n'analyse qu'une branche (chaque analyse remplace la précédente).
