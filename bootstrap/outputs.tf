output "github_actions_role_arn" {
  description = "IAM role ARN for GitHub Actions — set as AWS_ROLE_ARN repo secret"
  value       = aws_iam_role.github_actions.arn
}

output "oidc_provider_arn" {
  description = "GitHub OIDC provider ARN (owned by the bramble-dash bootstrap)"
  value       = data.aws_iam_openid_connect_provider.github_actions.arn
}
