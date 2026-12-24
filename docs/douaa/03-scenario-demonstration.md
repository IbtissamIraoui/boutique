# Scénario de démonstration — présentation au professeur

Préparé par Douaa (Scrum Master). Mis à jour le 24/12/2026, aligné sur la présentation d'Ibtissam
(`docs/livrables/presentation-maison-atlas.pdf`, 19 slides) et sur ses retours.
Durée : **14 min**, pour un créneau de **15 minutes maximum** (1 min de marge, questions en plus).

Principe validé par Ibtissam et Douaa : **l'ordre de la présentation**, et **un seul bloc de démonstration de 2 minutes**
(slide 16). En dehors de ce bloc, tout se fait sur les slides, sans manipulation en direct.
Les points marqués **« À valider »** sont des propositions d'Ibtissam, à confirmer avec Safaa et Ikrame à la répétition générale.

## Déroulé

| # | Partie (slide 2) | Slides | Qui | Début | Durée |
|---|---|---|---|---|---|
| | Ouverture | 1 et 2 | Ibtissam | 0:00 | 30 s |
| 1 | Contexte et organisation | 3 à 5 | **Douaa** | 0:30 | 2 min |
| 2 | Architecture et infrastructure | 6 à 8 | Safaa | 2:30 | 2 min 45 |
| 3 | Intégration et déploiement continus | 9 et 10 | Ibtissam | 5:15 | 2 min |
| | ↳ slide 11 : les tests | 11 | **Douaa** | 7:15 | 45 s |
| 4 | Conteneurs et supervision | 12 à 14 | Ikrame | 8:00 | 2 min 15 |
| 5 | Démonstration | 15 et 16 | Safaa, Ibtissam, Ikrame | 10:15 | 2 min |
| | Bilan | 17 | **Douaa** | 12:15 | 45 s |
| | Difficultés | 18 | Safaa (À valider) | 13:00 | 30 s |
| | Conclusion | 19 | Ibtissam | 13:30 | 30 s |
| | Fin, puis questions | | | **14:00** | |

Partage de la partie 3 validé par Ibtissam (2 min pour elle, 45 s pour la slide 11).
Le partage 30 s + 30 s pour les slides 18 et 19 est une proposition : À valider à la répétition.
Chronométreuse : la personne qui ne parle pas lève la main 15 s avant la fin de chaque partie.

---

## Ouverture — Ibtissam (slides 1 et 2, 30 s)

Titre, équipe et rôles, puis le plan en cinq parties.
Transition : « Douaa va vous expliquer pourquoi ce projet, et comment nous l'avons mené. »

## 1. Douaa — Contexte et organisation (slides 3 à 5, 2 min)

| Slide | Durée | Message principal |
|---|---|---|
| 3 Intercalaire | 10 s | « Pourquoi ce projet, et comment l'avons-nous mené à quatre ? » |
| 4 Avant / après | 55 s | la boutique existait ; il manquait une livraison fiable. Lire 2 lignes du tableau : *Vérifier* (106 tests à chaque passage) et *Surveiller* (alerte en moins de 2 min) |
| 5 Organisation | 55 s | 4 domaines, 59 points ; Scrum : 4 sprints en décembre ; règles Git : une branche par personne, fusion par pull request relue |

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

