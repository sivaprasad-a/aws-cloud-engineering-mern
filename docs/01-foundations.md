# 01 — Accounts, IAM, CLI and billing

**Problem:** A developer needs reliable access to infrastructure without spreading administrator keys or accidentally deploying in production.

## Must know

- A Region is a geographic AWS location; Availability Zones are isolated locations within a Region. Multi-AZ improves availability, not multi-region disaster recovery.
- An AWS account is a security and billing boundary. Use separate sandbox, staging and production accounts when practical.
- IAM authenticates principals and authorizes actions. A role is an identity assumed temporarily; a policy describes allowed/denied actions/resources/conditions. Explicit deny wins. SCPs set organization guardrails; they do not grant permissions.
- IAM user/role permissions are not Cognito customer-user permissions. Never put AWS keys inside React code.
- Shared responsibility: AWS secures the cloud infrastructure; you configure identities, workloads, networks, data and operational controls appropriate to the service.
- Resource tags help ownership and cost allocation (e.g. Project=cloudtasks, Environment=lab, Owner=your-name).

## Hands-on lab (15–30 min)

1. Use a personal sandbox account, protect root with MFA and do not generate root access keys. Configure IAM Identity Center or obtain an approved federated role. Avoid persistent IAM keys.
2. In Billing & Cost Management, create a small monthly AWS Budget with actual + forecast alerts (e.g. thresholds 50%, 80%, 100% of your chosen budget). Verify notification email. Review Cost Explorer. **Budget data can lag and alerts do not automatically stop charges.**
3. Install AWS CLI v2. Authenticate via Identity Center if configured:

```bash
aws configure sso --profile cloudtasks-lab
aws sso login --profile cloudtasks-lab
export AWS_PROFILE=cloudtasks-lab
export AWS_REGION=us-west-2
export AWS_DEFAULT_REGION=$AWS_REGION
aws sts get-caller-identity
aws configure list
```

Expected: intended sandbox account ID and an assumed role ARN. Replace the sample region for your use case; Cognito, tasks, SQS, S3 and database region should be aligned when feasible.

4. Run a read-only command permitted by your role:

```bash
aws s3 ls
```

If denied, ask the owner to grant the minimum access appropriate for the lab rather than using administrator credentials or broad wildcards.

5. For each deployment, record resources, region, stack, owner, estimate, cleanup date. Review the [AWS Pricing Calculator](https://calculator.aws/) before creating an always-on service.

## IAM mental model

| Identity | Example permission | Never do |
|---|---|---|
| Developer federated role | Deploy lab stack | Share session credentials |
| ECS execution role | Pull ECR image, log delivery, read injected DB secret | Use as the API app identity |
| ECS task role | Put objects in designated upload prefix, send queue message | Grant all S3/SQS actions on all resources |
| CI OIDC role | Deploy approved app environment | Trust every repository/branch |
| Customer | App API authorization via Cognito access token | Assign cloud admin privileges |

See [IAM examples](../examples/iam). Use IAM Access Analyzer and CloudTrail to investigate permissions. If a policy references placeholders, replace them before use.

## Check your understanding / cleanup

- Explain a 403 from IAM vs a 403 from an Express endpoint.
- Which AWS account and region are active? Why is a budget not a spending cap?
- Log out with `aws sso logout` after finishing (clears cached SSO sessions); retain MFA and budget alerts.
- No billable resources are needed for this lab beyond an account as configured.

Official: [IAM best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html), [CLI SSO](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sso.html), [Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html).
