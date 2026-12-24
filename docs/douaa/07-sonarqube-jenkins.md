# Activer SonarQube dans Jenkins (US12) — séance avec Safaa

Fiche à suivre à deux (Douaa et Safaa), **sur le poste de Safaa**, où tourne Jenkins.
Durée estimée : 30 à 45 minutes, dont environ 10 minutes de téléchargement la première fois.
Objectif : un build Jenkins sur `main` où les étapes **SonarQube** et **Quality Gate** sont vertes, puis les captures
demandées par Ibtissam.

Rien à modifier dans le dépôt : le `Jenkinsfile` contient déjà les deux étapes, ignorées tant que
`SONARQUBE_ENABLED` n'est pas égal à `true`. Le plugin `sonar` est déjà installé (`jenkins/plugins.txt`).

**Règle de sécurité** : le jeton SonarQube est collé **uniquement** dans le champ *Secret* de Jenkins.
Pas de capture d'écran du jeton, pas d'envoi par message, pas d'écriture dans un fichier.

## 0. Avant la séance

- [ ] Docker Desktop lancé sur le poste de Safaa
- [ ] Jenkins démarré : `cd jenkins; docker compose up -d`, interface sur `http://localhost:8080`
      (ou sur le port choisi avec `JENKINS_PORT` : il faudra l'utiliser à l'étape 7)
- [ ] Image Jenkins reconstruite avec **Node.js 22** (SonarQube 26.12 refuse Node 20 pour analyser le code) :
      `cd jenkins; docker compose up -d --build`, puis `docker exec boutique-jenkins node --version` → `v22.x`.
      La configuration de Jenkins (jobs, credentials) est conservée : elle est dans le volume `jenkins_home`.
