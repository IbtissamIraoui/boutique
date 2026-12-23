variable "name" { type = string }
variable "vpc_id" { type = string }
variable "subnet_id" { type = string }
variable "instance_type" { type = string }
variable "instance_profile_name" { type = string }
variable "ssh_public_key" { type = string }
variable "ssh_allowed_cidrs" { type = list(string) }
