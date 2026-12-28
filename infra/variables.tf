variable "aws_region" {
  description = "AWS region for ECR, EC2, and IAM resources"
  type        = string
  default     = "ap-south-1"
}

variable "project_name" {
  description = "Project prefix for AWS resource naming"
  type        = string
  default     = "ryders-arena-dashboard"
}

variable "instance_type" {
  description = "EC2 instance type (Free Tier eligible in ap-south-1)"
  type        = string
  default     = "t3.micro"
}

variable "github_org" {
  description = "GitHub organization or username for OIDC trust policy"
  type        = string
  default     = "pk-digital-agency"
}

variable "github_repo" {
  description = "GitHub repository name for OIDC trust policy"
  type        = string
  default     = "ryders-arena-dashboard"
}
