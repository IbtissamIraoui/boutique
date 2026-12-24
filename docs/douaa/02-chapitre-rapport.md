# Chapitre — Qualité logicielle, tests, métriques et collaboration

*Rédigé par Douaa, Scrum Master et responsable qualité.*
*User stories : US01 (Dépôt Git), US04 (Tests), US05 (API Metrics), US12 (SonarQube) — 11 points.*

> Résultats SonarQube issus d'analyses réellement exécutées : en local le 21/12/2026 (SonarQube Community 26.12),
> puis dans le pipeline Jenkins le 24/12/2026 (builds n° 10 et 11, exécutés par Safaa).

## 1. Introduction et objectifs

Dans une chaîne DevOps, l'automatisation du déploiement n'a de valeur que si ce qui est déployé est fiable.
Ma contribution porte sur ce socle : un dépôt où quatre personnes travaillent en parallèle sans se gêner,
des tests qui détectent les régressions avant la construction de l'image Docker, des métriques qui permettent
de surveiller l'application en production, et une analyse statique qui mesure la qualité du code à chaque livraison.

Objectifs :

- organiser le travail Git de l'équipe (branches, commits, pull requests, secrets) ;
- tester automatiquement les fonctionnalités importantes de l'API, y compris les cas d'erreur ;
- exposer des métriques au format Prometheus, exploitables par la supervision d'Ikrame ;
- intégrer SonarQube au pipeline Jenkins d'Ibtissam avec une Quality Gate bloquante.

## 2. Organisation Git et collaboration (US01)

Le dépôt GitHub `IbtissamIraoui/boutique` a `main` comme branche de référence : elle est construite par Jenkins
et l'image correspondante est publiée sur AWS ECR. Personne n'y écrit directement.

**Stratégie de branches.** Chaque membre travaille sur une branche `<prénom>/<sujet>` créée depuis `main`
(par exemple `douaa/qualite-metrics`), puis propose ses changements par pull request. C'est une variante
simple du *GitHub Flow*, adaptée à une petite équipe et à un pipeline qui ne publie que `main`.

**Conventions.** Les messages de commit suivent le format `type(portée): description` (`feat`, `fix`, `test`,
`docs`, `ci`, `chore`), ce qui rend l'historique lisible et facilite la rédaction des notes de version.
Un modèle de pull request rappelle les vérifications à faire (lint, typecheck, tests, absence de secrets)
et demande de signaler les fichiers d'une autre membre modifiés. Ces règles sont dans `CONTRIBUTING.md`.

**Sécurité.** Le `.gitignore` a été complété (clés et certificats, cache SonarQube, état Terraform, artefact ECR).
Les secrets (clés AWS, jeton SonarQube) sont stockés dans les *credentials* Jenkins ou des variables d'environnement.
Une recherche de motifs de secrets dans les fichiers suivis n'a rien trouvé.

**Multi-plateforme.** L'équipe travaille sous Windows et macOS, Jenkins et les conteneurs sous Linux.
Un fichier `.gitattributes` impose les fins de ligne LF pour le `Jenkinsfile`, les `Dockerfile`, les scripts et les YAML :
un fichier shell enregistré en CRLF sous Windows échoue sous Linux.

**Exemple concret de collaboration.** Le module de couverture `@vitest/coverage-v8` manquait sur `main`,
alors qu'Ibtissam l'avait déjà ajouté sur sa branche. Plutôt que de refaire la modification (et de provoquer
un conflit sur `package-lock.json`), son commit a été repris avec `git cherry-pick -x`, qui garde la trace de l'original.

## 3. Stratégie et réalisation des tests (US04)

**Outil.** Vitest, rapide et compatible TypeScript sans compilation préalable. Il produit un rapport JUnit
(publié par Jenkins) et un rapport de couverture LCOV (importé par SonarQube).

