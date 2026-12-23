# US09 — Infrastructure AWS de Maison Atlas.
#
#   Internet ──► IGW ──► sous-réseau public ──► EC2 (Docker : app + PostgreSQL)
#                                                  ▲
#   Jenkins ──push──► ECR ──pull (rôle IAM)────────┘
#      └──────────── SSH (déploiement, US17) ──────┘

module "network" {
  source             = "./modules/network"
  name               = "${var.project}-${var.environment}"
  vpc_cidr           = var.vpc_cidr
  public_subnet_cidr = var.public_subnet_cidr
}

# US10 — registre des images Docker.
module "ecr" {
  source = "./modules/ecr"
  name   = var.ecr_repository
}

# US10 — droits : Jenkins pousse, l'EC2 télécharge.
module "iam" {
  source             = "./modules/iam"
  name               = "${var.project}-${var.environment}"
  ecr_repository_arn = module.ecr.repository_arn
}

module "ec2" {
  source                = "./modules/ec2"
  name                  = "${var.project}-${var.environment}"
  vpc_id                = module.network.vpc_id
  subnet_id             = module.network.public_subnet_id
  instance_type         = var.instance_type
  instance_profile_name = module.iam.ec2_instance_profile_name
  ssh_public_key        = var.ssh_public_key
  ssh_allowed_cidrs     = var.ssh_allowed_cidrs
}

# Garde-fou de coût : un e-mail dès que la prévision dépasse le seuil.
resource "aws_budgets_budget" "monthly" {
  count        = var.budget_email == "" ? 0 : 1
  name         = "${var.project}-mensuel"
  budget_type  = "COST"
  limit_amount = tostring(var.budget_limit_usd)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 80
    threshold_type             = "PERCENTAGE"
    notification_type          = "FORECASTED"
    subscriber_email_addresses = [var.budget_email]
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "ACTUAL"
    subscriber_email_addresses = [var.budget_email]
  }
}
