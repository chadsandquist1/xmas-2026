#!/bin/sh
# Upload the approved photos. They stay out of git, so Terraform and GitHub Actions never see them.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
bucket=$(terraform -chdir="$here/../terraform" output -raw bucket_name)
dist=$(terraform -chdir="$here/../terraform" output -raw cloudfront_distribution_id)
aws s3 sync "$here/images" "s3://$bucket/living-room/images" --exclude '*' --include '*.jpg' --content-type image/jpeg --cache-control 'public, max-age=86400'
aws cloudfront create-invalidation --distribution-id "$dist" --paths '/living-room/images/*' --query Invalidation.Status --output text