**Stratégie.** Les tests portent sur ce qui a le plus de risque métier : l'authentification, le calcul des commandes,
le stock, la protection des pages et les métriques. Les routes API sont testées en appelant directement leurs fonctions
avec une base Prisma **simulée** : le pipeline n'a pas besoin de PostgreSQL, les tests sont rapides et reproductibles.
Chaque route est testée sur le cas nominal **et** les cas d'erreur (données invalides, non connecté, conflit, panne de base).

**État initial.** 8 fichiers, 55 tests, 81,55 % des lignes couvertes. Quatre routes n'avaient aucun test
(inscription, déconnexion, session, catalogue) et la création de commande n'était testée que pour le refus sans connexion.

**Réalisation.** 42 tests ajoutés dans trois fichiers :

| Fichier | Tests | Exemples de cas vérifiés |
|---|---|---|
| `routes.test.ts` | 20 | mot de passe haché et jamais stocké en clair ; e-mail déjà inscrit → 409 ; commande calculée au prix de la base même si le navigateur envoie un autre prix ; stock pris entre-temps → 409 sans commande créée |
| `metrics.test.ts` | 18 | format Prometheus, comptage des erreurs, histogramme de durée, absence de données personnelles, contrôle d'accès |
| `middleware.test.ts` | 4 | redirection des pages protégées, jeton falsifié |

Un problème d'outillage a aussi été corrigé : la vérification TypeScript échouait sur un poste neuf parce que
le client Prisma n'était pas généré ; elle le génère désormais automatiquement.

**Vérification de l'efficacité des tests.** Deux défauts ont été introduits volontairement (suppression du comptage des
erreurs, suppression du contrôle de stock) : quatre tests ont échoué, ce qui confirme qu'ils détectent ces régressions.

## 4. Mise en place des métriques (US05)

L'application expose `GET /api/metrics` sur le port 3000, au format texte Prometheus 0.0.4, à l'aide de la
bibliothèque `prom-client`. Une base existait (compteurs de requêtes et métriques métier) ; elle a été complétée.

| Catégorie | Métriques |
|---|---|
| Trafic | `http_requests_total{method, route, status}` |
| Erreurs | `http_request_errors_total{method, route, status}` (ajoutée : réponses 5xx et exceptions) |
| Latence | `http_request_duration_seconds` (histogramme, permet de calculer le 95ᵉ centile) |
| Métier | commandes, chiffre d'affaires, inscriptions, connexions réussies/échouées |
| Version | `boutique_app_info{version}` (ajoutée : savoir quelle version tourne après un déploiement) |
| Système | CPU, mémoire, boucle d'événements et GC de Node.js |

Ces métriques couvrent les « signaux d'or » de la supervision : trafic, erreurs, latence et saturation.

**Protection des données.** Les libellés ne contiennent jamais l'URL reçue, un e-mail ou un identifiant client,
seulement le gabarit de route et le code HTTP ; les tests le vérifient. Comme le chiffre d'affaires est une donnée
commerciale, un jeton facultatif (`METRICS_TOKEN`) permet d'exiger un en-tête `Authorization: Bearer` lorsque
l'application est exposée sur Internet. Sans jeton, l'accès reste libre pour la configuration provisoire de Prometheus.

**Vérification en conditions réelles.** L'application construite a été lancée (`next start`) et interrogée avec `curl` :
Content-Type `text/plain; version=0.0.4`, compteurs incrémentés après chaque appel, réponse 401 sans jeton et 200 avec
le bon jeton lorsque `METRICS_TOKEN` est défini.

## 5. Analyse de qualité avec SonarQube (US12)

SonarQube analyse le code TypeScript à la recherche de bugs, de vulnérabilités, de *code smells* et de duplications,
et importe la couverture produite par Vitest. La configuration (`sonar-project.properties`) définit :

- les sources (`app`, `components`, `lib`, `middleware.ts`) et les tests (`tests/**/*.test.ts`) ;
- le rapport de couverture `coverage/lcov.info` ;
- les exclusions : dépendances, build Next.js, rapports, fichiers publics ;
- l'exclusion des composants d'interface (React, rendu 3D) **du seul calcul de couverture**, car ils ne sont pas
  couverts par des tests unitaires ; ils restent analysés pour les bugs et vulnérabilités.

