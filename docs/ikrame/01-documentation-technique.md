# Documentation technique — Conteneurs et supervision

Responsable : **Ikrame** · User stories : US06, US07, US08, US18, US19, US20

| Fichier | User story | Rôle |
|---|---|---|
| `Dockerfile`, `.dockerignore` | US06 | image de production |
| `docker-compose.yml` | US07 | application, base, Prometheus et Grafana en local |
| `k8s/` | US08 | manifestes Kubernetes |
| `monitoring/prometheus/` | US18, US20 | collecte, alertes et tests des alertes |
| `monitoring/grafana/` | US19 | source de données et tableau de bord |

## 1. Tout lancer en local

Prérequis : Docker Desktop démarré, ports 3000, 3001 et 9090 libres.

```bash
docker compose up -d --build
docker compose ps
```

| Service | Adresse | Attendu |
|---|---|---|
| Boutique | http://localhost:3000 | page d'accueil |
| Santé | http://localhost:3000/api/health | `"status":"ok"` |
| Prometheus | http://localhost:9090/targets | cible `boutique` **UP** |
| Alertes | http://localhost:9090/alerts | 3 règles |
| Grafana | http://localhost:3001 (`admin` / `admin`) | dossier *Maison Atlas* |

Le service `migrate` doit apparaître comme terminé (code 0) : il applique les migrations et le catalogue, puis s'arrête.

Arrêter : `docker compose down` (les données restent). Tout effacer : `docker compose down -v`.

Port déjà pris (PowerShell) : `$env:APP_PORT='3100'; docker compose up -d`. Autres variables : `GRAFANA_PORT`, `PROMETHEUS_PORT`.

## 2. Contrat de l'image (Jenkins et EC2)

| Élément | Valeur | Utilisé par |
|---|---|---|
| Port | `3000` | Jenkinsfile, `deploy/docker-compose.yml` |
| Sonde | `/api/health?probe=live` | `HEALTHCHECK`, test de fumée |
| Variables obligatoires | `DATABASE_URL`, `AUTH_SECRET` (32 caractères minimum) | `deploy/` |
| Argument de build | `APP_VERSION` | Jenkinsfile |
| Outils inclus | `npx prisma migrate deploy`, `npx prisma db seed` | `deploy/deploy.sh` |

Le mode `standalone` de Next.js est activé pendant la construction de l'image : `next.config.mjs` n'est pas modifié.

## 3. Tester une alerte

```bash
docker compose stop app      # attendre environ 1 min 30
```

http://localhost:9090/alerts : `BoutiqueInaccessible` passe à *Pending*, puis *Firing*. Ensuite : `docker compose start app`.

Tests automatiques des règles :

```bash
docker compose run --rm --no-deps --entrypoint promtool prometheus test rules /etc/prometheus/alerts.test.yml
```

| Alerte | Condition | Durée | Gravité |
|---|---|---|---|
| `BoutiqueInaccessible` | cible injoignable | 1 min | critique |
| `BoutiqueTauxErreursEleve` | plus de 5 % d'erreurs 5xx | 1 min | critique |
| `BoutiqueLatenceElevee` | 95e centile au-dessus de 1 s | 5 min | avertissement |

Les alertes s'affichent dans Prometheus et Grafana. Aucun e-mail n'est envoyé : il faudrait ajouter Alertmanager.

## 4. Kubernetes

Avec le cluster de Docker Desktop (*Settings → Kubernetes → Enable*) :

```bash
docker build -t boutique:local .
cp k8s/.env.example k8s/.env       # puis changer les deux valeurs ; ce fichier est ignoré par Git
kubectl apply -k k8s
kubectl -n maison-atlas get pods,svc
kubectl -n maison-atlas port-forward svc/app 8081:80     # http://localhost:8081
```

Attendu : 2 pods `boutique` et 1 pod `db` en `Running`. Supprimer : `kubectl delete -k k8s` (efface aussi la base).

Si les pods restent en `ErrImageNeverPull` ou `ImagePullBackOff`, le cluster ne voit pas l'image locale : la charger
(`kind load docker-image boutique:local`) ou indiquer l'image ECR dans `k8s/kustomization.yaml`.

Prometheus et Grafana tournent avec Docker Compose. Les pods portent les annotations `prometheus.io/*` pour un Prometheus de cluster.

## 5. Dépannage

| Symptôme | Cause probable |
|---|---|
| `port is already allocated` | un autre programme utilise le port : voir section 1 |
| `migrate` en erreur | `docker compose logs migrate` |
| Mot de passe refusé par la base | `POSTGRES_PASSWORD` changé après le premier démarrage : `docker compose down -v` (efface la base) |
| Cible Prometheus en 401 | `METRICS_TOKEN` défini sur l'application : voir `prometheus.yml` |
| Tableau de bord vide | attendre une minute et naviguer sur le site ; seules les routes API sont comptées |
