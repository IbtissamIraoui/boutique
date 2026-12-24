# Suivi Scrum — modèles

Scrum Master : Douaa · Product Owner : Ibtissam · Équipe : Safaa, Douaa, Ikrame, Ibtissam

Ces documents sont des **modèles vides** : ils ne relatent aucune réunion ni décision.
Les remplir au fur et à mesure (copier un bloc par réunion). Le backlog de référence reste `docs/backlog.md` (Ibtissam).

---

## 1. Tableau de suivi des tâches

Statuts : `À faire` · `En cours` · `En revue` (PR ouverte) · `Fait` (fusionné dans `main` et vérifié) · `Bloqué`

| US | Tâche | Responsable | Pts | Statut | Branche / PR | Dernière mise à jour | Remarque |
|---|---|---|---|---|---|---|---|
| US01 | Dépôt Git | Douaa | 2 | | `douaa/qualite-metrics` | | |
| US02 | Backlog | Ibtissam | 1 | | | | |
| US03 | API Health | Ibtissam | 1 | | | | |
| US04 | Tests | Douaa | 3 | | `douaa/qualite-metrics` | | |
| US05 | API Metrics | Douaa | 3 | | `douaa/qualite-metrics` | | |
| US06 | Dockerfile | Ikrame | 3 | | | | |
| US07 | Docker Compose | Ikrame | 3 | | | | |
| US08 | Kubernetes | Ikrame | 5 | | | | |
| US09 | Terraform | Safaa | 5 | | | | |
| US10 | ECR + IAM | Safaa | 2 | | | | |
| US11 | État S3 | Safaa | 2 | | | | |
| US12 | SonarQube | Douaa | 3 | | `douaa/qualite-metrics` | | |
| US13 | Installation Jenkins | Ibtissam | 3 | | | | |
| US14 | Jenkinsfile | Ibtissam | 5 | | | | |
| US15 | Webhook | Safaa | 2 | | | | |
| US16 | Push ECR | Ibtissam | 3 | | | | |
| US17 | Déploiement EC2 | Safaa | 5 | | | | |
| US18 | Prometheus | Ikrame | 3 | | | | |
| US19 | Grafana | Ikrame | 3 | | | | |
| US20 | Alertes | Ikrame | 2 | | | | |
| — | Chapitres + rapport + slides | toutes | 10 | | | | |

### Avancement (à recalculer à chaque point)

| Membre | Points prévus | Points « Fait » | % |
|---|---|---|---|
| Safaa | 18 | | |
| Douaa | 14 | | |
| Ikrame | 20 | | |
| Ibtissam | 17 | | |
| **Total** | **69** | | |

---

## 2. Point d'avancement (daily / point hebdomadaire)

Durée : 15 minutes maximum. Chacune répond à trois questions ; les discussions longues se font après.

```markdown
### Point du __/__/____ — animé par Douaa
Présentes : ☐ Safaa ☐ Douaa ☐ Ikrame ☐ Ibtissam

| Membre | Fait depuis le dernier point | Prévu jusqu'au prochain | Blocage |
|---|---|---|---|
| Safaa | | | |
| Douaa | | | |
| Ikrame | | | |
| Ibtissam | | | |

Points d'intégration à vérifier : (ex. port de l'application, nom du dépôt ECR, cible Prometheus)
Actions : → reporter dans le registre des blocages ou des décisions
```

---

## 3. Registre des blocages

| # | Date | Blocage | Qui est bloquée | Dépend de | Action | Responsable | Échéance | Résolu le |
|---|---|---|---|---|---|---|---|---|
| B1 | | | | | | | | |
| B2 | | | | | | | | |

Interfaces entre membres à surveiller (d'après la répartition) :

| Lien | Entre | Information à échanger |
|---|---|---|
| Jenkins / Docker | Ibtissam ← Ikrame | chemin et port du `Dockerfile` |
| Jenkins / ECR | Ibtissam ← Safaa | nom du dépôt ECR, région, credential IAM |
| ECR / EC2 | Safaa ↔ Ibtissam | tag d'image déployé |
| Prometheus / Metrics | Ikrame ← Douaa | URL, port, métriques, jeton éventuel (voir `06-transmission-equipe.md`) |
| Jenkins / SonarQube | Ibtissam ↔ Douaa | serveur, jeton, webhook (voir `01-documentation-technique.md`) |

---

## 4. Registre des décisions

Ne noter que des décisions **réellement prises** par l'équipe.

| # | Date | Décision | Raison | Prise par | Impact |
|---|---|---|---|---|---|
| D1 | | | | | |
| D2 | | | | | |

Propositions en attente de validation par l'équipe (issues de mon travail, **non encore décidées**) :

- Adopter les règles de `CONTRIBUTING.md` (branches `<prénom>/<sujet>`, une relecture par PR).
- Activer la protection de `main` sur GitHub (Ibtissam).
- Activer les étapes SonarQube dans Jenkins (`SONARQUBE_ENABLED=true`) une fois le serveur configuré.
- Définir `METRICS_TOKEN` si `/api/metrics` est exposé publiquement sur EC2.
- Choisir le port de Grafana (conflit possible avec le port 3000 de l'application).

---

## 5. Rétrospective

Format « Garder / Arrêter / Essayer ». Durée : 45 minutes.

```markdown
### Rétrospective du __/__/____ — animée par Douaa
Présentes : ☐ Safaa ☐ Douaa ☐ Ikrame ☐ Ibtissam

1. Rappel de l'objectif du sprint et du résultat (5 min)
   - Points prévus : __ · Points terminés : __

2. Chacune écrit ses idées (10 min)

| À garder | À arrêter | À essayer |
|---|---|---|
| | | |

3. Regroupement et vote (10 min) — 3 votes par personne

4. Actions retenues (15 min) — 2 ou 3 maximum

| Action | Responsable | Vérifiée au prochain point |
|---|---|---|
| | | |

5. Mot de la fin (5 min)
```

---

## 6. Préparation de la répétition générale

| Élément | Responsable | Prêt ? |
|---|---|---|
| Date, heure et salle réservées | Douaa | ☐ |
| Scénario validé par chacune (`03-scenario-demonstration.md`) | toutes | ☐ |
| Commandes et URL des parties « À confirmer » complétées | Safaa, Ikrame, Ibtissam | ☐ |
| Slides | Ibtissam | ☐ |
| Rapport assemblé | Safaa | ☐ |
| Captures de secours | chacune pour sa partie | ☐ |
| Liste de vérification (`04-repetition-generale.md`) parcourue | Douaa | ☐ |

### Date de la répétition — proposition du 24/12/2026 (pas encore validée)

Durée prévue : **1 h 30** (deux passages chronométrés de 14 min, retours, correction des points bloquants).
Prérequis : séance SonarQube dans Jenkins faite avant (`07-sonarqube-jenkins.md`), pour répéter avec le vrai pipeline.
Lieu : poste de Safaa (Jenkins), en présentiel ou en visio avec partage d'écran.

| Créneau proposé | Safaa | Ikrame | Ibtissam | Douaa |
|---|---|---|---|---|
| Lundi 28/12, 14 h – 15 h 30 | ☐ | ☐ | ☐ | ☑ |
| Mardi 29/12, 14 h – 15 h 30 | ☐ | ☐ | ☐ | ☑ |
| Mercredi 30/12, 10 h – 11 h 30 | ☐ | ☐ | ☐ | ☑ |

Date retenue : **à compléter après les réponses** (le créneau où les quatre cases sont cochées).
À vérifier : la date de la présentation au professeur, pour garder au moins 2 jours de marge après la répétition.
