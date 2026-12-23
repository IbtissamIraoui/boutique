# Chapitre — Conteneurs et supervision

*User stories : US06, US07, US08, US18, US19, US20.*

> Brouillon. Les lignes « À compléter » attendent des résultats obtenus en exécutant réellement les commandes.

## 1. Objectif

L'application doit tourner de la même façon sur un poste de développement, dans Jenkins et sur le serveur EC2.
Une fois en ligne, l'équipe doit savoir si elle fonctionne. Cette partie couvre donc l'image Docker, son
orchestration (Compose et Kubernetes) et la supervision (Prometheus, Grafana, alertes).

## 2. Image Docker (US06)

Le `Dockerfile` comporte plusieurs étapes : installation des dépendances, outils de base de données, compilation, puis
image finale. Celle-ci ne garde que le serveur Next.js en mode *standalone*, la CLI Prisma et le catalogue.

- **Reproductibilité** : les versions viennent de `package-lock.json`.
- **Sécurité** : l'application tourne avec l'utilisateur `node`, jamais `root`. `.dockerignore` exclut les fichiers `.env` et les clés.
- **Santé** : `HEALTHCHECK` interroge `/api/health?probe=live`.

La CLI Prisma alourdit l'image, mais le script de déploiement en a besoin pour appliquer les migrations sur EC2.

## 3. Environnement local (US07)

`docker compose up -d --build` démarre PostgreSQL, l'application, Prometheus et Grafana. Un service `migrate` applique les
migrations et le catalogue avant l'application, ce qui évite de démarrer sur une base vide. Les ports ne sont ouverts que
sur `127.0.0.1`. Grafana utilise le port 3001, car l'application occupe déjà le port 3000.

## 4. Kubernetes (US08)

Le Deployment lance deux pods et les remplace un par un lors d'une mise à jour. PostgreSQL utilise un StatefulSet avec un
volume persistant. Les mots de passe sont dans un Secret créé depuis un fichier absent de Git.

Les deux sondes ont des rôles différents. La *liveness* ne teste que le processus : une panne de la base ne doit pas faire
redémarrer l'application en boucle. La *readiness* teste aussi la base : un pod qui ne peut pas servir les clients ne reçoit plus de trafic.

## 5. Supervision (US18, US19)

Prometheus lit `/api/metrics` toutes les 15 secondes et garde 7 jours de données. Le tableau de bord Grafana est versionné
dans le dépôt et chargé au démarrage. Il montre l'état, la version, les requêtes, la latence, les erreurs, la mémoire, les
commandes, le chiffre d'affaires et les connexions.

## 6. Alertes (US20)

Trois règles couvrent l'arrêt de l'application (1 minute), un taux d'erreurs supérieur à 5 % et une latence élevée.
Le fichier `alerts.test.yml` vérifie les deux premières, y compris les cas où elles ne doivent pas se déclencher.

## 7. Résultats

| Vérification | Résultat |
|---|---|
| Taille de l'image (`docker images boutique`) | À compléter |
| Services démarrés (`docker compose ps`) | À compléter + capture |
| Cible `boutique` UP dans Prometheus | À compléter + capture |
| Tableau de bord Grafana | À compléter + capture |
| Alerte `BoutiqueInaccessible` déclenchée | À compléter + capture |
| Pods Kubernetes (`kubectl get pods`) | À compléter + capture |

## 8. Limites

- Prometheus et Grafana tournent en local, pas sur EC2 : le serveur t3.micro n'a que 1 Go de mémoire.
- Les alertes sont affichées mais pas envoyées (pas d'Alertmanager).
- PostgreSQL n'a qu'une seule instance dans Kubernetes, sans sauvegarde automatique.
