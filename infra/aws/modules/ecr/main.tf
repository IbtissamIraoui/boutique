# US10 — dépôt ECR des images de l'application.

resource "aws_ecr_repository" "this" {
  name                 = var.name
  image_tag_mutability = "MUTABLE" # le pipeline met à jour le tag « latest »
  force_delete         = true      # terraform destroy fonctionne même s'il reste des images

  # Analyse de vulnérabilités à chaque push.
  image_scanning_configuration {
    scan_on_push = true
  }

  encryption_configuration {
    encryption_type = "AES256"
  }
}

# Ne garde que les 10 dernières images : le stockage ECR reste dans l'offre gratuite.
resource "aws_ecr_lifecycle_policy" "this" {
  repository = aws_ecr_repository.this.name
  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Garder les 10 dernières images"
      selection = {
        tagStatus   = "any"
        countType   = "imageCountMoreThan"
        countNumber = 10
      }
      action = { type = "expire" }
    }]
  })
}
