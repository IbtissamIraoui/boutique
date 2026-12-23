variable "project" {
  description = "Préfixe des ressources."
  type        = string
  default     = "boutique"
}

variable "region" {
  description = "Région AWS (la même que le Jenkinsfile)."
  type        = string
  default     = "eu-west-3"
}
