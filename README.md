# A Christmas Walk through Arneson Acres

A 3D Christmas-evening walk from 7000 West Shore Drive, out the back gate and through Arneson Acres Park in Edina, Minnesota. Phones first, no build step, no servers.

```
site/        the website: plain HTML, CSS and JavaScript modules
  js/layout.js      the real place in metres: walk route, paths, tree stands, gardens, dogs
  js/house.js       7000 West Shore Drive, measured from the architect's elevations
  js/fountain.js    the park fountain in its winter dress
  js/buildings.js   yard, neighbours, museum, gazebo, Tranquility Garden
  js/sleigh.js      Santa's sleigh, beside Indy
  js/nutcracker.js  the 6 ft inflatable on the front lawn
  js/deer.js        the buck, doe and yearling in the long corridor
  js/meadow.js      the natural garden of long grasses on the hillside above the great tree
  js/people.js      the patio fire and its three people, and the sledders
  js/south.js       the south fence, the white pool house and the 1960s houses
  js/camera.js      glow, exposure, grading and film grain
  js/labyrinth.js   the stone labyrinth (a true single path)
  js/trees.js, lights.js, materials.js, audio.js, main.js
  vendor/           three.js r188, bundled and minified
showcase/    the living-room before/after page, served at /living-room/ (photos are uploaded separately, never committed)
living_room/ the Bedrock tool that makes those photos; see living_room/CLAUDE.md
terraform/   private S3 bucket + CloudFront distribution (state in s3://bramble-dash-tfstate-741448928264/xmas-2026/)
bootstrap/   one-time IAM role so GitHub Actions can deploy without AWS keys
```

Run it locally with `python3 -m http.server 4180 --directory site`, then open http://127.0.0.1:4180.

The live site is served under `/xmas/` (Terraform variable `site_path`); the bare domain redirects there. Keep links in `site/` relative. If the path changes, update the two `og:` URLs in `site/index.html` too.

Positions come from an aerial photo and OpenStreetMap (© OpenStreetMap contributors). The reference photos stay out of git (`inspiration_images/`).

Pull requests run a secret scan and post a Terraform plan. Pushing to `main` runs the secret scan, then deploys.

## One-time CI setup (already done)

1. `cd bootstrap && terraform init && terraform apply` (with your admin AWS credentials). Note the `github_actions_role_arn` output.
2. GitHub → Settings → Secrets and variables → Actions → secret `AWS_ROLE_ARN` = that ARN.

The GitHub OIDC provider is looked up, not created: `bramble-dash`'s bootstrap owns it, so don't destroy that one.
