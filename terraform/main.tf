locals {
  site_dir = "${path.module}/../site"

  content_types = {
    html        = "text/html; charset=utf-8"
    js          = "text/javascript; charset=utf-8"
    css         = "text/css; charset=utf-8"
    webmanifest = "application/manifest+json"
    json        = "application/json"
    png         = "image/png"
    jpg         = "image/jpeg"
    svg         = "image/svg+xml"
    ico         = "image/x-icon"
    woff2       = "font/woff2"
  }

  site_files = fileset(local.site_dir, "**")
}

resource "random_id" "suffix" {
  byte_length = 4
}

# ---------- private bucket ----------

resource "aws_s3_bucket" "site" {
  bucket        = "${var.bucket_prefix}-${random_id.suffix.hex}"
  force_destroy = true
}

resource "aws_s3_bucket_ownership_controls" "site" {
  bucket = aws_s3_bucket.site.id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

# Nothing is public; only CloudFront can read the bucket.
resource "aws_s3_bucket_public_access_block" "site" {
  bucket = aws_s3_bucket.site.id

  block_public_acls       = true
  ignore_public_acls      = true
  block_public_policy     = true
  restrict_public_buckets = true
}

resource "aws_s3_object" "site" {
  for_each = local.site_files

  bucket       = aws_s3_bucket.site.id
  key          = "${var.site_path}/${each.value}"
  source       = "${local.site_dir}/${each.value}"
  etag         = filemd5("${local.site_dir}/${each.value}")
  content_type = lookup(local.content_types, lower(element(split(".", each.value), length(split(".", each.value)) - 1)), "application/octet-stream")

  # Everything outside images/ always revalidates so updates show up right away.
  cache_control = startswith(each.value, "images/") ? "public, max-age=86400" : "no-cache"

  # If the path changes, upload the new copies before removing the old ones.
  lifecycle {
    create_before_destroy = true
  }
}

# ---------- CloudFront (HTTPS) ----------

resource "aws_cloudfront_origin_access_control" "site" {
  name                              = "${aws_s3_bucket.site.bucket}-oac"
  description                       = "Xmas 2026 bucket access"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# CachingOptimized honors each object's Cache-Control (pages use no-cache) and,
# unlike UseOriginCacheControlHeaders, does not forward the Host header, which S3 rejects.
data "aws_cloudfront_cache_policy" "optimized" {
  name = "Managed-CachingOptimized"
}

# The site lives under /<site_path>/. S3 has no directory indexes, so this serves index.html there,
# and sends the bare domain (the original address) to the new one.
resource "aws_cloudfront_function" "site_path" {
  name    = "${aws_s3_bucket.site.bucket}-site-path"
  runtime = "cloudfront-js-2.0"
  comment = "Serve the site under /${var.site_path}/"
  publish = true
  code    = templatefile("${path.module}/site-path.js.tftpl", { site_path = var.site_path })
}

resource "aws_cloudfront_distribution" "site" {
  enabled         = true
  is_ipv6_enabled = true
  comment         = "Xmas 2026"
  price_class     = "PriceClass_100"

  # Upload files before pointing the distribution at them.
  depends_on = [aws_s3_object.site]

  origin {
    domain_name              = aws_s3_bucket.site.bucket_regional_domain_name
    origin_id                = "s3-site"
    origin_access_control_id = aws_cloudfront_origin_access_control.site.id
  }

  default_cache_behavior {
    target_origin_id       = "s3-site"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true
    cache_policy_id        = data.aws_cloudfront_cache_policy.optimized.id

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.site_path.arn
    }
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }
}

data "aws_iam_policy_document" "cloudfront_read" {
  statement {
    sid       = "AllowCloudFrontRead"
    effect    = "Allow"
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.site.arn}/*"]

    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.site.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "site" {
  bucket = aws_s3_bucket.site.id
  policy = data.aws_iam_policy_document.cloudfront_read.json

  depends_on = [aws_s3_bucket_public_access_block.site]
}
