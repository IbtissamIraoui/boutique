# Répétition générale — liste de vérification

Organisée par Douaa (Scrum Master). Date : ____ · Heure : ____ · Lieu : ____
Présentes : ☐ Safaa ☐ Douaa ☐ Ikrame ☐ Ibtissam

## 1. Déroulé de la répétition (≈ 1 h 15)

| Étape | Durée | Contenu |
|---|---|---|
| Installation | 15 min | lancer les services (section 3), vérifier les points de la section 4 |
| Passage complet chronométré | 25 min | deux passages de la présentation (13 min 30) avec le bloc de démonstration de 2 min, en suivant `03-scenario-demonstration.md` |
| Retours | 10 min | ce qui a dépassé le temps, ce qui n'était pas clair |
| Questions du professeur | 15 min | chacune répond à 2 ou 3 questions de la section 5 |
| Test des secours | 10 min | couper un service (ex. SonarQube) et basculer sur les captures |

Chronométrage : ______ (une personne qui ne présente pas à ce moment-là).

## 2. Matériel

- [ ] PC de démonstration chargé + chargeur
- [ ] Deuxième PC prêt (dépôt cloné, `npm ci` fait)
- [ ] Adaptateur HDMI / USB-C testé sur le vidéoprojecteur
- [ ] Partage de connexion (téléphone) si le réseau de la salle bloque AWS ou GitHub
- [ ] Captures d'écran de secours (dossier partagé)
- [ ] Rapport et slides (Ibtissam) en PDF, hors ligne
- [ ] Taille de police du terminal et du navigateur agrandie (lisible au fond de la salle)

## 3. Services à lancer (dans cet ordre)

| # | Service | Commande | Vérification | Responsable |
|---|---|---|---|---|
| 1 | Docker Desktop | lancer l'application | `docker info` | chacune |
| 2 | SonarQube | `docker compose -f sonar/docker-compose.yml up -d` | `curl.exe -s http://localhost:9000/api/system/status` → `UP` (≈ 2 min) | Douaa |
| 3 | Jenkins | `cd jenkins; docker compose up -d` | `http://localhost:8080` | Ibtissam |
| 4 | Application, base, Prometheus, Grafana | `docker compose up -d --build` (à la racine) puis `docker compose ps` | `http://localhost:3000/api/health` → `"status":"ok"` | Ikrame |
| 5 | Prometheus / Grafana | lancés par la ligne 4 | `http://localhost:9090/targets` : `boutique` UP ; `http://localhost:3001` : dossier *Maison Atlas* | Ikrame |
| 6 | Infrastructure AWS | EC2 démarrée, tunnel ngrok actif pour le webhook (À confirmer avec Safaa : US17 en cours) | `http://<IP Elastic de l'EC2>` (port 80) | Safaa |

Ports utilisés : application 3000, Grafana **3001**, Jenkins 8080, SonarQube 9000, Prometheus 9090.
Port déjà pris : `$env:APP_PORT='3100'; docker compose up -d` (aussi `GRAFANA_PORT`, `PROMETHEUS_PORT`, `JENKINS_PORT`).

## 4. Vérifications avant de commencer

- [ ] `git switch main; git pull` sur le PC de démonstration
- [ ] `npm run test:coverage` → 106 tests (ou plus) réussis
- [ ] `curl.exe -s http://localhost:3000/api/metrics` → texte Prometheus
- [ ] SonarQube : dernière analyse visible, Quality Gate affichée
- [ ] Jenkins : dernier build vert, rapport de tests présent
- [ ] Prometheus : cible UP ; Grafana : tableau de bord rempli
- [ ] AWS : image dans ECR, application accessible sur EC2
- [ ] Aucun secret visible : fermer `.env`, credentials, consoles inutiles
- [ ] Notifications du PC désactivées (mode « Ne pas déranger »)

## 5. Questions possibles du professeur

### Sur ma partie (Douaa) — à maîtriser

