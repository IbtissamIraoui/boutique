output "app_url" {
  description = "Adresse publique de la boutique."
  value       = "http://${module.ec2.public_ip}"
}

output "ec2_public_ip" {
  description = "À mettre dans la variable EC2_HOST de Jenkins."
  value       = module.ec2.public_ip
}

output "ssh_command" {
  value = "ssh -i ~/.ssh/boutique-ec2 ec2-user@${module.ec2.public_ip}"
}

output "ecr_repository_url" {
  value = module.ecr.repository_url
}

output "jenkins_access_key_id" {
  description = "Credential Jenkins « aws-ecr » (Access Key ID)."
  value       = module.iam.jenkins_access_key_id
}

output "jenkins_secret_access_key" {
  description = "Credential Jenkins « aws-ecr » (Secret). Lire avec : terraform output -raw jenkins_secret_access_key"
  value       = module.iam.jenkins_secret_access_key
  sensitive   = true
}
