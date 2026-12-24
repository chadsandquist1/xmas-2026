# xmas-2026

A static site on S3 + CloudFront.

```
site/        the website (placeholder page for now)
terraform/   private S3 bucket + CloudFront distribution (state in s3://bramble-dash-tfstate-741448928264/xmas-2026/)
bootstrap/   one-time IAM role so GitHub Actions can deploy without AWS keys
```

Pull requests run a secret scan and post a Terraform plan. Pushing to `main` runs the secret scan, then deploys.

## One-time CI setup

Do this before the first push to `main`, or the deploy will fail.

1. `cd bootstrap && terraform init && terraform apply` (with your admin AWS credentials). Note the `github_actions_role_arn` output.
2. GitHub → Settings → Secrets and variables → Actions → secret `AWS_ROLE_ARN` = that ARN.

The GitHub OIDC provider is looked up, not created: `bramble-dash`'s bootstrap owns it, so don't destroy that one.
