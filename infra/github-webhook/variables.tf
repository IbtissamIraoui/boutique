variable "github_owner" {
  type    = string
  default = "IbtissamIraoui"
}

variable "repository" {
  type    = string
  default = "boutique"
}

variable "jenkins_url" {
  description = "URL publique de Jenkins, par exemple https://xxxx.ngrok-free.app"
  type        = string

  validation {
    condition     = can(regex("^https://", var.jenkins_url))
    error_message = "L'URL de Jenkins doit être publique et en https://."
  }
}

variable "webhook_secret" {
  description = "Secret partagé facultatif (le même que dans Jenkins)."
  type        = string
  default     = ""
  sensitive   = true
}