1. **Pourquoi une base simulée dans les tests ?** Les tests restent rapides, reproductibles et n'ont pas besoin de PostgreSQL dans Jenkins. Limite : les migrations et requêtes SQL réelles ne sont pas testées ; un test d'intégration avec un conteneur PostgreSQL serait l'étape suivante.
2. **Qu'est-ce que la couverture de code et quelle est la vôtre ?** Le pourcentage de lignes exécutées par les tests : 96,2 % des lignes du code serveur (lib, API, middleware) lors de ma PR ; 89,7 % sur `main` au 24/12, après l'ajout du code des autres parties (vérifier le chiffre du jour avec `npm run test:coverage`). Une forte couverture ne garantit pas l'absence de bugs : j'ai vérifié que les tests échouent quand on introduit un défaut.
3. **Pourquoi exclure les composants de la couverture SonarQube ?** Ils ne sont pas testés unitairement (interface 3D) ; les inclure ferait chuter le pourcentage sans refléter la qualité des tests existants. Ils restent analysés pour les bugs et vulnérabilités. C'est un choix documenté, pas une désactivation de contrôle.
4. **Qu'est-ce qu'une Quality Gate ?** Un ensemble de seuils (nouveaux bugs, vulnérabilités, couverture et duplications du nouveau code) ; si elle échoue, `waitForQualityGate abortPipeline: true` arrête le pipeline avant la création de l'image.
5. **Comment Jenkins connaît-il le résultat de SonarQube ?** L'analyse est asynchrone : SonarQube appelle le webhook `/sonarqube-webhook/` de Jenkins à la fin du traitement.
6. **Différence entre counter, gauge et histogram ?** Un counter ne fait qu'augmenter (requêtes) ; une gauge monte et descend (mémoire, version) ; un histogram répartit des mesures dans des seaux (durées) et permet de calculer des centiles.
7. **Comment calculer le taux d'erreurs ?** `rate(http_request_errors_total[5m]) / rate(http_requests_total[5m])`.
8. **Pourquoi le libellé `route` et pas l'URL ?** Pour limiter le nombre de séries (cardinalité) et ne jamais exposer de données personnelles présentes dans l'URL.
9. **Prometheus « pull » ou « push » ?** Pull : Prometheus vient lire `/api/metrics` à intervalle régulier.
10. **Pourquoi `/api/metrics` n'est-il pas protégé par défaut ?** Il est destiné au réseau interne ; un jeton (`METRICS_TOKEN`) est prévu pour une exposition publique.
11. **Comment gérez-vous les conflits Git ?** Branches courtes, `git merge origin/main` régulier, résolution en local, tests relancés avant la PR.
12. **Que faire si un secret est committé ?** Le révoquer immédiatement ; le supprimer de l'historique ne suffit pas, il a pu être copié.
13. **Rôle du Scrum Master ?** Faciliter les rituels, suivre les blocages, protéger l'équipe des interruptions ; il ne décide pas des priorités (c'est le Product Owner).

### Sur le projet en général (toute l'équipe)

- Pourquoi Jenkins plutôt que GitHub Actions ?
- Pourquoi ECR et EC2 plutôt qu'un autre service ?
- Que se passe-t-il si le déploiement échoue ? Comment revenir à la version précédente (tag ECR) ?
- Où sont stockés les secrets ? Qui y a accès ?
- Pourquoi stocker l'état Terraform dans S3 ?
- Différence entre Docker Compose et Kubernetes dans votre projet ?
- Comment l'équipe s'est-elle organisée ? Combien de sprints ? Qu'est-ce qui a été difficile ?

## 6. Ce que Douaa doit maîtriser

- [ ] Lancer les tests et lire le résumé de couverture
- [ ] Expliquer un test de `tests/routes.test.ts` et un test de `tests/metrics.test.ts`
- [ ] Lire la sortie de `/api/metrics` (HELP, TYPE, libellés, valeur)
- [ ] Démarrer SonarQube, se connecter, lire la Quality Gate et ses conditions
- [ ] Montrer où se trouvent les étapes SonarQube dans le `Jenkinsfile`
- [ ] Expliquer `sonar-project.properties` (sources, tests, LCOV, exclusions)
- [ ] Expliquer la stratégie de branches et ouvrir une pull request
- [ ] Présenter le suivi Scrum (vélocité, blocages, décisions) à partir des documents réellement remplis

## 7. Après la répétition

| Problème constaté | Action | Responsable | Pour le |
|---|---|---|---|
| | | | |
| | | | |
