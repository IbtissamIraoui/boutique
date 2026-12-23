# US15 — webhook GitHub → Jenkins : chaque push lance le pipeline.
# Le Jenkinsfile écoute déjà ces appels (triggers { githubPush() }).
#
# Jenkins doit être joignable depuis Internet. S'il tourne sur un poste,
# exposer le port 8080 avec un tunnel (ngrok, cloudflared) et donner son URL.
# Le jeton GitHub vient de la variable d'environnement GITHUB_TOKEN (jamais dans Git).

terraform {
  required_version = ">= 1.10"
  required_providers {
    github = {
      source  = "integrations/github"
      version = "~> 6.0"
    }
  }
}

provider "github" {
  owner = var.github_owner
}

resource "github_repository_webhook" "jenkins" {
  repository = var.repository
  active     = true
  events     = ["push", "pull_request"]

  configuration {
    url          = "${trimsuffix(var.jenkins_url, "/")}/github-webhook/"
    content_type = "json"
    insecure_ssl = false
    secret       = var.webhook_secret == "" ? null : var.webhook_secret
  }
}
