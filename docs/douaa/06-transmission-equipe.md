# Informations à transmettre à l'équipe

De : Douaa · Branche : `douaa/qualite-metrics`

## Pour Ikrame — connecter Prometheus (US18, US19, US20)

| Élément | Valeur |
|---|---|
| Chemin | `/api/metrics` |
| Port | `3000` (port de l'application) |
| Schéma | `http` |
| Format | Prometheus texte 0.0.4 |
| Libellé commun | `app="boutique"` |
| Authentification | aucune par défaut ; si `METRICS_TOKEN` est défini sur l'application → `Authorization: Bearer <jeton>` |

Configuration Prometheus proposée (`prometheus.yml`) :

```yaml
scrape_configs:
  - job_name: boutique
    metrics_path: /api/metrics
    scrape_interval: 15s
    static_configs:
      - targets: ["app:3000"]   # nom du service de l'application dans Docker Compose / Kubernetes
    # Seulement si METRICS_TOKEN est défini sur l'application :
    # authorization:
    #   type: Bearer
    #   credentials_file: /etc/prometheus/metrics-token   # fichier monté, jamais dans Git
```

Pour Kubernetes (si annotations utilisées) : `prometheus.io/scrape: "true"`, `prometheus.io/path: /api/metrics`, `prometheus.io/port: "3000"`.

Métriques utiles pour Grafana et les alertes :

| Panneau / alerte | PromQL |
|---|---|
| Requêtes par seconde | `sum(rate(http_requests_total{app="boutique"}[5m])) by (route)` |
| Taux d'erreurs 5xx | `sum(rate(http_request_errors_total{app="boutique"}[5m])) / sum(rate(http_requests_total{app="boutique"}[5m]))` |
| Latence p95 | `histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket{app="boutique"}[5m])) by (le))` |
| Mémoire | `process_resident_memory_bytes{app="boutique"}` |
| Commandes / heure | `increase(boutique_orders_total[1h])` |
| Échecs de connexion | `rate(boutique_logins_total{result="failure"}[5m])` |
| Version déployée | `boutique_app_info` (libellé `version`) |
| Application arrêtée | `up{job="boutique"} == 0` |

Proposition d'alertes (seuils à ajuster ensemble) : `up == 0` pendant 1 min ; taux d'erreurs > 5 % pendant 5 min ;
latence p95 > 1 s pendant 5 min.

Remarques :
- `/api/health` n'est pas compté dans `http_requests_total` (sondes trop fréquentes).
- Les compteurs repartent de zéro à chaque redémarrage du conteneur : utiliser `rate()` / `increase()`, jamais la valeur brute.
- Grafana écoute sur **3000** par défaut, comme l'application : choisir un autre port côté hôte (ex. `3001:3000`).
- À me confirmer : nom du service de l'application et port de Grafana, pour mettre à jour le scénario de démonstration.

## Pour Ibtissam — Jenkins et SonarQube (US13, US14)

1. **`Jenkinsfile` modifié** à l'emplacement que tu avais réservé (ligne « Point d'accroche pour SonarQube ») :
   deux étapes `SonarQube` et `Quality Gate`, ignorées tant que `SONARQUBE_ENABLED` n'est pas défini.
   Rien d'autre n'a changé dans ton pipeline. Merci de relire ce passage dans la PR.
2. **Configuration Jenkins à faire** (détail dans `docs/douaa/01-documentation-technique.md`, section 4) :
   credential *Secret text* `sonar-token`, serveur SonarQube nommé `sonarqube`, outil `sonar-scanner`,
   variable globale `SONARQUBE_ENABLED=true`, webhook SonarQube → `http://<jenkins>:8080/sonarqube-webhook/`.
   Je peux le faire avec toi pendant un point d'intégration.
3. **`@vitest/coverage-v8`** : j'ai repris ton commit `c184397` par `cherry-pick` (même contenu). La fusion de nos deux
   branches ne devrait pas créer de conflit sur `package-lock.json`.
4. **`pretypecheck`** ajouté dans `package.json` : `npm run typecheck` génère maintenant le client Prisma avant `tsc`.
   Sans effet sur ton étape Install.
5. **Backlog** (`docs/backlog.md`, ton fichier, non modifié) : merci de mettre à jour le statut de US12
   (« En cours », puis « Fait » après la première analyse et l'intégration Jenkins).
6. **Protection de `main`** : à activer dans GitHub (tu es propriétaire du dépôt), voir `CONTRIBUTING.md` section 7.
7. Pour la démo, prévoir que le build affiche le *Test Result* (97 tests) et les étapes SonarQube.

## Pour Safaa — AWS et déploiement (US09 à US11, US15, US17)

1. `.gitignore` ignore maintenant `.terraform/`, `*.tfstate` et `*.tfstate.*` (l'état contient des données sensibles et
   doit rester dans S3). Les fichiers `*.tfvars` ne sont **pas** ignorés : n'y mets aucun secret, ou dis-moi s'il faut les ignorer.
2. `.gitattributes` force les fins de ligne LF pour `*.sh`, `*.yml`, `Dockerfile` et `Jenkinsfile` : utile pour les scripts
   `user_data` d'EC2 écrits sur Mac ou Windows.
3. Sur EC2, l'application expose `/api/metrics` (port 3000). Si le port est ouvert sur Internet dans le groupe de sécurité,
   prévoir `METRICS_TOKEN` (variable d'environnement du conteneur) ou restreindre l'accès à Prometheus.
4. Pour le scénario de démonstration : merci de me donner l'URL publique, les commandes Terraform à montrer et ce que tu
   montreras dans la console AWS.

## Pour toutes — problèmes SonarQube hors de ma partie

Première analyse SonarQube (21/12/2026) : Quality Gate *Passed*, mais 4 problèmes dans le code d'interface, non modifiés par moi.
À corriger par la personne qui reprend ce code (à décider ensemble) :

| Fichier | Ligne | Problème |
|---|---|---|
| `components/ui/product-rail-gallery.tsx` | 1147 | **bug** : condition qui renvoie la même valeur dans les deux cas (S3923) |
| `components/tryon3d/cart-drawer.tsx` | 28 | accessibilité : élément interactif non natif (S6848) |
| `components/tryon3d/studio.tsx` | 217 | accessibilité : `tabIndex` sur un élément non interactif (S6845) |
| `lib/tryon3d/recolor.ts` | 48 | `parseInt` → `Number.parseInt` (S7773) |

## Pour toutes

- Lire `CONTRIBUTING.md` et le valider (ou proposer des changements) au prochain point.
- Relire le scénario `docs/douaa/03-scenario-demonstration.md` et compléter les lignes « À confirmer » de sa partie.
- Proposer une date pour la répétition générale (`docs/douaa/04-repetition-generale.md`).
