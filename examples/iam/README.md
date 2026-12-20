# IAM examples

These are templates, not active policies and not usable until you replace every placeholder. Confirm account, region, resource names, intended identity, SCPs and KMS key policies. Use separate roles for API, worker, execution and CI; never grant these to customer users.

- api-task.json: optional direct upload signing and queue submission.
- worker-task.json: main queue consumption.
- execution-secret.json: supplemental secret access on ECS execution role (use normal ECS execution policies for ECR/logs and scoped KMS access if required).
- github-oidc-trust.json: role trust policy restricted to an approved environment.
- frontend-deploy.json: scope CI deployment to one static site.

Task/execution roles need ECS task trust (ecs-tasks.amazonaws.com; scope source account/ARN where supported). Do not copy a broad administrator policy to fix an access error. Scope IAM permissions, use policy validation and test with authorized credentials.
