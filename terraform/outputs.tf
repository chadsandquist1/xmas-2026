output "bucket_name" {
  description = "Name of the private S3 bucket holding the site files."
  value       = aws_s3_bucket.site.bucket
}

output "site_url" {
  description = "HTTPS link to the site, served by CloudFront."
  value       = "https://${aws_cloudfront_distribution.site.domain_name}/${var.site_path}/"
}

output "cloudfront_distribution_id" {
  description = "CloudFront distribution ID, for cache invalidations."
  value       = aws_cloudfront_distribution.site.id
}

output "showcase_url" {
  description = "HTTPS link to the living-room showcase."
  value       = "https://${aws_cloudfront_distribution.site.domain_name}/${var.showcase_path}/"
}
