variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "prefix" {
  description = "Resource name prefix for this project"
  type        = string
  default     = "xmas-2026"
}

variable "github_repo" {
  description = "GitHub repo allowed to assume the CI role (format: owner/repo)"
  type        = string
  default     = "chadsandquist1/xmas-2026"
}

variable "state_bucket" {
  description = "Existing S3 bucket holding terraform state (shared with bramble-dash; each project has its own key)"
  type        = string
  default     = "bramble-dash-tfstate-741448928264"
}

variable "state_key" {
  description = "S3 key for this project's terraform state file"
  type        = string
  default     = "xmas-2026/terraform.tfstate"
}

variable "github_owner" {
  description = "GitHub account that owns the repo"
  type        = string
  default     = "chadsandquist1"
}

variable "github_repo_name" {
  description = "Repository name without the owner"
  type        = string
  default     = "xmas-2026"
}

# GitHub's numeric IDs (public, not secrets): `gh api repos/<owner>/<repo> -q '.owner.id, .id'`
variable "github_owner_id" {
  description = "Numeric ID of the GitHub account"
  type        = string
  default     = "25237333"
}

variable "github_repo_id" {
  description = "Numeric ID of the repository"
  type        = string
  default     = "1510322877"
}
