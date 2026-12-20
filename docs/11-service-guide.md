# 11 — AWS service decision matrix

Use this as a quick reference; do not adopt every service simply because it exists.

| Service | Problem it solves | What to know before implementation | Capstone role |
|---|---|---|---|
| IAM / STS | Secure cloud access | temporary roles, resource policies, explicit deny | app/task/CI access |
| Organizations / SCP | Multi-account guardrails | SCP restricts, doesn't grant | separate environments |
| VPC | Network isolation | CIDR, subnets, routes, SG, NAT, endpoints | private API |
| Route 53 | DNS | hosted zone, alias, TTL | custom domains |
| ACM | TLS certificate management | domain validation, CloudFront us-east-1 | HTTPS |
| S3 | Durable object storage | keys, access block, policies, lifecycle/versioning, presign | React files + uploads |
| CloudFront | CDN/proxy | OAC, cache keys and behaviors, origin, edge functions | SPA delivery |
| EC2/EBS | VM and persistent block storage | patching, backups, instance profile, EBS AZ | alternative API runtime |
| ECR | Container registry | tags/digests, lifecycle, scans | image storage |
| ECS/Fargate | Container orchestration | service vs task, roles, subnet/SG, deployment | API/worker |
| ALB | HTTP traffic balancing | target groups, health, listeners, TLS, idle timeout | API endpoint |
| Lambda | Function execution | limits, cold start, retries, concurrency, connections | event handler alternative |
| API Gateway | Managed APIs | HTTP/REST tradeoffs, auth, throttling, timeout | alternative ingress |
| Cognito | Customer identity | user pool, client no secret, code PKCE, JWT, scopes | login |
| Secrets Manager / SSM Parameter Store | Runtime secret/config storage | rotation and injection/reload, policies, KMS | Mongo URI |
| KMS | Encryption keys | key policy vs identity policy, rotation, grants | approved encryption |
| RDS/Aurora | Managed relational DB | schema/migrations, connection limits, backups | alternate architecture |
| DynamoDB | Access-pattern-based NoSQL | key design, indexes, conditional writes, capacity | alternate architecture |
| DocumentDB | Mongo-compatible database API | compatibility tests, differences, cluster costs | assess alternative |
| ElastiCache | Distributed cache | cache invalidation, TTL, stamps, failover | optional API cache |
| SQS | Queue work | visibility, at-least-once, DLQ, idempotency | task worker |
| SNS | Fan-out messages | subscriptions, filtering, retries | alarm notifications |
| EventBridge | Route events | rules, schema, target retries, schedules | optional async |
| Step Functions | Workflow orchestration | transitions, retries, error paths/cost | optional workflow |
| CloudWatch | Operational telemetry | log retention, alarms, metrics | monitor |
| CloudTrail | AWS audit | management/data events, retention | investigate IAM |
| WAF | Layer 7 abuse controls | rule tuning, rate limits, false positives | optional |
| GuardDuty/Security Hub | Threat detection/security posture | finding triage and cost/coverage | organization-level |
| CloudFormation/CDK | Infrastructure as code | stack ownership, dependencies, updates/rollback | frontend stack |
| CodePipeline/CodeBuild | Managed CI/CD | roles, artifact, stages | GitHub Actions alternative |
| Bedrock | Managed foundation models | regional availability, model access, IAM, output reliability/cost | AI full-stack extension |
| Budgets/Cost Explorer | Finance visibility | alerts lag, tags and charges | lab accountability |

## Official references

- [AWS Architecture Center](https://aws.amazon.com/architecture/)
- [Well-Architected Framework](https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html)
- [AWS SDK for JavaScript v3](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/welcome.html)
- [AWS CLI v2 user guide](https://docs.aws.amazon.com/cli/latest/userguide/cli-chap-welcome.html)
- [CloudFormation template reference](https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-template-resource-type-ref.html)
- [AWS pricing](https://aws.amazon.com/pricing/) / [Pricing Calculator](https://calculator.aws/)
- [MongoDB Atlas documentation](https://www.mongodb.com/docs/atlas/)
- [GitHub Actions OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws)

Service availability, prices, quotas and console layouts evolve. Use the current official docs in your selected region. Chapter-specific references are linked at the bottom of individual labs.
