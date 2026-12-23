# Travailler ensemble sur le dépôt (US01)

Règles Git de l'équipe Maison Atlas : Safaa, Douaa, Ikrame, Ibtissam.
Dépôt : https://github.com/IbtissamIraoui/boutique — branche de référence : `main`.

## 1. Les branches

| Branche | Rôle | Qui écrit dessus |
|---|---|---|
| `main` | version stable, construite et publiée par Jenkins (push ECR) | personne directement : uniquement par pull request |
| `<prénom>/<sujet>` | travail d'une personne sur un sujet | sa propriétaire |

Exemples : `douaa/qualite-metrics`, `ikrame/docker`, `safaa/terraform`, `ibtissam/jenkins`.
Les branches déjà créées avant cette règle (`feature/cicd-jenkins`, …) restent valables.

**On ne travaille jamais directement sur `main`.**

## 2. Le cycle de travail

```bash
# 1. Partir de la dernière version de main
git switch main
git pull origin main

# 2. Créer sa branche
git switch -c douaa/qualite-metrics

# 3. Travailler, vérifier, committer (petits commits)
npm run lint
npm run typecheck
npm test
git add <fichiers>
git commit -m "feat(metrics): compteur d'erreurs HTTP"

# 4. Récupérer ce que les autres ont fusionné entre-temps
git fetch origin
git merge origin/main          # résoudre les conflits éventuels, relancer les tests

# 5. Publier la branche (le -u lie la branche locale à la branche distante du même nom)
git push -u origin douaa/qualite-metrics
```

Puis ouvrir une pull request sur GitHub : *Compare & pull request*, base `main` ← compare `<votre branche>`.

> Attention : si votre branche a été créée avec `git switch -c <branche> origin/main`, Git la relie à `origin/main`.
> Vérifiez avec `git status -sb` et publiez toujours avec `git push -u origin <votre-branche>` la première fois.

## 3. Les messages de commit

Format : `type(portée): description courte à l'impératif`, en français.

| Type | Quand |
|---|---|
| `feat` | nouvelle fonctionnalité |
| `fix` | correction de bug |
| `test` | ajout ou correction de tests |
| `docs` | documentation |
| `ci` | Jenkins, SonarQube, pipeline |
| `chore` | configuration, dépendances, ménage |
| `refactor` | réécriture sans changement de comportement |

Exemples : `feat(metrics): compteur d'erreurs 5xx`, `ci(sonar): étape d'analyse SonarQube`, `docs(git): guide de contribution`.

Un commit = un changement cohérent. Pas de « wip », « modif », « test 2 ».

## 4. Les pull requests

- Une pull request par sujet, de taille raisonnable.
- Remplir le modèle (`.github/pull_request_template.md`) : ce qui change, comment vérifier, user story.
- **Au moins une relecture** par une autre membre avant la fusion.
- Le pipeline Jenkins doit être vert (lint, typecheck, tests, SonarQube).
- Fusion par la personne qui a ouvert la PR, une fois approuvée. Supprimer ensuite la branche distante.
- Si un fichier d'une autre membre doit être modifié, le signaler dans la PR et lui demander la relecture.

## 5. Secrets : jamais dans Git

- Le fichier `.env` est ignoré ; seul `.env.example` (valeurs factices) est suivi.
- Clés AWS, tokens SonarQube et GitHub : dans les *credentials* Jenkins ou des variables d'environnement.
- Avant chaque commit : `git status` puis `git diff --staged` pour relire ce qui part.
- En cas de secret committé par erreur : **prévenir l'équipe et révoquer le secret immédiatement**
  (le supprimer dans un nouveau commit ne suffit pas, il reste dans l'historique).

## 6. Fins de ligne (Windows / Mac / Linux)

`.gitattributes` force les fins de ligne LF pour `Jenkinsfile`, `Dockerfile`, `*.sh` et `*.yml`, exécutés sous Linux.
Rien à faire de votre côté.

## 7. Protection de `main` (à activer par la propriétaire du dépôt)

Sur GitHub : *Settings → Branches → Add branch protection rule* (ou *Rulesets*), motif `main` :

- *Require a pull request before merging* — *Require approvals : 1*
- *Require status checks to pass* (quand Jenkins publie son statut sur GitHub)
- *Do not allow force pushes* et *Do not allow deletions*

Seule Ibtissam, propriétaire du dépôt, peut activer ces réglages.
