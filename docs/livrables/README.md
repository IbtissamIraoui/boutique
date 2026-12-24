# Livrables — Maison Atlas (projet DevOps)

| # | Livrable | Fichier |
|---|---|---|
| 1 | Architecture de la chaîne CI/CD et de l'infrastructure | [`01-architecture.md`](01-architecture.md) · [schéma en boucle](boucle-devops.png) |
| 2 | Guide d'installation et d'utilisation | [`02-guide-installation.md`](02-guide-installation.md) · [PDF](guide-installation.pdf) · [Word](guide-installation.docx) |
| 3 | Cahier des charges au format Scrum | [`03-cahier-des-charges-scrum.md`](03-cahier-des-charges-scrum.md) |
| 4 | Fichiers clés : pipeline, Docker, YAML, Terraform | [`04-fichiers-cles.md`](04-fichiers-cles.md) |
| 5 | Backlog (20 user stories, 59 points) | [`../backlog.md`](../backlog.md) |
| 6 | Scénario de démonstration | [`../douaa/03-scenario-demonstration.md`](../douaa/03-scenario-demonstration.md) |
| 7 | Présentation de soutenance (19 slides, 14 min, notes incluses) | [PowerPoint](presentation-maison-atlas.pptx) · [PDF](presentation-maison-atlas.pdf) |

Chapitres du rapport : [CI/CD](../rapport/chapitre-cicd.md) (Ibtissam) · [Qualité](../douaa/02-chapitre-rapport.md) (Douaa) ·
[Conteneurs et supervision](../ikrame/02-chapitre-rapport.md) (Ikrame) · [Infrastructure AWS](../../infra/README.md) (Safaa).

## Reste à faire avant la soutenance

| Tâche | Qui |
|---|---|
| `terraform apply`, credentials `aws-ecr` et `ec2-ssh`, variable `EC2_HOST` dans Jenkins | Safaa |
| Premier build complet sur `main` : push ECR puis déploiement EC2 | Safaa, Ibtissam |
| Activer SonarQube dans Jenkins (`SONARQUBE_ENABLED=true`) | Douaa, Ibtissam |
| Lancer Kubernetes sur un cluster (Docker Desktop) et faire une capture | Ikrame |
| Captures d'écran pour le rapport et la présentation | tout le monde |
| Vidéo de secours de la démonstration | tout le monde |
| `terraform destroy` après la soutenance | Safaa |