La Quality Gate standard (*Sonar way*) est conservée sans assouplissement.

**Intégration au pipeline.** Deux étapes ont été ajoutées au `Jenkinsfile` d'Ibtissam, à l'emplacement prévu,
entre les tests et la construction de l'image : l'analyse (`withSonarQubeEnv`) puis l'attente de la Quality Gate
(`waitForQualityGate abortPipeline: true`). Une image dont le code ne respecte pas la Quality Gate n'est donc ni
construite ni publiée sur ECR. Le jeton est stocké dans les *credentials* Jenkins. Les étapes s'activent avec la
variable `SONARQUBE_ENABLED`, pour ne pas bloquer le pipeline avant que le serveur soit installé.

**Exécution locale.** Un serveur SonarQube (Docker, port 9000) et un script PowerShell permettent de lancer l'analyse
sous Windows. Le script corrige une incompatibilité : Vitest écrit sous Windows des chemins avec `\`, que le scanner
Linux ne reconnaît pas (la couverture apparaîtrait à 0 %).

**Résultats de la première analyse** (21/12/2026, commit `2ef72ce`, 3 894 lignes de code, durée 2 min 47 s) :

| Indicateur | Valeur |
|---|---|
| Quality Gate (*Sonar way*) | **Passed** |
| Bugs | 1 (note de fiabilité C) |
| Vulnérabilités | 0 (note de sécurité A) |
| Security Hotspots | 0 |
| Code smells | 4 (note de maintenabilité A, dette estimée 32 min) |
| Couverture | 94,5 % (lignes 96,2 %, branches 89,3 % ; 30 lignes non couvertes sur 793) |
| Duplications | 0,0 % |

**Lecture critique.** La Quality Gate *Sonar way* ne porte que sur le **nouveau code**. Lors d'une première analyse,
il n'existe pas encore de nouveau code de référence : aucune condition n'a donc été évaluée et le statut « Passed »
ne signifie pas à lui seul que le code est exempt de défauts. Les problèmes relevés ont été examinés un par un :

| Fichier | Problème signalé | Responsable | Suite donnée |
|---|---|---|---|
| `lib/server/metrics.ts` | expression régulière à temps d'exécution super-linéaire (règle S8786) | Douaa | **corrigé** : lecture de l'en-tête `Authorization` sans expression régulière, 2 tests ajoutés (commit `17b3459`) |
| `components/ui/product-rail-gallery.tsx:1147` | condition qui renvoie la même valeur dans les deux cas (bug, S3923) | interface (hors périmètre qualité) | signalé à l'équipe |
| `components/tryon3d/cart-drawer.tsx:28` | élément interactif non natif (accessibilité, S6848) | interface | signalé à l'équipe |
| `components/tryon3d/studio.tsx:217` | `tabIndex` sur un élément non interactif (accessibilité, S6845) | interface | signalé à l'équipe |
| `lib/tryon3d/recolor.ts:48` | `parseInt` au lieu de `Number.parseInt` (S7773) | essayage 3D | signalé à l'équipe |

Ces quatre derniers points concernent du code d'interface qui ne relève pas de ma partie : ils n'ont pas été modifiés
sans l'accord de l'équipe.

**Deuxième analyse, après la correction** (21/12/2026, commit `bfd885f`). Cette fois, SonarQube compare au code de la
première analyse : la Quality Gate a réellement évalué ses conditions sur le nouveau code.

| Condition (*Sonar way*, nouveau code) | Seuil | Valeur obtenue | Statut |
|---|---|---|---|
| Couverture du nouveau code | ≥ 80 % | 91,7 % | OK |
| Lignes dupliquées dans le nouveau code | ≤ 3 % | 0,0 % | OK |
| Nouveaux problèmes | 0 | 0 | OK |

**Quality Gate : Passed**, avec 3 conditions vérifiées. Sur l'ensemble du code : 1 bug, 0 vulnérabilité, 0 Security Hotspot,
3 code smells (contre 4 : celui de `lib/server/metrics.ts` a disparu), couverture 94,5 %, duplications 0,0 %.
Les 4 problèmes restants sont ceux du code d'interface listés ci-dessus.

**Analyse dans le pipeline Jenkins** (24/12/2026, exécutée par Safaa sur le serveur Jenkins de l'équipe).
Les étapes SonarQube et Quality Gate ont été activées dans Jenkins. Le build n° 10 a fait la première analyse sur
ce serveur ; le build n° 11 (version `11-544e3a7`) est **vert de bout en bout** : tests, SonarQube, Quality Gate,
image Docker, push ECR et déploiement sur l'EC2. Durée totale : 4 min 02 s, dont 12 s pour l'analyse SonarQube et
moins d'une seconde pour la Quality Gate (le webhook a prévenu Jenkins : statut `PENDING` puis `SUCCESS`,
« Quality gate is 'OK' »). La construction de l'image Docker reste l'étape la plus longue (3 min 01 s).

| Condition (*Sonar way*, nouveau code) | Seuil | Résultat du build n° 11 |
|---|---|---|
| Nouveaux problèmes | 0 | **0** (OK) |
| Couverture du nouveau code | ≥ 80 % | non calculée : pas assez de nouvelles lignes |
| Lignes dupliquées dans le nouveau code | ≤ 3 % | non calculées : même raison |

**Quality Gate : Passed.** Les builds n° 10 et 11 portent sur le **même commit** : il n'y a donc pas de nouveau code
à mesurer, et seule la condition « 0 nouveau problème » a pu être évaluée. Les conditions de couverture et de
duplication s'appliqueront dès qu'un commit modifiera le code.

Valeurs du **code global** (et non du nouveau code) mesurées par ce build :

| Indicateur (ensemble du code) | Valeur |
|---|---|
| Couverture | 89,6 % (sur environ 1 200 lignes à couvrir) |
| Duplications | 0,0 % (sur environ 5 500 lignes) |
| Sécurité | note A, 0 problème |
| Fiabilité | note C, 6 problèmes |
| Maintenabilité | note A, 4 problèmes |
| Taille | environ 4 700 lignes de code |

La couverture globale (89,6 %) est plus basse que lors de mes analyses locales (94,5 %) : entre-temps, le code
des autres parties a été fusionné dans `main`.

**Pourquoi la note C en fiabilité.** SonarQube note la fiabilité de A (aucun problème) à E, d'après le problème le plus
grave : C signifie qu'au moins un problème de fiabilité est de gravité moyenne. L'un des 6 problèmes était déjà relevé
lors de mes analyses locales (`components/ui/product-rail-gallery.tsx`, condition qui renvoie la même valeur dans les
deux cas). Les 5 autres viennent du code fusionné depuis ; leur détail est à relever dans l'onglet *Issues* du serveur
SonarQube de l'équipe (non consulté à la date de rédaction).

Cette note ne fait pas échouer la Quality Gate : *Sonar way* ne bloque que les **nouveaux** problèmes, et le build n° 11
n'en contient aucun. C'est un choix de la méthode *Clean as You Code* : le code existant est amélioré progressivement,
tandis que tout code modifié doit être propre. La Quality Gate n'a pas été assouplie pour obtenir ce résultat.
Corriger ces 6 problèmes ferait remonter la note à A : c'est la première amélioration proposée pour la suite.

Deux corrections ont été nécessaires pour faire fonctionner l'analyse dans Jenkins, trouvées par Safaa :
SonarQube 26.12 n'accepte plus Node.js 20, d'où le passage de l'image Jenkins à Node.js 22 ; et SonarQube bloque
par défaut les webhooks vers une adresse privée, d'où l'autorisation de la seule IP de `host.docker.internal`.
Toutes deux sont intégrées au dépôt et au guide `docs/douaa/07-sonarqube-jenkins.md`.

## 6. Vérifications et résultats

Vérifications exécutées le 21/12/2026 sur la branche `douaa/qualite-metrics` :

| Vérification | Commande | Résultat |
|---|---|---|
| Tests | `npm test` | 11 fichiers, 97 tests, 0 échec |
| Couverture | `npm run test:coverage` | lignes 96,2 % (avant 81,55 %), branches 89,3 %, fonctions 89,4 % |
| Analyse statique | `npm run lint` | 0 erreur (2 avertissements antérieurs dans un composant d'interface) |
| Typage | `npm run typecheck` | 0 erreur |
| Build | `npm run build` | réussi |
| Métriques | `curl http://localhost:3100/api/metrics` sur l'application lancée | 200, format Prometheus, compteurs corrects |
| SonarQube | `scripts/sonar-scan.ps1` | 2 analyses exécutées ; Quality Gate **Passed** avec 3 conditions vérifiées sur le nouveau code (couverture 91,7 %, 0 duplication, 0 nouveau problème) ; problème S8786 corrigé (détail section 5) |
| Pipeline Jenkins | build n° 11 (exécuté par Safaa, 24/12) | **vert** : SonarQube, Quality Gate **Passed** (0 nouveau problème), image, push ECR, déploiement EC2 ; code global : couverture 89,6 %, duplications 0,0 % (détail section 5) |

