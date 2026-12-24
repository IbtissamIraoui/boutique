# US10 — permissions, au strict minimum :
#   - l'utilisateur Jenkins peut seulement pousser dans le dépôt ECR du projet ;
#   - le serveur EC2 peut seulement télécharger les images (et être géré par SSM).

# ---------- Jenkins (credential « aws-ecr » du Jenkinsfile) ----------

resource "aws_iam_user" "jenkins" {
  name = "${var.name}-jenkins"
}

data "aws_iam_policy_document" "ecr_push" {
  statement {
    sid       = "EcrLogin"
    actions   = ["ecr:GetAuthorizationToken"]
    resources = ["*"] # cette action ne se limite pas à un dépôt
  }

  statement {
    sid = "EcrPush"
    actions = [
      "ecr:BatchCheckLayerAvailability",
      "ecr:BatchGetImage",
      "ecr:CompleteLayerUpload",
      "ecr:DescribeImages",
      "ecr:GetDownloadUrlForLayer",
      "ecr:InitiateLayerUpload",
      "ecr:PutImage",
      "ecr:UploadLayerPart",
    ]
    resources = [var.ecr_repository_arn]
  }
}

resource "aws_iam_user_policy" "jenkins_ecr_push" {
  name   = "ecr-push"
  user   = aws_iam_user.jenkins.name
  policy = data.aws_iam_policy_document.ecr_push.json
}

# La clé secrète est stockée dans l'état Terraform, chiffré et privé dans S3 (US11).
resource "aws_iam_access_key" "jenkins" {
  user = aws_iam_user.jenkins.name
}

# ---------- Serveur EC2 ----------

data "aws_iam_policy_document" "ec2_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "ec2" {
  name               = "${var.name}-ec2"
  assume_role_policy = data.aws_iam_policy_document.ec2_assume.json
}

resource "aws_iam_role_policy_attachment" "ec2_ecr_read" {
  role       = aws_iam_role.ec2.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
}

# Session Manager : accès console au serveur même sans SSH, utile en cas de panne.
resource "aws_iam_role_policy_attachment" "ec2_ssm" {
  role       = aws_iam_role.ec2.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_instance_profile" "ec2" {
  name = "${var.name}-ec2"
  role = aws_iam_role.ec2.name
}
