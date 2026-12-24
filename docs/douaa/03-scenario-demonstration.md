# Scénario de démonstration — présentation au professeur

Préparé par Douaa (Scrum Master). Mis à jour le 24/12/2026.
Durée : **14 minutes** de présentation, pour un créneau de **15 minutes maximum** (1 minute de marge, questions en plus).
Commandes et adresses reprises des documentations de l'équipe (`docs/ikrame/`, `infra/README.md`, `jenkins/README.md`, `docs/rapport/chapitre-cicd.md`).
Les points marqués **« À confirmer »** dépendent d'étapes pas encore validées en conditions réelles (voir `docs/backlog.md`, avancement au 24/12).

## Fil conducteur

« Une modification de code part de GitHub, passe les tests et la Quality Gate dans Jenkins, devient une image Docker
publiée sur ECR, est déployée sur EC2, puis est surveillée par Prometheus et Grafana. »

## Ordre de passage et minutage

| # | Qui | Début | Durée | Sujet |
|---|---|---|---|---|
| 0 | Ibtissam | 0:00 | 1 min 30 | Introduction, application, backlog |
| 1 | Douaa | 1:30 | 3 min | Git, tests, métriques, SonarQube |
| 2 | Ibtissam | 4:30 | 2 min 30 | Pipeline Jenkins, push ECR |
| 3 | Safaa | 7:00 | 2 min 30 | Terraform, AWS, webhook, déploiement EC2 |
| 4 | Ikrame | 9:30 | 3 min | Docker, Compose, Kubernetes, Prometheus, Grafana, alertes |
| 5 | Douaa | 12:30 | 1 min 30 | Bilan Scrum et conclusion |
| | | **14:00** | | fin — 1 min de marge avant 15:00 |

Règle : une seule démonstration en direct par personne ; tout le reste en captures ou en onglets déjà ouverts.
Chronométreuse : la personne qui ne parle pas à ce moment-là lève la main 30 s avant la fin de chaque créneau.

---

## 0. Ibtissam — Introduction (1 min 30)

| Montrer | Page | Résultat attendu |
|---|---|---|
| L'application | `http://localhost:3000` (ou l'EC2, voir partie 3) | page d'accueil Maison Atlas |
| Le backlog | `docs/backlog.md` sur GitHub | 20 user stories, 59 points, avancement au 24/12 |
| L'architecture | schéma du rapport | GitHub → Jenkins → ECR → EC2 → supervision |

## 1. Douaa — Qualité (3 min)

| Temps | Montrer | Commande / page | Résultat attendu |
|---|---|---|---|
| 30 s | Règles Git | GitHub : `CONTRIBUTING.md`, liste des pull requests fusionnées | une branche par personne, fusion par PR |
| 1 min | Tests **en direct** | `npm run test:coverage` | `Tests 106 passed`, résumé de couverture |
| 45 s | Métriques | `curl.exe -s http://localhost:3000/api/metrics \| Select-String "^http_\|^boutique_"` (application lancée par `docker compose`) | `http_requests_total`, `http_request_errors_total`, `boutique_app_info` |
| 45 s | SonarQube | `http://localhost:9000/dashboard?id=boutique` (onglet ouvert) | Quality Gate **Passed**, 3 conditions vérifiées sur le nouveau code |

Message clé : « Une Quality Gate en échec arrête le pipeline avant la création de l'image Docker. »
Si les étapes SonarQube ont été activées dans Jenkins (voir `07-sonarqube-jenkins.md`), le montrer dans la partie 2 plutôt qu'ici.

## 2. Ibtissam — CI/CD (2 min 30)

| Montrer | Page | Résultat attendu |
|---|---|---|
| Jenkins | `http://localhost:8080`, job `boutique`, *Stage View* | dernier build vert |
| Étapes | *Stage View* | Install → Qualité → Tests → SonarQube → Quality Gate → Image → Test de fumée → Push ECR → Déploiement EC2 |
| Rapport de tests | onglet *Test Result* du build | 106 tests |
| Quality Gate | étape *Quality Gate* | verte — **À confirmer** : nécessite la configuration SonarQube dans Jenkins |
| Image publiée | artefact `ecr-image.txt` | tag dans ECR — **À confirmer** : US16 en cours (credential `aws-ecr`) |

