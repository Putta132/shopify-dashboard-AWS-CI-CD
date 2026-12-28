output "ecr_repository_url" {
  description = "Amazon ECR repository URI"
  value       = aws_ecr_repository.app.repository_url
}

output "aws_role_arn" {
  description = "IAM OIDC Role ARN for GitHub Secret AWS_ROLE_ARN"
  value       = aws_iam_role.github_actions.arn
}

output "ec2_host" {
  description = "EC2 Public IPv4 for GitHub Secret EC2_HOST"
  value       = aws_instance.app_server.public_ip
}

output "ec2_ssh_key_path" {
  description = "Path to generated SSH private key for GitHub Secret EC2_SSH_KEY"
  value       = local_file.private_key.filename
}