- [ ] Dernier build du job `boutique` vert sans SonarQube (sinon, réparer d'abord le pipeline avec Ibtissam)
- [ ] Le dépôt à jour : `git switch main; git pull`

## 1. Démarrer SonarQube

À la racine du dépôt :

```powershell
docker compose -f sonar/docker-compose.yml up -d
```

```powershell
curl.exe -s http://localhost:9000/api/system/status
```

Attendre `"status":"UP"` (1 à 2 min ; la première fois, téléchargement d'environ 2,4 Go).

## 2. Préparer SonarQube

1. Ouvrir `http://localhost:9000`, se connecter avec `admin` / `admin`, puis choisir un nouveau mot de passe
   (le noter dans un gestionnaire de mots de passe, pas dans le dépôt).
2. *My Account → Security → Generate Tokens* :
   - **Name** : `jenkins` ;
   - **Type** : *Global Analysis Token* ;
   - **Expires in** : `90 days` (couvre la soutenance) ;
   - *Generate*, puis bouton de copie. Garder la page ouverte jusqu'à l'étape 3.

## 3. Credential dans Jenkins

*Administrer Jenkins → Credentials → System → Global credentials → Add Credentials* :

| Champ | Valeur |
|---|---|
| Kind | **Secret text** |
| Secret | coller le jeton de l'étape 2 |
| ID | **`sonar-token`** |
| Description | `Jeton SonarQube pour le pipeline` |

*Create*. Le jeton n'est plus nécessaire ailleurs : fermer la page SonarQube qui l'affiche.

## 4. Serveur SonarQube dans Jenkins

*Administrer Jenkins → System → SonarQube servers* :

- cocher **Environment variables** (*Enable injection of SonarQube server configuration as build environment variables*) ;
- *Add SonarQube* :

| Champ | Valeur |
|---|---|
| Name | **`sonarqube`** (exactement : c'est le nom utilisé par `withSonarQubeEnv` dans le `Jenkinsfile`) |
| Server URL | **`http://host.docker.internal:9000`** |
| Server authentication token | `sonar-token` |

*Save*.

Pourquoi `host.docker.internal` : Jenkins tourne dans un conteneur ; `localhost` y désigne le conteneur lui-même,
pas le poste. `host.docker.internal` désigne le poste, où SonarQube publie le port 9000.

## 5. Outil sonar-scanner

*Administrer Jenkins → Tools → SonarQube Scanner installations → Add SonarQube Scanner* :

| Champ | Valeur |
|---|---|
| Name | **`sonar-scanner`** (nom utilisé par `tool 'sonar-scanner'`) |
| Install automatically | coché, *Install from Maven Central*, dernière version proposée |

*Save*. Le scanner est téléchargé au premier build ; il utilise le Java déjà présent dans l'image Jenkins (JDK 21).

## 6. Autoriser l'adresse de Jenkins pour les webhooks

Par défaut, SonarQube **bloque** les webhooks vers les adresses privées, dont `host.docker.internal`.
Sans cette autorisation, le webhook de l'étape 7 n'arrive jamais et l'étape *Quality Gate* échoue au bout de 10 min.

1. Trouver l'adresse IP de `host.docker.internal` vue depuis SonarQube :

   ```powershell
   docker exec boutique-sonarqube getent hosts host.docker.internal
   ```

   Résultat attendu : une ligne comme `192.168.65.254  host.docker.internal` (valeur relevée sur Docker Desktop
   pour Windows ; elle peut différer, prendre celle affichée).
2. Dans SonarQube : *Administration → Security → Webhooks → Allowed addresses* : ajouter **cette IP seule**
   (pas une plage entière), puis *Save*.

N'autoriser que cette adresse : c'est l'exception minimale pour que SonarQube puisse prévenir Jenkins.

## 7. Webhook SonarQube → Jenkins

Sans ce webhook, l'étape *Quality Gate* attend jusqu'à son délai de 10 minutes puis échoue.

Dans SonarQube : *Administration → Configuration → Webhooks → Create* :

| Champ | Valeur |
|---|---|
| Name | `jenkins` |
| URL | **`http://host.docker.internal:8080/sonarqube-webhook/`** (remplacer `8080` si `JENKINS_PORT` est différent ; garder le `/` final) |
| Secret | laisser vide |

## 8. Activer les étapes

*Administrer Jenkins → System → Global properties* : cocher **Environment variables**, *Add* :

| Name | Value |
|---|---|
| `SONARQUBE_ENABLED` | `true` |

*Save*.

## 9. Lancer et vérifier

1. Job `boutique` → *Build Now* (ou un push sur `main` si le webhook GitHub est actif).
2. Dans *Stage View*, vérifier l'ordre :
   Install → Qualité → Tests → **SonarQube** → **Quality Gate** → Build image Docker → Test de fumée → Push ECR → Déploiement EC2.
3. Dans la *Console Output* de l'étape SonarQube : `ANALYSIS SUCCESSFUL` et `EXECUTION SUCCESS`.
4. Dans l'étape Quality Gate : `SonarQube task '...' status is 'SUCCESS'` puis `Quality gate status: OK`.
5. Sur `http://localhost:9000/dashboard?id=boutique` : la nouvelle analyse, avec la version égale à l'`IMAGE_TAG` du build
   (par exemple `12-a1b2c3d`).
6. Dans SonarQube : *Administration → Webhooks*, colonne *Last delivery* du webhook `jenkins` : réponse **200**.

**Lancer un deuxième build.** Ce SonarQube est neuf : comme sur mon poste, la première analyse ne vérifie aucune
condition (la *Quality Gate* ne juge que le nouveau code). À partir du deuxième build, elle compare à la version
précédente et vérifie réellement ses conditions (couverture du nouveau code ≥ 80 %, duplications ≤ 3 %, aucun
nouveau problème). Faire les captures sur ce deuxième build, et le dire pendant la présentation.

## 10. Captures pour Ibtissam

Enregistrer dans le dossier partagé du groupe, **hors du dépôt** :

| Fichier | Contenu |
|---|---|
| `sonar-01-stage-view.png` | *Stage View* du job avec les étapes SonarQube et Quality Gate vertes (numéro de build visible) |
| `sonar-02-quality-gate-console.png` | fin de la *Console Output* de l'étape Quality Gate (`Quality gate status: OK`) |
| `sonar-03-dashboard.png` | tableau de bord SonarQube du projet `boutique` : Quality Gate *Passed* et indicateurs |
| `sonar-04-conditions.png` | onglet *New Code* : les 3 conditions et leurs valeurs |

Avant chaque capture, vérifier qu'aucun jeton, mot de passe ni identifiant AWS n'est à l'écran
(fermer les pages *Credentials* et *Security*).

Ensuite, reporter le numéro du build et les valeurs obtenues dans `docs/douaa/02-chapitre-rapport.md`
(section « Analyse de qualité avec SonarQube ») et demander à Ibtissam de passer US12 à « Fait » dans `docs/backlog.md`.

## 11. En cas de problème

| Symptôme | Cause probable | Solution |
|---|---|---|
| Les étapes SonarQube et Quality Gate sont grisées (*skipped*) | `SONARQUBE_ENABLED` absent ou différent de `true` | refaire l'étape 8 (valeur en minuscules) |
| `No tool named sonar-scanner found` | nom de l'outil différent | étape 5 : nom exact `sonar-scanner` |
| `SonarQube installation defined in this job (sonarqube) does not match any configured installation` | nom du serveur différent | étape 4 : nom exact `sonarqube` |
| `Connection refused` ou `UnknownHost` vers `host.docker.internal` | SonarQube arrêté, ou Docker sur Linux sans cet alias | `curl.exe -s http://localhost:9000/api/system/status` ; sous Linux, ajouter `extra_hosts: ["host.docker.internal:host-gateway"]` au service `jenkins` |
| L'étape SonarQube échoue avec un message sur la version de Node.js | image Jenkins encore en Node 20 | reconstruire l'image (étape 0) et vérifier `node --version` |
| `Not authorized` / `401` pendant l'analyse | jeton absent, expiré ou révoqué | nouveau jeton (étape 2), puis mettre à jour le credential `sonar-token` (*Update*) |
| La Quality Gate attend 10 min puis échoue (*timeout*) | webhook bloqué (IP non autorisée), absent, mauvais port ou mauvaise URL | étapes 6 et 7 ; regarder *Last delivery* du webhook dans SonarQube |
| Couverture à 0 % dans SonarQube | `coverage/lcov.info` absent au moment de l'analyse | vérifier que l'étape Tests a bien lancé `npm run test:coverage` (fichier archivé dans le build) |
| Quality Gate **Failed** | vrai problème de qualité dans le nouveau code | ouvrir le lien de la console vers SonarQube, corriger le code ; **ne pas** modifier ni désactiver la Quality Gate |

## Ce qui a été vérifié

Safaa a suivi ce guide le 24/12/2026 sur le serveur Jenkins de l'équipe. Ses deux corrections sont intégrées :
Node.js 22 dans l'image Jenkins (étape 0) et l'adresse autorisée pour le webhook (étape 6).

Résultat : build n° 11 (version `11-544e3a7`) vert, avec SonarQube, la Quality Gate et le déploiement EC2.
Quality Gate **Passed** (0 nouveau problème). C'était la deuxième analyse (première : build n° 10) sur le même
commit : couverture et duplications du nouveau code non calculées, faute de nouvelles lignes.
Code global : couverture 89,6 %, duplications 0,0 %.
