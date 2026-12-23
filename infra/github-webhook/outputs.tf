output "webhook_url" {
  value = github_repository_webhook.jenkins.configuration[0].url
}