Vérifications refaites le 24/12/2026 sur `main` (après la fusion du travail de toute l'équipe) : 12 fichiers,
**106 tests**, 0 échec ; couverture des lignes 89,7 % (`npm run test:coverage`) ; lint 0 erreur ; typecheck 0 erreur.

## 7. Difficultés, limites et conclusion

**Difficultés rencontrées.**

- Dépendance de couverture absente de `main` alors qu'elle existait sur une autre branche : résolu par `cherry-pick`.
- Typage en échec sur un poste neuf (client Prisma non généré) : résolu par un script `pretypecheck`.
- Chemins Windows dans le rapport de couverture, illisibles par le scanner Linux : résolu dans le script d'analyse.
- Deux tests en échec juste après `npm ci` sur un poste neuf (client Prisma non généré) : résolu par `pretest`.
- Dans Jenkins : Node.js 20 refusé par SonarQube 26.12 et webhook vers Jenkins bloqué par défaut ; résolus par
  l'image Jenkins en Node.js 22 et l'autorisation d'une seule adresse IP (trouvé par Safaa).
- Format `Nan` (au lieu de `NaN`) produit par `prom-client` pour une métrique de Node.js : sans conséquence,
  Prometheus accepte les deux écritures.

**Limites.**

- Les composants d'interface (React, 3D) ne sont pas couverts par des tests automatisés ; des tests de bout en bout
  (Playwright) seraient la suite logique.
- Les tests utilisent une base simulée : un test d'intégration avec un vrai PostgreSQL (conteneur dans le pipeline)
  vérifierait aussi les migrations.
- SonarQube Community n'analyse qu'une branche ; l'analyse des pull requests demanderait une édition payante ou SonarCloud.
- SonarQube Community ne recherche pas les vulnérabilités d'injection (SQL, XSS) : la note de sécurité A ne couvre pas
  ces failles. La validation des entrées (`lib/validation.ts`, testée) et Prisma (requêtes paramétrées) limitent ce risque.
- Le serveur SonarQube utilise sa base intégrée, prévue pour l'évaluation : suffisante pour le projet, pas pour une production.
- La protection de `main` sur GitHub doit être activée par la propriétaire du dépôt.

**Conclusion.** Le projet dispose d'un cadre de collaboration explicite, d'une suite de 106 tests (couverture des lignes
de 89,7 % sur `main` au 24/12), d'un point de collecte Prometheus complet et sans fuite de données, et d'une Quality
Gate active dans le pipeline Jenkins, qui arrête la livraison avant la construction de l'image en cas d'échec. Ces éléments font de la qualité une étape automatique de la chaîne de livraison plutôt qu'une vérification manuelle.