## 3. Safaa — Infrastructure AWS (2 min 30)

| Montrer | Commande / page | Résultat attendu |
|---|---|---|
| Code Terraform | `infra/aws/` (modules network, ec2, ecr, iam) | une seule commande pour toute l'infrastructure |
| Plan | `terraform plan` dans `infra/aws` (sortie enregistrée) | aucun changement si l'infrastructure est à jour |
| Webhook | GitHub → *Settings → Webhooks* | dernière livraison en vert (tunnel ngrok actif) |
| Déploiement | `http://<IP Elastic de l'EC2>` (port 80) | la boutique en ligne |

**À confirmer** : `terraform apply` et le déploiement EC2 sont « En cours » au 24/12. Si ce n'est pas validé avant la présentation, montrer `terraform plan` et le code de `deploy/deploy.sh` (migrations, santé, retour arrière).

## 4. Ikrame — Conteneurs et supervision (3 min)

| Montrer | Commande / page | Résultat attendu |
|---|---|---|
| Compose | `docker compose ps` (lancé **avant** la séance) | `app`, `db`, `prometheus`, `grafana` en cours d'exécution |
| Prometheus | `http://localhost:9090/targets` | cible `boutique` **UP** |
| Grafana | `http://localhost:3001` | dossier *Maison Atlas* : requêtes, erreurs, latence |
| Alerte **en direct** | `docker compose stop app`, puis `http://localhost:9090/alerts` | `BoutiqueInaccessible` *Pending* puis *Firing* (≈ 1 min 30) ; ensuite `docker compose start app` |
| Kubernetes | `kubectl -n maison-atlas get pods,svc` ou capture | 2 pods `boutique` + 1 pod `db` en `Running` — **À confirmer** : US08 en cours |

Conseil : lancer l'arrêt de l'application **au début** de la partie 4, pour que l'alerte passe à *Firing* pendant que Grafana est montré.

## 5. Douaa — Bilan (1 min 30)

- Avancement réel : points « Fait » / 59 d'après `docs/backlog.md` le jour de la présentation.
- Ce qui a marché et ce qui a été difficile : uniquement ce qui a été dit lors de la rétrospective de l'équipe.
- Pistes : tests de bout en bout, PostgreSQL dans le pipeline, analyse SonarQube des pull requests.

---

## Points à vérifier avant la présentation

- [ ] `git switch main; git pull` puis `npm ci` sur le PC de démonstration
- [ ] `npm run test:coverage` → 106 tests réussis (ou le nombre à jour)
- [ ] `docker compose up -d --build` lancé 10 min avant ; `docker compose ps` tout en marche
- [ ] SonarQube démarré (`docker compose -f sonar/docker-compose.yml up -d`, ≈ 2 min), dashboard ouvert
- [ ] Jenkins démarré, dernier build vert, tunnel ngrok actif si le webhook est montré
- [ ] Prometheus : cible UP ; Grafana : tableau de bord rempli
- [ ] Onglets ouverts dans l'ordre du scénario ; police agrandie
- [ ] Captures de secours prêtes (voir ci-dessous)
- [ ] Aucun secret à l'écran (`.env`, credentials Jenkins, sorties `terraform output` sensibles, console AWS)

## Solutions de secours

| Si … ne répond pas | Alors |
|---|---|
| L'application sur EC2 | application locale `http://localhost:3000` + capture de l'EC2 |
| `/api/metrics` | capture de la sortie + `npm test` (les 18 tests de `metrics.test.ts`) |
| SonarQube | captures du tableau de bord et de la Quality Gate |
| Jenkins | captures du *Stage View* et de *Test Result* ; tests lancés en direct |
| AWS | sortie de `terraform plan` enregistrée, captures ECR et EC2 |
| Prometheus / Grafana | captures ; `curl` direct sur `/api/metrics` |
| L'alerte tarde à passer en *Firing* | capture de l'alerte *Firing* ; enchaîner sans attendre |
| Le réseau de la salle | tout en local (Docker Desktop) ; partage de connexion pour GitHub |
| Le PC de démonstration | deuxième PC avec le dépôt cloné et `npm ci` fait |

Captures : dans un dossier partagé **hors du dépôt** (elles peuvent contenir des identifiants de compte AWS).
