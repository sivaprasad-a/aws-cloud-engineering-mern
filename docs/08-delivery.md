# 08 — CI/CD, GitHub OIDC, CloudFormation and releases

**Problem:** Manual console clicks lead to environment drift, inconsistent builds and credentials in pipelines. CI tests each change; CD delivers controlled, reproducible releases; IaC makes infrastructure reviewable and repeatable.

## Pipeline

```mermaid
flowchart LR
 C[PR] --> T[Test API / build React]
 T --> M[Review + merge]
 M --> D[Manual approved deploy]
 D --> O[GitHub OIDC AssumeRole]
 O --> S[S3 assets then index]
 S --> I[CloudFront invalidation]
 I --> V[Smoke test]
 V --> R[Promote or rollback]
```

The included [CI workflow](../.github/workflows/ci.yml) validates API unit tests and builds frontend. It uses npm ci with committed lockfiles for repeatable dependency installation. The [deploy workflow](../.github/workflows/deploy-frontend.yml) is workflow_dispatch only. It updates an existing dedicated frontend stack's bucket, not arbitrary infrastructure. No AWS deployment occurs automatically from a push.

## Setup OIDC

1. AWS IAM: add OpenID Connect provider https://token.actions.githubusercontent.com with audience sts.amazonaws.com. If already configured, reuse after reviewing.
2. Create role trusted only by the approved GitHub repository/environment. See [trust policy](../examples/iam/github-oidc-trust.json). Replace ACCOUNT and, if using a fork, the repository name; keep StringEquals for aud and sub. The example sub is repo:OWNER/REPO:environment:lab.
3. Give that role only S3 ListBucket on the frontend bucket, PutObject on its objects and CloudFront CreateInvalidation on the specific distribution. See [frontend deployment permissions](../examples/iam/frontend-deploy.json). Do not grant full cloud admin.
4. GitHub repository: create environment **lab**, restrict deployment branches to main and add approval rules if available. Create environment variables AWS_ROLE_ARN, AWS_REGION, WEBSITE_BUCKET, DISTRIBUTION_ID, VITE_API_URL, VITE_COGNITO_AUTHORITY, VITE_COGNITO_CLIENT_ID. Use CloudFormation outputs from chapter 03. Variables are not tokens; do not put secrets in frontend.
5. Check the cloud role trust subject matches exactly; manually run workflow from main. Review deploy logs and open the site. Use `aws sts get-caller-identity` within job to check principal (workflow prints identity). Protect workflow files and environment access. Pin actions to reviewed commit SHAs in production; major tags used here for readability.
6. Keep the previous frontend artifact (build output and asset filenames). If the deployment breaks, re-upload the previous index last and invalidate index and root; old hashed assets are kept. If assets removed, restore them before restoring index.

## Backend CI/CD design (manual steps in chapter 04)

On approved merge: unit/integration tests → build Linux container → scan image and SBOM → publish commit-tag or digest to ECR via constrained role → render new task definition → deploy ECS → wait for healthy → smoke test. Use deployment circuit breaker and alarms, note previous revision. Separate infrastructure provisioning permissions from deployment permissions; iam:PassRole should name only the required task/execution roles.

## CloudFormation vs CDK vs Terraform

- CloudFormation: native declarative stacks (YAML/JSON); change sets, outputs, dependencies and drift detection. Template in infra/frontend.yml.
- CDK: model infrastructure in code (TypeScript is a good fit for MERN engineers), synthesize CloudFormation; review synthesized changes and permissions.
- Terraform: provider-based declarative HCL, remote state/locking, plan then apply; state is sensitive. Do not use multiple tools to own the same resource.

```bash
aws cloudformation validate-template --template-body file://infra/frontend.yml
aws cloudformation describe-stacks --stack-name cloudtasks-frontend-lab --query 'Stacks[0].StackStatus'
aws cloudformation detect-stack-drift --stack-name cloudtasks-frontend-lab
```

Validation checks template structure, not access, all service behavior or costs. Use reviewed change sets for updates. Review replacements (may delete data); no blind force-redeploy.

## Common failure modes

- OIDC AssumeRole denied: aud/sub, environment spelling, workflow permission id-token:write, trust policy, account.
- S3 upload AccessDenied: role identity policy, bucket policy, SCP, encryption constraints, exact key prefix.
- ECS new revision never healthy: logs, target health reason, startup DB connection, image digest architecture, grace time.
- Build succeeded but stale UI: asset/index ordering and CloudFront cache/invalidation.
- Deploy role too powerful: scope resource ARNs, approval environments and custom trust constraints.

Cleanup: disable lab deploy workflow while tearing down stack; remove role/environment configuration and unused OIDC provider only if no other workflows use it. Remove images and build artifacts per retention policy.

Official: [GitHub OIDC in AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws), [CloudFormation change sets](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-changesets.html).
