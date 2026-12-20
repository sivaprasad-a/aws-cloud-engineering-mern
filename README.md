# AWS Cloud Engineering for MERN Developers

A hands-on engineering handbook for experienced React, Node.js and MongoDB developers moving into cloud architecture. Learn the problem **before** the service, then implement, observe, break, fix and clean up.

**Capstone:** CloudTasks — a React SPA with Express REST APIs, MongoDB, optional Cognito login, direct file upload to private S3, and asynchronous task processing with SQS. The basic app runs locally without an AWS account. Cloud features are opt-in; do not deploy the local demo authentication publicly.

## Start here

1. [Account, IAM, CLI and cost controls](docs/01-foundations.md)
2. [Run the MERN application locally](docs/02-local-mern.md)
3. [Host React: S3, CloudFront, Route 53, ACM](docs/03-frontend.md)
4. [Network and compute: VPC, EC2, ALB, ECR, ECS Fargate](docs/04-backend.md)
5. [MongoDB Atlas, database networking and Secrets Manager](docs/05-data.md)
6. [Cognito, JWT authorization and API security](docs/06-auth.md)
7. [S3 uploads, SQS, Lambda, SNS and EventBridge](docs/07-integrations.md)
8. [CI/CD, GitHub Actions OIDC and infrastructure as code](docs/08-delivery.md)
9. [Observability, reliability, security, cost and troubleshooting](docs/09-operations.md)
10. [Architect-level interview questions and practice projects](docs/10-interviews.md)
11. [Service reference and decision matrix](docs/11-service-guide.md)

## Target architecture

```mermaid
flowchart TD
  U[Browser / React] -->|HTTPS| CF[CloudFront]
  CF -->|OAC| FE[Private S3: static build]
  U -->|OAuth code + PKCE| CO[Cognito user pool]
  U -->|HTTPS access token| ALB[Application Load Balancer]
  ALB --> API[Express on ECS Fargate]
  ECR[ECR container registry] -. image .-> API
  SM[Secrets Manager] -. DB secret .-> API
  API -->|TLS| DB[(MongoDB Atlas)]
  API -->|Presigned POST| U
  U -->|Direct upload| FS[Private S3: files]
  API -->|enqueue| Q[SQS standard queue]
  Q --> W[ECS Node worker]
  W --> DB
  Q --> DLQ[Dead-letter queue]
  API -. logs and metrics .-> CW[CloudWatch]
  W -. logs .-> CW
  GH[GitHub Actions] -. OIDC / CI-CD .-> FE
  GH -. image / rollout .-> ECR
```

This is a learning target, not a claim of deployed infrastructure. Static hosting has a runnable CloudFormation template; the other AWS labs are console/CLI walkthroughs and app integrations. The sample deliberately keeps frontend and API origins separate. An enterprise version can use a single CloudFront domain with separate origin behaviors.

## What problems are we solving?

| MERN pain point | AWS capability | What you must understand |
|---|---|---|
| Serving static React assets globally | S3 + CloudFront | private origin, CDN cache, SPA deep links, TLS |
| Running Node when laptop is offline | EC2 or ECS Fargate | process lifecycle, containers, ports, health checks |
| Deploying container images | ECR + ECS | immutable tags, task definitions, rollbacks |
| Handling traffic and failures | ALB + ECS scaling | target health, AZs, horizontal scaling, stateless API |
| Securing resources | IAM, VPC, security groups | roles vs policies, subnet routes, least privilege |
| User login | Cognito | code + PKCE, access vs ID tokens, per-user authorization |
| Storing customer files | S3 | object keys, private buckets, presigned uploads, lifecycle |
| Long-running work | SQS + worker or Lambda | duplicate delivery, retries, DLQ, idempotency |
| Secret management | Secrets Manager | access role, rotation, restart/reload behavior |
| Incident investigation | CloudWatch + CloudTrail | logs vs metrics vs audit events, alarms, correlation |
| Repeatable releases | CloudFormation + GitHub Actions | IaC, OIDC, tests, versioning, rollback |
| Sustainable ownership | Budgets, Cost Explorer | cost drivers, retention, cleanup; alerts are not caps |

## Repo layout

- `app/` — React + Express + MongoDB reference app, Docker Compose for the local DB, test suite
- `infra/frontend.yml` — private S3 + CloudFront + SPA URI rewrite, outputs for deployment
- `examples/iam/` — illustrative least-privilege and OIDC policy examples (replace placeholders)
- `.github/workflows/` — PR validation and explicitly manual static-site deployment
- `docs/` — problem-first labs, commands, checks, common incidents, and interview prep

## 4-week micro-learning roadmap

| Week | Focus | Evidence of completion |
|---|---|---|
| 1 | IAM, billing, CLI, local MERN, S3/CloudFront | CLI identity verified; React deployed, direct S3 forbidden, deep link works |
| 2 | VPC, EC2 vs containers, ECR, ECS, ALB, Atlas | API health reaches ALB; DB inaccessible to unauthorized clients; rollout understood |
| 3 | Cognito, private uploads, SQS + worker | unauthorized calls rejected, cross-user access rejected, duplicate job safe |
| 4 | IaC, GitHub OIDC, observability, recovery | repeatable release, alarm/runbook, documented rollback and cost cleanup |

Suggested rhythm: 30–45 minutes daily. Explain a service in two sentences, perform one lab, write one incident note, then answer one interview question from memory.

## Important guardrails

- Use a sandbox AWS account, MFA and short-lived credentials. Never commit secrets or deploy with a root credential.
- Confirm account and AWS Region before **every** create/delete command. Use separate lab resource names.
- AWS resources may incur charges even when idle; NAT gateways, ALBs, running tasks, public IPv4 addresses, data transfer and Atlas can all cost money. Read the cleanup steps before deployment. Set budgets/alerts but do not treat them as hard spending limits.
- The code is intentionally small and educational, not a hardened multi-tenant SaaS product. Read each lab's production cautions.
- No real customer information should be used in labs. Use fake tasks and harmless small files.
- Commands use Bash (macOS/Linux/WSL); adjust paths and quoting for PowerShell. AWS CLI v2, Node.js 22+, Docker or a local MongoDB are expected.
- No AWS resources are provisioned merely by cloning this repo. Running deployment commands or the manual workflow can create costs.

See [official reference links](docs/11-service-guide.md#official-references) and [production checklist](docs/09-operations.md).
