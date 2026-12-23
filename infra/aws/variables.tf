variable "project" {
  description = "Préfixe des ressources."
  type        = string
  default     = "boutique"
}

variable "environment" {
  description = "Nom de l'environnement."
  type        = string
  default     = "prod"
}

variable "region" {
  description = "Région AWS (la même que le Jenkinsfile)."
  type        = string
  default     = "eu-west-3"
}

variable "ecr_repository" {
  description = "Nom du dépôt ECR, celui attendu par le Jenkinsfile."
  type        = string
  default     = "boutique"
}

variable "vpc_cidr" {
  type    = string
  default = "10.20.0.0/16"
}

variable "public_subnet_cidr" {
  type    = string
  default = "10.20.1.0/24"
}

variable "instance_type" {
  description = "t3.micro : compris dans l'offre gratuite la première année."
  type        = string
  default     = "t3.micro"
}

variable "ssh_public_key" {
  description = "Clé publique SSH (contenu de ~/.ssh/boutique-ec2.pub) utilisée par Jenkins pour déployer."
  type        = string
}

variable "ssh_allowed_cidrs" {
  description = "Adresses autorisées en SSH, par exemple [\"203.0.113.7/32\"] (ton IP publique, là où tourne Jenkins)."
  type        = list(string)

  validation {
    condition     = !contains(var.ssh_allowed_cidrs, "0.0.0.0/0")
    error_message = "Ne pas ouvrir SSH à tout Internet : mettre ton IP en /32."
  }
}

variable "budget_email" {
  description = "Adresse qui reçoit l'alerte de budget. Vide = pas d'alerte."
  type        = string
  default     = ""
}

variable "budget_limit_usd" {
  description = "Seuil mensuel de l'alerte de coût, en dollars."
  type        = number
  default     = 5
}
