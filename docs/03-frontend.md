# 03 — React deployment: S3 + CloudFront + DNS + TLS

**Problem:** A React SPA consists of static assets. Running a server for every page request adds maintenance and latency. S3 stores the compiled objects; CloudFront serves them over HTTPS near users and restricts direct origin access.

## Mental model

- S3 is object storage (bucket/key), neither a POSIX disk nor a Node runtime. Standard vs archival storage changes retrieval behavior and costs.
- CloudFront cache behavior determines which origin handles a path, which values form a cache key and which requests are allowed.
- Use an S3 REST origin with Origin Access Control (OAC), not a public S3 website endpoint. Keep Block Public Access enabled.
- React Router deep links need an index fallback; don't turn all missing assets into HTML. The template rewrites extensionless routes only.
- Fingerprinted build assets: cache for a long time; index.html: short/no cache to pick up fresh filenames. Publish assets first and index last; retain old assets for rollback.
- Route 53 hosts DNS, ACM issues TLS certificates. CloudFront custom-domain ACM certificates must be in us-east-1; regional ALB certificates go in the ALB region.

## Lab: deploy private static UI

This creates billable resources (S3 storage/requests, CloudFront requests/transfer). Review budget and cleanup first. Verify caller identity and region from chapter 01.

```bash
aws sts get-caller-identity
aws cloudformation deploy --stack-name cloudtasks-frontend-lab \
  --template-file infra/frontend.yml
aws cloudformation describe-stacks --stack-name cloudtasks-frontend-lab \
  --query 'Stacks[0].Outputs' --output table
```

Set the returned values:

```bash
export BUCKET='replace-with-WebsiteBucket-output'
export DIST_ID='replace-with-DistributionId-output'
export SITE_URL='replace-with-WebsiteUrl-output'
cd app/web
npm ci
# For a deployed API set its HTTPS origin and Cognito variables (chapter 06).
# Until the API is deployed, the UI loads but remote task requests cannot work.
VITE_API_URL=https://api.example.invalid npm run build
aws s3 sync dist/assets "s3://$BUCKET/assets" --cache-control 'public,max-age=31536000,immutable'
aws s3 cp dist/index.html "s3://$BUCKET/index.html" --cache-control 'no-cache'
aws cloudfront create-invalidation --distribution-id "$DIST_ID" --paths '/index.html' '/'
curl -I "$SITE_URL"
curl -I "$SITE_URL/tasks/123"
```

Expected: distribution may take time to become deployed; root and deep link return HTML content; `curl -I "https://$BUCKET.s3.$AWS_REGION.amazonaws.com/index.html"` without credentials must not return 200. A missing .js should not return index.html.

## Custom domain (optional, domain / hosted zone costs)

1. Request a public ACM certificate in us-east-1 for your owned app hostname. Validate with DNS CNAME.
2. In CloudFront, configure alternate domain name and select the issued certificate; wait for deployment.
3. Create Route 53 alias A/AAAA to the CloudFront distribution (or follow your DNS provider's procedure). Test HTTPS and redirects. Do not buy a domain solely to complete the static lab; default CloudFront hostname is enough.
4. If changing the template-created distribution outside IaC, record and reconcile drift before later stack updates.

## Troubleshoot

| Symptom | First checks |
|---|---|
| CloudFront 403 everywhere | OAC signing, bucket policy SourceArn, REST origin, index object |
| root loads, reload /tasks fails | function attached to viewer-request on default behavior |
| JS MIME error | missing hashed asset; incorrect rewrite or published index too early |
| stale UI | inspect Cache-Control, Age, correct distribution, invalidation status; release assets first |
| mixed content | API uses HTTP from HTTPS site; deploy HTTPS with certificate |
| CORS | API must explicitly allow the site's origin; CDN does not fix browser policy |

## Cleanup (destructive; dedicated lab only)

Removing a stack deletes its resources, not arbitrary assets. Confirm exact names and account. A nonempty S3 bucket blocks deletion.

```bash
aws s3 rm "s3://$BUCKET" --recursive --dryrun
# Only after confirming dedicated bucket contents:
aws s3 rm "s3://$BUCKET" --recursive
aws cloudformation delete-stack --stack-name cloudtasks-frontend-lab
aws cloudformation wait stack-delete-complete --stack-name cloudtasks-frontend-lab
```

If versioning was enabled, remove object versions/delete markers using S3 console before stack deletion. Delete any manually added DNS aliases, lab certificates and unused hosted zone separately.

Official: [CloudFront OAC](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html), [CloudFront functions URI rewrite example](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/example_cloudfront_functions_url_rewrite_single_page_apps_section.html), [ACM requirements](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/cnames-and-https-requirements.html).
