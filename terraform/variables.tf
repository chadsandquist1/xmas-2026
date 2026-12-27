variable "aws_region" {
  description = "AWS region for the website bucket."
  type        = string
  default     = "us-east-1"
}

variable "bucket_prefix" {
  description = "Prefix for the bucket name. A random suffix is appended so the name is globally unique."
  type        = string
  default     = "xmas-2026"
}

variable "site_path" {
  description = "Path segment the site is served under, without slashes."
  type        = string
  default     = "xmas"

  validation {
    condition     = can(regex("^[a-z0-9-]+$", var.site_path))
    error_message = "site_path must be a single lowercase segment without slashes."
  }
}

variable "showcase_path" {
  description = "Path segment the living-room showcase is served under, without slashes."
  type        = string
  default     = "living-room"

  validation {
    condition     = can(regex("^[a-z0-9-]+$", var.showcase_path))
    error_message = "showcase_path must be a single lowercase segment without slashes."
  }
}
