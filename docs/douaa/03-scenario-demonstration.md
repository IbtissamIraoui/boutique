# Scénario de démonstration — présentation au professeur

Préparé par Douaa (Scrum Master). Mis à jour le 24/12/2026, aligné sur la présentation d'Ibtissam
(`docs/livrables/presentation-maison-atlas.pdf`, 19 slides), à sa demande.
Durée : **13 min 30** d'après la slide 2, pour un créneau de **15 minutes maximum** (1 min 30 de marge, questions en plus).

Principe retenu avec Ibtissam : **l'ordre de la présentation**, et **un seul bloc de démonstration de 2 minutes**
à la fin (slide 16). Avant ce bloc, tout se fait sur les slides, sans manipulation en direct.
Les points marqués **« À confirmer »** sont à valider pendant la répétition générale.

## Déroulé

| # | Partie (slide 2) | Slides | Qui | Début | Durée |
|---|---|---|---|---|---|
| 1 | Contexte et organisation | 1 à 5 | **Douaa** | 0:00 | 2 min |
| 2 | Architecture et infrastructure | 6 à 8 | Safaa | 2:00 | 2 min 45 |
| 3 | Intégration et déploiement continus | 9 et 10 | Ibtissam | 4:45 | 2 min |
| | ↳ slide 11 : les tests | 11 | **Douaa** | 6:45 | 45 s |
| 4 | Conteneurs et supervision | 12 à 14 | Ikrame | 7:30 | 2 min 15 |
| 5 | Démonstration | 15 et 16 | toute l'équipe | 9:45 | 2 min |
| | Bilan | 17 | **Douaa** | 11:45 | 45 s |
| | Difficultés et conclusion | 18 et 19 | À confirmer | 12:30 | 1 min |
| | Fin, puis questions | | | **13:30** | |

Le partage du temps dans la partie 3 (2 min pour Ibtissam, 45 s pour la slide 11) et à la fin de la partie 5
(45 s pour le bilan, 1 min pour les slides 18 et 19) est une proposition : **À confirmer** à la répétition.
Chronométreuse : la personne qui ne parle pas lève la main 15 s avant la fin de chaque partie.

---

## 1. Douaa — Contexte et organisation (slides 1 à 5, 2 min)

| Slide | Durée | Message principal |
|---|---|---|
| 1 Titre | 15 s | l'équipe et les rôles (chacune lève la main quand son nom est cité) |
| 3 Intercalaire | 5 s | « Pourquoi ce projet, et comment l'avons-nous mené à quatre ? » |
| 4 Avant / après | 50 s | la boutique existait ; il manquait une livraison fiable. Lire 2 lignes du tableau : *Vérifier* (106 tests à chaque passage) et *Surveiller* (alerte en moins de 2 min) |
| 5 Organisation | 50 s | 4 domaines, 59 points ; Scrum : 4 sprints en décembre ; règles Git : une branche par personne, fusion par pull request relue |

Transition : « Safaa va vous montrer sur quoi tout cela tourne. »

## 2. Safaa — Architecture et infrastructure (slides 6 à 8, 2 min 45)

Slide 7 : le chemin d'un `git push` (numéros 1 à 6). Slide 8 : Terraform, sécurité, travail d'équipe, coût.

## 3. Ibtissam puis Douaa — CI/CD (slides 9 à 11, 2 min 45)

Ibtissam : slides 9 et 10, les neuf étapes du pipeline.
Transition d'Ibtissam : « Douaa va vous montrer ce que les tests ont trouvé. »

### Douaa — slide 11 : les tests (45 s)

| Point | Ce que je dis (environ 15 s chacun) |
|---|---|
| Build n° 1 rouge | « Dès son premier passage, le pipeline a trouvé une erreur invisible en local : une dépendance de couverture manquait. Jenkins repart toujours d'une installation propre, donc il l'a vue tout de suite. Build n° 2 vert en 1 min 22. » |
| 106 / 106 | « Aujourd'hui, 106 tests passent sur tout le code : API, commandes, sessions, métriques. Ils utilisent une base simulée, donc ils sont rapides et ne dépendent pas de PostgreSQL. » |
| 89,7 % | « 89,7 % des lignes sont couvertes. La couverture ne prouve pas l'absence de bugs : j'ai cassé le code exprès pour vérifier que les tests le détectent. Ce rapport est aussi envoyé à SonarQube, qui bloque le pipeline si le nouveau code est mal testé. » |

Transition : « Ikrame va vous montrer comment on sait si l'application va bien. »

