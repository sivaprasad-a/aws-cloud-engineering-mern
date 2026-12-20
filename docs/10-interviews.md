# 10 — Senior / lead cloud engineering interview prep

Practice answering each in 60–90 seconds: problem → design → trade-off → operational verification. Do not claim a lab is production experience.

| Frequently asked question | Strong answer / distinction |
|---|---|
| How do you deploy a React application on AWS? | Build static assets, private S3 REST origin behind CloudFront OAC, HTTPS, SPA rewrite, cache hashed assets, publish index last, invalidate index. Verify direct S3 denied and deep links work. |
| Why S3 + CloudFront vs EC2? | Static build doesn't need compute for rendering. CDN edge cache helps latency. SSR/Node needs runtime, e.g. ECS/Lambda/framework hosting. |
| What is S3 durability vs availability? | Durability describes preserving objects; availability describes successful access now. Design for deletion/versioning/backup and availability requirements independently. |
| What happens if user refreshes /orders/123? | S3 looks for a key that may not exist; rewrite app routes to index without rewriting asset/API paths. |
| Where store React environment variables? | Build-time public config in Vite; everything in browser bundle visible. Backend secrets in Secrets Manager or approved secret store. |
| CloudFront returns stale HTML. | Inspect cache headers/key/behavior, deploy hashed assets first, index with low TTL, invalidate index; preserve prior release. |
| How would you deploy MERN at scale? | CloudFront static UI, ALB + ECS service private subnets, Atlas secure networking, secrets, Cognito, async jobs; multi-AZ and observable CI/CD. |
| EC2 vs ECS vs Lambda? | VM control vs orchestrated containers vs bounded event functions; select by workload, lifecycle, operational skills/cost. |
| ECS task execution role vs task role? | Agent downloads image/logs/injected secret; app role calls AWS services like S3/SQS. |
| Security groups vs NACLs? | Stateful allow rules at resource ENI vs stateless ordered subnet allow/deny rules. |
| NAT vs IGW vs VPC endpoint? | NAT provides outbound internet for private workloads, IGW supports public routing, endpoint gives private access to supported services. Cost/security trade-offs. |
| ALB vs API Gateway? | ALB balances HTTP targets and health; API Gateway provides API authorization, throttling, route integration and managed API features. |
| Why private subnets? | Reduce direct internet ingress. Routes/SG/DNS and outbound access still matter; private alone doesn't ensure security. |
| What happens if an ECS task crashes? | Service scheduler replaces it; ALB routes healthy targets. State external. Verify desired/running, stopped reason and target health. |
| How to achieve zero-downtime deployments? | Rolling/blue-green, health checks, readiness/grace, enough capacity, connection draining, backwards-compatible data changes and rollback. Cannot promise absolute zero without tests. |
| What database should MERN use? | Atlas preserves Mongo compatibility. DocumentDB isn't identical; DynamoDB requires access-pattern redesign; relational needs may suggest RDS. |
| Mongo connections spike when scaling? | Pool per task multiplied by task count; cap pools and autoscaling, optimize queries/indexes, monitor connection limits. |
| Cognito authentication vs IAM? | Customer identity and tokens vs AWS resource permissions. App validates claims and enforces object ownership. |
| ID token vs access token? | Identity profile vs authorization to API. Check signature, issuer, expiry, token use, client/audience and permissions. |
| How do you upload large files? | Backend authorizes, presigned short-lived S3 upload; no browser AWS keys, private bucket, size/type policy, validate content and track completion. |
| Why SQS, and can it duplicate messages? | Decouple and buffer jobs; standard queue at-least-once/out-of-order. Idempotent consumer, visibility, delete only after durable success, DLQ. |
| SQS vs SNS vs EventBridge? | Queue buffers for competing workers; SNS pushes fan-out; EventBridge routes events by rules and integrates producers. |
| How secure CI/CD? | GitHub OIDC scoped trust, narrow IAM, environment approval, reviewed workflow, immutable artifacts, tests and rollback. |
| CloudWatch vs CloudTrail? | Operational logs/metrics/alarms vs AWS API audit. Add tracing for request correlation. |
| How design disaster recovery? | Business RTO/RPO first; backup restore tests, multi-AZ availability, evaluate region DR and cost tradeoffs. |
| How prevent unexpected AWS bills? | Budget alerts not caps; cost tags, cost estimates, monitor actual/forecast and resources, auto-cleanup lab, optimize compute/NAT/data transfer. |
| What is IaC? | Desired-state repeatable, versioned infrastructure; change review, drift detection, state/stack ownership, rollback and replacements. |
| How would you integrate AI? | Keep model calls server side (Bedrock or approved provider); role-based access, streaming if appropriate, timeouts, cost/rate limits, privacy/redacted observability, evaluate retrieval vs fine-tuning. |

## Architecture exercises (write ADRs)

1. Startup: 5,000 users and light traffic. Compare static + Lambda/API Gateway vs Fargate; justify based on requests, runtime, cost, Mongo connections and team skill.
2. Enterprise/MFE: separate deployment paths per remote; immutable content, manifest versioning, host/remote compatibility and cache policy. Discuss separate S3 prefixes/distributions vs one distribution, CORS and rollback.
3. E-commerce: queued order notifications, idempotency keys/outbox, retries, DLQ, eventual consistency, SLOs and privacy. Never assume exactly-once payments.
4. Global file app: presigned multipart for large objects, scan/quarantine, lifecycle, CloudFront authorized distribution and regional data constraints.
5. AI MERN: chat/UI + API calls to Bedrock, SSE streaming through a compatible ingress, async document ingestion via SQS, data isolation and evaluation of generated output.

## Interview story template

- Situation: what was slow, manual, unreliable or insecure?
- Task: business objective and constraints (budget, uptime, traffic, team).
- Action: architecture, IAM/network controls, release strategy and incident handling.
- Result: only measured results; lab evidence is acceptable if accurately labeled. Add screenshots of your own lab metrics, commit SHA and rollback verification.

Self-check: draw user → CloudFront → S3 and user → ALB → ECS → Atlas from memory. Explain how each service fails and how you'd verify and recover.
