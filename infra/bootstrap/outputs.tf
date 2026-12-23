output "state_bucket" {
  description = "Bucket à mettre dans infra/aws/backend.hcl."
  value       = aws_s3_bucket.state.bucket
}

output "backend_hcl" {
  description = "Contenu prêt à copier dans infra/aws/backend.hcl."
  value       = <<-EOT
    bucket       = "${aws_s3_bucket.state.bucket}"
    key          = "boutique/aws/terraform.tfstate"
    region       = "${var.region}"
    encrypt      = true
    use_lockfile = true
  EOT
}