## 4. Ikrame — Conteneurs et supervision (slides 12 à 14, 2 min 15)

Slide 13 : une image pour tous les environnements. Slide 14 : panne détectée en 87 s, trois alertes.

## 5. Démonstration en direct (slide 16, 2 min)

Tout est **préparé avant la séance**, avec un onglet ouvert par étape, dans l'ordre.

| Ordre | Étape (slide 16) | Durée | Qui | Onglet / commande | Résultat attendu |
|---|---|---|---|---|---|
| 1 | La boutique | 25 s | À confirmer | `http://localhost:3000` puis la cabine 3D | catalogue, essayage 3D |
| 2 | Le pipeline | 35 s | Ibtissam | Jenkins `http://localhost:8080`, job `boutique` : *Stage View* puis *Test Result* | build vert, 106 tests |
| 3 | L'application en service | 15 s | À confirmer | `http://localhost:3000/api/health` | `"status":"ok"` et la version |
| 4 | La supervision | 45 s | Ikrame | `docker compose stop app`, Grafana `http://localhost:3001`, puis `http://localhost:9090/alerts` | courbe qui chute, alerte `BoutiqueInaccessible` |

Pour que l'alerte apparaisse dans les 45 s : lancer `docker compose stop app` **environ 1 min avant** l'étape 4
(par exemple pendant l'étape 2), car l'alerte met 87 s à se déclencher. **À confirmer avec Ikrame.**
Après la démonstration : `docker compose start app`.

## 6. Bilan et conclusion (slides 17 à 19)

### Douaa — slide 17 : le bilan (45 s)

- « Tout le code des 20 user stories est livré. 34 points sur 59, soit 58 %, sont validés en conditions réelles. »
- « Déjà démontré : pipeline vert, webhook reçu, image Docker testée, Compose complet, tableau de bord et alertes. »
- « Reste à valider : Terraform, ECR et S3, le push et le déploiement, Kubernetes, et SonarQube dans Jenkins. »
- Si le build SonarQube de Safaa est vert avant la soutenance, dire : « SonarQube est maintenant actif dans Jenkins,
  avec une Quality Gate réussie » et demander à Ibtissam de mettre la slide à jour. Sinon, garder le texte de la slide.

### Slides 18 et 19 (1 min) — À confirmer

Qui présente les difficultés (slide 18) et la conclusion (slide 19) : à décider à la répétition.

---

## Ce que je dois maîtriser (Douaa)

Hors démonstration, mes autres sujets peuvent venir dans les questions du professeur :
règles Git et pull requests, API Metrics (`/api/metrics`, format Prometheus, aucune donnée personnelle),
SonarQube (Quality Gate *Sonar way*, conditions sur le nouveau code). Réponses préparées dans `04-repetition-generale.md`.

## Points à vérifier avant la présentation

- [ ] Présentation à jour (`docs/livrables/presentation-maison-atlas.pdf`) ouverte en plein écran, sur le PC de démonstration
- [ ] `docker compose up -d --build` lancé 10 min avant ; `docker compose ps` : tous les services en marche
- [ ] Onglets de la démonstration ouverts dans l'ordre : boutique, Jenkins (*Stage View*), `/api/health`, Grafana, alertes Prometheus
- [ ] Jenkins : dernier build vert, *Test Result* avec 106 tests (ou le nombre à jour)
- [ ] Prometheus : cible `boutique` UP ; Grafana : tableau de bord rempli
- [ ] Captures de secours prêtes (voir ci-dessous)
- [ ] Aucun secret à l'écran (`.env`, credentials Jenkins, console AWS)
- [ ] Chiffres de mes slides vérifiés le jour même : `npm run test:coverage` (106 tests, 89,7 %)

## Solutions de secours

| Si … ne répond pas | Alors |
|---|---|
| La boutique ou la cabine 3D | `docs/livrables/images/capture-accueil.jpg`, `capture-cabine-3d.jpg` |
| Jenkins | `docs/livrables/images/capture-jenkins-stage-view.png` ; rapport de tests : capture de *Test Result* |
| `/api/health` | capture de la réponse |
| L'alerte tarde | `docs/livrables/images/capture-grafana.png` et capture de l'alerte *Firing* ; enchaîner sans attendre |
| Le PC de démonstration | deuxième PC avec la présentation en PDF et les captures |
| Le réseau de la salle | tout est local (Docker Desktop) ; la présentation et les captures sont hors ligne |

Règle : si une étape de la démonstration bloque plus de 10 s, passer à la capture et continuer.
