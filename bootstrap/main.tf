# One-time bootstrap. Apply locally with admin creds, then never again.
#
#   cd bootstrap
#   terraform init
#   terraform apply
#
# Outputs the IAM role ARN — set it as the AWS_ROLE_ARN secret in this repo's
# GitHub Actions settings (Settings → Secrets and variables → Actions).
#
# State is kept LOCAL on purpose. The role + policy change rarely; the parent
# .gitignore ignores *.tfstate.

terraform {
  required_version = ">= 1.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project   = "xmas-2026"
      ManagedBy = "terraform-bootstrap"
    }
  }
}

# --- OIDC provider ---
# AWS allows one per URL per account. bramble-dash's bootstrap owns it, so just look it up here.
data "aws_iam_openid_connect_provider" "github_actions" {
  url = "https://token.actions.githubusercontent.com"
}

data "aws_iam_policy_document" "github_actions_assume" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [data.aws_iam_openid_connect_provider.github_actions.arn]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    condition {
      test     = "StringLike"
      variable = "token.actions.githubusercontent.com:sub"
      # GitHub sends either the classic "repo:owner/name:..." subject or, newer, the immutable-ID form
      # "repo:owner@<owner id>/name@<repo id>:...". Accept both, pinned to this repository.
      values = [
        "repo:${var.github_repo}:*",
        "repo:${var.github_owner}@${var.github_owner_id}/${var.github_repo_name}@${var.github_repo_id}:*",
      ]
    }
  }
}

resource "aws_iam_role" "github_actions" {
  name               = "${var.prefix}-github-actions"
  assume_role_policy = data.aws_iam_policy_document.github_actions_assume.json
}

data "aws_iam_policy_document" "github_actions_permissions" {
  statement {
    sid       = "STSCaller"
    effect    = "Allow"
    actions   = ["sts:GetCallerIdentity"]
    resources = ["*"]
  }

  # State bucket — read/write/list the specific state key only.
  statement {
    sid       = "TerraformStateBucketList"
    effect    = "Allow"
    actions   = ["s3:ListBucket"]
    resources = ["arn:aws:s3:::${var.state_bucket}"]
  }

  statement {
    sid    = "TerraformStateObject"
    effect = "Allow"
    actions = [
      "s3:GetObject",
      "s3:PutObject",
      "s3:DeleteObject",
    ]
    resources = ["arn:aws:s3:::${var.state_bucket}/${var.state_key}"]
  }

  # The website bucket (xmas-2026-<random hex>) and the files in it.
  statement {
    sid     = "ProjectS3Buckets"
    effect  = "Allow"
    actions = ["s3:*"]
    resources = [
      "arn:aws:s3:::${var.prefix}-*",
      "arn:aws:s3:::${var.prefix}-*/*",
    ]
  }

  # The CloudFront distribution, its origin access control, the managed cache policy lookup and cache invalidations.
  statement {
    sid       = "CloudFront"
    effect    = "Allow"
    actions   = ["cloudfront:*"]
    resources = ["*"]
  }
}

resource "aws_iam_role_policy" "github_actions" {
  name   = "${var.prefix}-github-actions-policy"
  role   = aws_iam_role.github_actions.id
  policy = data.aws_iam_policy_document.github_actions_permissions.json
}
