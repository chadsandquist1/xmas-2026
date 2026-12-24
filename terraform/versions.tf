terraform {
  required_version = ">= 1.5.0"

  # Shared state so both this Mac and GitHub Actions deploy against the same resources.
  # The bucket is shared with bramble-dash; each project has its own key.
  backend "s3" {
    bucket  = "bramble-dash-tfstate-741448928264"
    key     = "xmas-2026/terraform.tfstate"
    region  = "us-east-1"
    encrypt = true
  }

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project   = "xmas-2026"
      ManagedBy = "terraform"
    }
  }
}
