# US09 — serveur de l'application : Amazon Linux 2023 + Docker, préparé au démarrage.

# Toujours la dernière image Amazon Linux 2023 publiée par AWS.
data "aws_ssm_parameter" "al2023" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64"
}

resource "aws_security_group" "app" {
  name        = "${var.name}-app"
  description = "Boutique : HTTP public, SSH restreint"
  vpc_id      = var.vpc_id
  tags        = { Name = "${var.name}-app" }
}

resource "aws_vpc_security_group_ingress_rule" "http" {
  security_group_id = aws_security_group.app.id
  description       = "Site web"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
}

resource "aws_vpc_security_group_ingress_rule" "ssh" {
  for_each          = toset(var.ssh_allowed_cidrs)
  security_group_id = aws_security_group.app.id
  description       = "SSH (Jenkins et administration)"
  cidr_ipv4         = each.value
  ip_protocol       = "tcp"
  from_port         = 22
  to_port           = 22
}

resource "aws_vpc_security_group_egress_rule" "all" {
  security_group_id = aws_security_group.app.id
  description       = "Sorties (ECR, mises a jour)"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}

resource "aws_key_pair" "deploy" {
  key_name   = "${var.name}-deploy"
  public_key = var.ssh_public_key
}

resource "aws_instance" "app" {
  ami                    = data.aws_ssm_parameter.al2023.value
  instance_type          = var.instance_type
  subnet_id              = var.subnet_id
  vpc_security_group_ids = [aws_security_group.app.id]
  key_name               = aws_key_pair.deploy.key_name
  iam_instance_profile   = var.instance_profile_name
  user_data              = file("${path.module}/user_data.sh")

  # IMDSv2 obligatoire (protège les identifiants du rôle IAM).
  metadata_options {
    http_tokens   = "required"
    http_endpoint = "enabled"
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = 20 # Go, dans l'offre gratuite (30 Go)
    encrypted   = true
  }

  tags = { Name = "${var.name}-app" }

  lifecycle {
    # Une nouvelle AMI publiée par AWS ne doit pas recréer le serveur (et effacer la base).
    ignore_changes = [ami, user_data]
  }
}

# IP publique fixe : elle ne change pas si le serveur est arrêté puis relancé.
resource "aws_eip" "app" {
  domain   = "vpc"
  instance = aws_instance.app.id
  tags     = { Name = "${var.name}-app" }
}
