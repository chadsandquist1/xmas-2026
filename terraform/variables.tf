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
