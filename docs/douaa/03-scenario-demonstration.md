# Scénario de démonstration — présentation au professeur

Préparé par Douaa (Scrum Master). Durée cible : **20 minutes** + questions.
Les parties des autres membres sont proposées d'après la répartition du groupe :
**chaque passage marqué « À confirmer » doit être validé par la personne concernée** (commandes, URL, ports, noms réels).

## Fil conducteur

« Une modification de code part de GitHub, passe les tests et la Quality Gate dans Jenkins, devient une image Docker
publiée sur ECR, est déployée sur EC2, puis est surveillée par Prometheus et Grafana. »

On suit **un seul changement visible** du début à la fin (par exemple, modifier un texte de la page d'accueil),
pour que le professeur voie toute la chaîne.

## Ordre de passage

| # | Qui | Durée | Sujet |
|---|---|---|---|
| 0 | Ibtissam | 2 min | Introduction, application, backlog (Product Owner) |
| 1 | Douaa | 4 min | Git, tests, métriques, SonarQube |
| 2 | Ibtissam | 4 min | Jenkins : pipeline déclenché, étapes, push ECR |
| 3 | Safaa | 4 min | Terraform, AWS (ECR, IAM, S3), webhook, déploiement EC2 |
| 4 | Ikrame | 4 min | Docker, Compose, Kubernetes, Prometheus, Grafana, alertes |
| 5 | Douaa | 2 min | Bilan Scrum, rétrospective, conclusion |

> Ordre à valider en réunion. Variante possible : Safaa (infrastructure) avant Ibtissam si l'on préfère présenter
> l'environnement AWS avant le pipeline.

---

## 0. Ibtissam — Introduction (À confirmer)

| Montrer | Commande / page | Résultat attendu |
|---|---|---|
| L'application en ligne | `http://<IP-EC2>:3000` (ou local `http://localhost:3000`) | page d'accueil Maison Atlas |
| Le backlog | `docs/backlog.md` sur GitHub | 20 user stories, responsables, statuts |
| L'architecture | schéma du rapport (Safaa) | chaîne GitHub → Jenkins → ECR → EC2 → supervision |

## 1. Douaa — Qualité (4 min)

| # | Montrer | Commande / page | Résultat attendu |
|---|---|---|---|
| 1 | Règles Git | GitHub : `CONTRIBUTING.md`, onglet *Branches*, une pull request fusionnée | branches `<prénom>/<sujet>`, PR relue |
| 2 | Lancer les tests | `npm run test:coverage` | `Tests 95 passed`, couverture ≈ 96 % |
| 3 | Un test parlant | ouvrir `tests/routes.test.ts`, test « prix de la base (jamais celui du navigateur) » | expliquer la règle métier protégée |
| 4 | Métriques en direct | `curl.exe -s http://localhost:3000/api/metrics \| Select-String "^http_\|^boutique_"` | séries `http_requests_total`, `http_request_errors_total`, etc. |
| 5 | Le compteur bouge | ouvrir `http://localhost:3000/catalogue`, se connecter avec un mauvais mot de passe, relancer la commande 4 | `boutique_logins_total{result="failure"}` augmente |
| 6 | SonarQube | `http://localhost:9000/dashboard?id=boutique` | Quality Gate, couverture importée |
| 7 | Quality Gate dans Jenkins | build Jenkins, étapes *SonarQube* et *Quality Gate* | étapes vertes |

Message clé : « La qualité est vérifiée automatiquement : une Quality Gate en échec arrête le pipeline avant la création de l'image. »

## 2. Ibtissam — CI/CD (À confirmer)

| Montrer | Commande / page | Résultat attendu |
|---|---|---|
| Jenkins | `http://localhost:8080`, job `boutique` | historique des builds |
| Déclenchement | `git push` d'un petit changement sur `main` (via PR fusionnée) | nouveau build lancé par le webhook |
| Étapes | *Stage View* / Blue Ocean | Install → Qualité → Tests → SonarQube → Quality Gate → Image → Test de fumée → Push ECR |
| Rapport de tests | onglet *Test Result* du build | 95 tests |
| Image publiée | artefact `ecr-image.txt` | `<compte>.dkr.ecr.eu-west-3.amazonaws.com/boutique:<tag>` |

## 3. Safaa — Infrastructure AWS (À confirmer)

| Montrer | Commande / page | Résultat attendu |
|---|---|---|
| Code Terraform | dossier Terraform du dépôt | ressources ECR, IAM, EC2, état dans S3 |
| Plan | `terraform plan` | aucun changement si l'infrastructure est à jour |
| ECR | console AWS → ECR → `boutique` | image avec le tag du build |
| Webhook | GitHub → *Settings → Webhooks* | dernière livraison en 200 |
| Déploiement | `http://<IP-EC2>:3000` | la modification visible en ligne |

## 4. Ikrame — Conteneurs et supervision (À confirmer)

| Montrer | Commande / page | Résultat attendu |
|---|---|---|
| Dockerfile | `Dockerfile` (multi-étapes) | image légère, port 3000 |
| Compose | `docker compose up -d` | application + base + Prometheus + Grafana |
| Kubernetes | `kubectl get pods,svc` | pods `Running` |
| Prometheus | `http://localhost:9090/targets` | cible `boutique` en **UP** |
| Grafana | `http://localhost:3001` (port à confirmer) | tableau de bord : requêtes, erreurs, latence |
| Alerte | règle sur `http_request_errors_total` | alerte visible ou simulée |

## 5. Douaa — Bilan (2 min)

- Vélocité : points prévus / points réalisés (tableau de suivi Scrum).
- Ce qui a bien marché, ce qui a été difficile (rétrospective réelle de l'équipe).
- Pistes : tests de bout en bout, PostgreSQL dans le pipeline, analyse SonarQube des pull requests.

---

## Points à vérifier avant la présentation

- [ ] Branche `douaa/qualite-metrics` fusionnée dans `main` (sinon présenter depuis la branche)
- [ ] `npm ci` fait sur le PC de démonstration ; `npm run test:coverage` passe
- [ ] Application lancée (`npm run dev` ou EC2) et `/api/metrics` répond
- [ ] SonarQube démarré, analyse **récente** visible, mot de passe admin connu de Douaa
- [ ] Jenkins démarré, dernier build vert, étapes SonarQube activées (`SONARQUBE_ENABLED=true`)
- [ ] Prometheus voit la cible `boutique` (UP)
- [ ] Onglets du navigateur ouverts dans l'ordre du scénario
- [ ] Captures d'écran de secours prêtes (voir ci-dessous)
- [ ] Aucun secret visible à l'écran (fichiers `.env`, credentials Jenkins, console AWS)

## Solutions de secours

| Si … ne répond pas | Alors |
|---|---|
| L'application sur EC2 | montrer l'application locale (`npm run dev`) et la capture de l'application en ligne |
| `/api/metrics` | montrer le fichier de sortie enregistré et le test `tests/metrics.test.ts` qui passe |
| SonarQube (démarrage long ~2 min) | le lancer **avant** la séance ; sinon captures du tableau de bord et de la Quality Gate |
| Jenkins | captures du *Stage View* d'un build réussi et de *Test Result* ; lancer `npm run test:coverage` en direct |
| AWS (droits, facturation, réseau) | captures de la console ECR/EC2 et sortie de `terraform plan` enregistrée |
| Prometheus / Grafana | captures du tableau de bord ; `curl` direct sur `/api/metrics` |
| Le réseau de la salle | tout montrer en local (Docker Desktop) ; prévoir un partage de connexion |
| Le PC de démonstration | deuxième PC avec le dépôt cloné et `npm ci` déjà fait |

Dossier de captures proposé : un dossier partagé hors du dépôt (les captures peuvent contenir des identifiants de compte AWS).