Deux applications sont utilisées : **la boutique sur l'EC2** (en production, elle reste en marche) et
**la boutique locale** (Docker Compose, supervisée par Prometheus et Grafana, que l'on arrête volontairement).
Tout est **préparé avant la séance**, avec un onglet ouvert par étape, dans l'ordre.

| Temps | Étape (slide 16) | Qui | Onglet / commande | Résultat attendu |
|---|---|---|---|---|
| 0:00 | Arrêt de l'application **locale** | Ikrame | `docker compose stop app` (terminal déjà ouvert) | la commande rend la main ; on enchaîne sans attendre |
| 0:00 | La boutique | Safaa (À valider) | `http://<IP Elastic de l'EC2>` puis la cabine 3D | catalogue, essayage 3D, servis par l'EC2 |
| 0:25 | Le pipeline | Ibtissam | Jenkins `http://localhost:8080`, job `boutique` : *Stage View* puis *Test Result* | build vert, 106 tests |
| 1:00 | L'application en service | Safaa (À valider) | `http://<IP Elastic de l'EC2>/api/health` | `"status":"ok"` et la version (l'EC2 n'est pas arrêtée) |
| 1:15 | La supervision | Ikrame | Grafana `http://localhost:3001`, puis `http://localhost:9090/alerts` | courbe locale qui chute, alerte `BoutiqueInaccessible` déclenchée vers 1:27 |
| 2:00 | Fin | | `docker compose start app` après la présentation | |

L'alerte met environ 87 s à se déclencher : l'application locale étant arrêtée dès 0:00, elle arrive pendant la partie d'Ikrame.

**EC2** : l'application est déployée sur l'EC2 par le pipeline (build n° 11 du 24/12, version `11-544e3a7` :
US17 validée selon Safaa). Le jour J, vérifier qu'elle répond toujours ; sinon, Safaa montre les captures de la
boutique et de `/api/health` (voir les secours). L'arrêt de l'application locale ne change pas.

## 6. Bilan et conclusion (slides 17 à 19)

### Douaa — slide 17 : le bilan (45 s)

**La slide 17 est à mettre à jour (Ibtissam)** : au 24/12, Safaa a validé dans le pipeline SonarQube et la Quality Gate
(US12) et le déploiement sur l'EC2 (US17), avec le build n° 11. Les points validés et le pourcentage de la slide
changent : les reprendre du backlog (`docs/backlog.md`) une fois mis à jour, puis adapter le texte ci-dessous.

- « Tout le code des 20 user stories est livré. [points validés] sur 59, soit [pourcentage], sont validés en conditions réelles. »
- « Déjà démontré : pipeline vert jusqu'au déploiement sur AWS, Quality Gate SonarQube dans le pipeline, webhook reçu,
  image Docker testée, Compose complet, tableau de bord et alertes. »
- « Reste à valider : [d'après le backlog à jour, par exemple Kubernetes sur un cluster]. »
- Sur SonarQube, rester précise : « La Quality Gate est réussie, sans nouveau problème. La couverture de 89,6 % est
  celle de l'ensemble du code ; les conditions sur le nouveau code s'appliqueront au prochain commit. »

Transition : « Safaa va vous présenter les difficultés rencontrées. »

### Safaa — slide 18 : difficultés (30 s, À valider)

### Ibtissam — slide 19 : conclusion et questions (30 s)

---

## Ce que je dois maîtriser (Douaa)

Hors démonstration, mes autres sujets peuvent venir dans les questions du professeur :
règles Git et pull requests, API Metrics (`/api/metrics`, format Prometheus, aucune donnée personnelle),
SonarQube (Quality Gate *Sonar way*, conditions sur le nouveau code). Réponses préparées dans `04-repetition-generale.md`.

## Points à vérifier avant la présentation

- [ ] Présentation à jour (`docs/livrables/presentation-maison-atlas.pdf`) ouverte en plein écran, sur le PC de démonstration
- [ ] Boutique sur l'EC2 accessible : `http://<IP Elastic>` et `http://<IP Elastic>/api/health` en 200 (Safaa)
- [ ] `docker compose up -d --build` lancé 10 min avant ; `docker compose ps` : tous les services en marche (Ikrame)
- [ ] Onglets de la démonstration ouverts dans l'ordre : boutique EC2, Jenkins (*Stage View*), `/api/health` EC2, Grafana, alertes Prometheus
- [ ] Terminal prêt avec `docker compose stop app` tapé, sans appuyer sur Entrée
- [ ] Jenkins : dernier build vert, *Test Result* avec 106 tests (ou le nombre à jour)
- [ ] Prometheus : cible `boutique` UP ; Grafana : tableau de bord rempli
- [ ] Captures de secours prêtes (voir ci-dessous)
- [ ] Aucun secret à l'écran (`.env`, credentials Jenkins, console AWS)
- [ ] Chiffres de mes slides vérifiés le jour même : `npm run test:coverage` (106 tests, 89,7 %)

## Solutions de secours

| Si … ne répond pas | Alors |
|---|---|
| La boutique sur l'EC2 | `docs/livrables/images/capture-accueil.jpg`, `capture-cabine-3d.jpg` |
| `/api/health` sur l'EC2 | capture de la réponse (à préparer par Safaa) |
| Jenkins | `docs/livrables/images/capture-jenkins-stage-view.png` ; rapport de tests : capture de *Test Result* |
| L'alerte tarde | `docs/livrables/images/capture-grafana.png` et capture de l'alerte *Firing* ; enchaîner sans attendre |
| Le PC de démonstration | deuxième PC avec la présentation en PDF et les captures |
| Le réseau de la salle | l'EC2 devient inaccessible : passer aux captures ; le reste est local (Docker Desktop) |

Règle : si une étape de la démonstration bloque plus de 10 s, passer à la capture et continuer.
