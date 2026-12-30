# Scénario de démonstration — présentation au professeur

Préparé par Douaa (Scrum Master). Mis à jour le 30/12/2026, aligné sur la présentation **Canva** (23 pages, textes dans les notes).

- **4 parties, une par personne, 3 min 30 chacune.**
- Durée : **14 min**, pour un créneau de 15 minutes maximum (1 min de marge, questions en plus).
- **Un seul bloc de démonstration : 1 min 05, page 17, fait par Ikrame seule.**

## Déroulé

| Partie | Qui | Pages | Début | Fin |
|---|---|---|---|---|
| Accueil, plan et partie 1 : projet et organisation | **Douaa** | 1 à 5 | 0:00 | 3:30 |
| 2. Architecture et AWS | Safaa | 6 à 9 | 3:30 | 7:00 |
| 3. Pipeline CI/CD | Ibtissam | 10 à 13 | 7:00 | 10:30 |
| 4. Conteneurs, supervision, démonstration et bilan | Ikrame | 14 à 19 | 10:30 | 14:00 |
| Annexes : captures de secours et questions | | 20 à 23 | | |

### Détail par page

| Page | Contenu | Qui | Début | Durée |
|---|---|---|---|---|
| 1 | Accueil | **Douaa** | 0:00 | 20 s |
| 2 | Plan en quatre parties | **Douaa** | 0:20 | 20 s |
| 3 | Titre de la partie 1 | **Douaa** | 0:40 | 5 s |
| 4 | Avant / après : vérifier, livrer, héberger, surveiller | **Douaa** | 0:45 | 1 min |
| 5 | Organisation Scrum, rôles, sprints | **Douaa** | 1:45 | 1 min 45 |
| 6 | Titre de la partie 2 | Safaa | 3:30 | 5 s |
| 7 | Schéma d'architecture | Safaa | 3:35 | 1 min 05 |
| 8 | Terraform et AWS | Safaa | 4:40 | 1 min 10 |
| 9 | Quatre difficultés | Safaa | 5:50 | 1 min 10 |
| 10 | Titre de la partie 3 | Ibtissam | 7:00 | 5 s |
| 11 | Pipeline animé (vidéo de 26 s) | Ibtissam | 7:05 | 30 s |
| 12 | Les neuf étapes du pipeline | Ibtissam | 7:35 | 1 min 35 |
| 13 | Builds, tests et couverture | Ibtissam | 9:10 | 1 min 20 |
| 14 | Titre de la partie 4 | Ikrame | 10:30 | 5 s |
| 15 | Conteneurs et Kubernetes | Ikrame | 10:35 | 40 s |
| 16 | Supervision et alertes | Ikrame | 11:15 | 40 s |
| **17** | **Démonstration** | **Ikrame** | **11:55** | **1 min 05** |
| 18 | Bilan : 59 points sur 59 | Ikrame | 13:00 | 35 s |
| 19 | Conclusion et questions | Ikrame | 13:35 | 25 s |

Passages de parole : Douaa → Safaa (« Je passe la parole à Safaa pour l'architecture »), Safaa → Ibtissam, Ibtissam → Ikrame.

## Démonstration — Ikrame (page 17, 1 min 05)

Deux applications sont utilisées : **la boutique sur AWS (EC2)**, qui reste en marche, et **la boutique locale**
(Docker Compose, suivie par Prometheus et Grafana), que l'on arrête volontairement.

| Temps | Étape | Onglet / commande | Résultat attendu |
|---|---|---|---|
| **40 s avant**, au début de la page 16 | Arrêt de l'application **locale** | `docker compose stop app`, avant de parler | la commande rend la main |
| 0:00 | Boutique (20 s) | `http://<IP Elastic de l'EC2>`, puis la cabine 3D | site servi par AWS |
| 0:20 | Jenkins (10 s) | `http://localhost:8080` (ou l'adresse du Jenkins de Safaa), job `boutique` | dernier build vert |
| 0:30 | Santé (10 s) | `http://<IP Elastic de l'EC2>/api/health` | `"status":"ok"` et la version du build |
| 0:40 | Supervision (25 s) | Grafana `http://localhost:3001`, puis `http://localhost:9090/alerts` | courbe qui tombe, puis alerte `BoutiqueInaccessible` |
| 1:05 | Fin, page 18 | | |

**L'alerte** se déclenche environ 87 s après l'arrêt, donc vers **0:47** de la démonstration, pendant l'étape Supervision.
Montrer d'abord la courbe dans Grafana, puis l'alerte. Si la commande est oubliée au début de la page 16, l'alerte
n'arrivera pas à temps : passer directement à la capture ou à la vidéo.

Préciser à l'oral que la supervision montrée est celle de l'environnement **local**.
Après la présentation : `docker compose start app`.

## Solutions de secours

Règle : si une étape bloque plus de 10 s, passer au secours et continuer.

| Si … ne répond pas | Alors |
|---|---|
| Toute la démonstration, Docker ou le réseau | vidéo de secours (en préparation) |
| La boutique ou `/api/health` sur AWS | capture de la page 18, ou annexe page 22 |
| Jenkins | annexe page 20 |
| Grafana ou l'alerte | vidéo de secours, ou `docs/livrables/images/capture-grafana.png` (pas de capture dans les annexes) |
| Le PC de démonstration | deuxième PC avec la présentation en PDF et la vidéo |

Annexes pour les questions : page 21 (qualité, SonarQube), page 23 (Kubernetes).

### Contrôle de la vidéo de secours (Douaa)

- [ ] Texte lisible en plein écran, à 3 m de l'écran (terminal, Jenkins, Grafana)
- [ ] Chaque écran reste affiché assez longtemps pour être lu
- [ ] Durée proche de 1 min 05, étapes dans le même ordre que la démonstration
- [ ] L'alerte est visible à l'état *Firing*
- [ ] Aucun secret visible (`.env`, identifiants Jenkins, console AWS)
- [ ] Fichier copié sur les deux PC et lu **sans Internet**

## Points à vérifier avant la présentation

- [ ] Présentation Canva ouverte en plein écran, et exportée en PDF hors ligne
- [ ] Vidéo du pipeline (page 11) lue une fois sur le PC de démonstration
- [ ] Serveur EC2 allumé ; boutique et `/api/health` accessibles (Safaa)
- [ ] `docker compose up -d --build` lancé au moins 10 min avant, boutique locale déjà visitée (Ikrame)
- [ ] Accès à Jenkins vérifié depuis le PC de démonstration, dernier build vert
- [ ] Onglets ouverts dans l'ordre : site AWS, Jenkins, `/api/health`, Grafana, alertes Prometheus
- [ ] Terminal prêt avec `docker compose stop app` tapé, sans appuyer sur Entrée
- [ ] Prometheus : cible `boutique` UP ; Grafana : tableau de bord rempli
- [ ] Aucun secret à l'écran, notifications du PC désactivées
