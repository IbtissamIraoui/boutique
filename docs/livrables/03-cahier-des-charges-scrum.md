# Cahier des charges (format Scrum) — Maison Atlas

## 1. Contexte et objectif

**Maison Atlas** est une boutique de vêtements en ligne : catalogue par rayons, comptes clients, commandes et cabine d'essayage 3D.
L'application existe ; le projet consiste à construire tout ce qui l'entoure pour la **livrer automatiquement, de façon fiable,
et la surveiller en production**.

**Objectif produit** : chaque modification fusionnée dans `main` est testée, emballée, publiée et déployée sur AWS
sans action manuelle, puis surveillée.

**Critères de réussite**
- Un `git push` déclenche le pipeline sans intervention.
- Aucune image n'est publiée si un test, l'analyse de qualité ou le test de fumée échoue.
- L'infrastructure se recrée à l'identique avec Terraform.
- Une panne de l'application déclenche une alerte en moins de 2 minutes.
- Aucun secret n'est présent dans le dépôt Git.

## 2. Périmètre

| Inclus | Hors périmètre |
|---|---|
| Intégration continue (Jenkins), tests, qualité (SonarQube) | Paiement par carte |
| Conteneurs (Docker, Compose), orchestration (Kubernetes) | Nom de domaine et certificat HTTPS |
| Infrastructure AWS en code (Terraform), registre ECR, IAM | Haute disponibilité multi-serveurs |
| Déploiement automatique sur EC2 | Envoi des alertes par e-mail (Alertmanager) |
| Supervision (Prometheus, Grafana, alertes) | |

## 3. Équipe et rôles Scrum

| Membre | Rôle Scrum | Domaine technique | Points |
|---|---|---|---|
| **Ibtissam** | Product Owner | Backlog, API Health, Jenkins, Jenkinsfile, push ECR | 13 |
| **Douaa** | Scrum Master | Git, tests, API Metrics, SonarQube | 11 |
| **Safaa** | Équipe de développement | Terraform, ECR + IAM, état S3, webhook, déploiement EC2 | 16 |
| **Ikrame** | Équipe de développement | Dockerfile, Compose, Kubernetes, Prometheus, Grafana, alertes | 19 |

- Le **Product Owner** priorise le backlog, rédige les critères d'acceptation et valide les livraisons.
- Le **Scrum Master** anime les points d'avancement, lève les blocages et tient le suivi (`docs/douaa/05-suivi-scrum.md`).
- L'**équipe** travaille en parallèle, une branche par membre, fusion par pull request relue.

## 4. Product Backlog

20 user stories, 59 points, au format *En tant que … je veux … afin de …*.
Détail et critères d'acceptation : [`docs/backlog.md`](../backlog.md).

| Priorité | User stories |
|---|---|
| **Haute** (nécessaire à la chaîne) | US01 Git, US02 Backlog, US03 Health, US04 Tests, US06 Dockerfile, US09 Terraform, US10 ECR + IAM, US13 Jenkins, US14 Jenkinsfile, US16 Push ECR, US17 Déploiement EC2 |
| **Moyenne** | US05 Metrics, US07 Compose, US11 État S3, US12 SonarQube, US15 Webhook, US18 Prometheus, US19 Grafana |
| **Basse** | US08 Kubernetes, US20 Alertes |

## 5. Découpage en sprints

Sprints reconstitués à partir de l'historique Git du dépôt.

| Sprint | Dates | Objectif | Livré (code fusionné dans `main`) |
|---|---|---|---|
| **Sprint 0** | 07 → 17/12 | Application de base et organisation | Application Next.js, backend, cabine 3D ; US02 Backlog, US03 Health |
| **Sprint 1** | 18 → 21/12 | Intégration continue et qualité | US13 Jenkins, US14 Jenkinsfile (build vert), US01 Git, US04 Tests, US05 Metrics, US12 SonarQube (analyse) |
| **Sprint 2** | 22 → 24/12 | Infrastructure, conteneurs, supervision, intégration | US06, US07, US08, US09, US10, US11, US15, US17, US18, US19, US20 ; PR n°3 à n°9 fusionnées |
| **Sprint 3** | à partir du 25/12 | Mise en production et soutenance | Validation de US16, US17, US09 à US11 et US12 sur AWS ; répétition et démonstration |

## 6. Définition de « Fini »

Une user story est **Fini** quand :
1. son code est fusionné dans `main` par une pull request relue par un autre membre ;
2. ses critères d'acceptation du backlog sont vérifiés ;
3. le pipeline Jenkins est vert (lint, typecheck, tests) ;
4. aucun secret n'est ajouté au dépôt ;
5. sa documentation est à jour (`docs/` ou `README` du dossier concerné) ;
6. elle a été exécutée au moins une fois en conditions réelles (pas seulement écrite).

## 7. Avancement au 24/12/2026

| Statut | User stories | Points |
|---|---|---|
| Fini | US01, US02, US03, US04, US05, US06, US07, US13, US14, US15, US18, US19, US20 | 34 / 59 |
| Code livré, validation en cours | US08, US09, US10, US11, US12, US16, US17 | 25 / 59 |

Le code des 20 user stories est dans `main`. Les 7 restantes attendent leur exécution réelle :
`terraform apply` sur AWS (US09 à US11), premier push ECR et déploiement (US16, US17), SonarQube activé dans Jenkins (US12)
et déploiement sur un cluster Kubernetes (US08).

## 8. Risques et décisions

| Risque | Impact | Réponse |
|---|---|---|
| Jenkins sur un poste personnel | le webhook s'arrête si le poste se met en veille | `caffeinate` sur Mac ; plan B : Jenkins sur le PC d'Ibtissam |
| Conflits entre branches parallèles | intégration lente | conventions fixées dès le début (port, Dockerfile, ECR, credentials) |
| Coût AWS | facturation de l'IP publique | alerte de budget à 5 $, `terraform destroy` après la démonstration |
| Fuite de secrets | compromission du compte AWS | aucun secret dans Git, credentials Jenkins, IAM minimal |
| Site en HTTP sur l'EC2 | cookie de session refusé | `COOKIE_SECURE=false` documenté ; HTTPS hors périmètre |

Décisions marquantes : Jenkins en conteneur avec accès au Docker de l'hôte ; étapes Docker et ECR conditionnelles pour ne pas bloquer
les autres membres ; module Terraform du webhook gardé comme documentation (webhook créé à la main) ; historique Git nettoyé le 23/12.

## 9. Livrables

| Livrable | Emplacement |
|---|---|
| Cahier des charges Scrum | ce document |
| Backlog | `docs/backlog.md` |
| Architecture | `docs/livrables/01-architecture.md` |
| Guide d'installation et d'utilisation | `docs/livrables/02-guide-installation.md` |
| Fichiers clés du pipeline et de l'infrastructure | `docs/livrables/04-fichiers-cles.md` |
| Chapitres du rapport | `docs/rapport/`, `docs/douaa/02-chapitre-rapport.md`, `docs/ikrame/02-chapitre-rapport.md`, `infra/README.md` |
| Scénario de démonstration | `docs/douaa/03-scenario-demonstration.md` |
| Présentation (15 min, 15 slides) | https://claude.ai/artifact/349KtAQWGqniUmEhLH7pZh (exportable en PowerPoint et PDF) |
