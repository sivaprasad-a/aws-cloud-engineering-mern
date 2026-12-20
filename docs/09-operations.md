# 09 — Production ownership: observability, resilience, security and cost

**Problem:** A release is only useful if it stays healthy and you can diagnose or recover when it fails. Cloud engineering means you own runtime outcomes, not just deploy code.

## Signals and runbook

- CloudWatch Logs: structured application messages. API logs requestId/status/latency/path without auth values, bodies or secrets; worker logs message ID and outcomes.
- CloudWatch Metrics and alarms: ALB request/target 5xx, latency p95, healthy hosts; ECS CPU/memory, desired vs running tasks; SQS ApproximateAgeOfOldestMessage and DLQ visible count; Mongo connection errors. Configure thresholds from baseline and send SNS notifications to verified team channels.
- CloudTrail: audit who called AWS APIs; not application request traces. Configure appropriate trail/retention and data-event selectors as required.
- Distributed tracing: OpenTelemetry with approved backend for HTTP -> DB/queue correlation. Pass correlation ID in messages without logging sensitive info.
- Define SLI (measured availability or latency), SLO (target), and action/error budget. For a lab, aim for fast, successful health/API calls, not a claimed SLA.

```bash
aws logs tail /ecs/cloudtasks-api-lab --since 20m --follow
aws ecs describe-services --cluster cloudtasks-lab --services cloudtasks-api-lab
aws elbv2 describe-target-health --target-group-arn YOUR_TARGET_GROUP_ARN
```

CloudWatch Logs Insights example (JSON application logs):

```sql
fields @timestamp, requestId, method, path, status, durationMs
| filter status >= 500
| sort @timestamp desc
| limit 50
```

## Incident table

| Symptom | Diagnose in order | Mitigate / prevent |
|---|---|---|
| React blank page | network failed JS, console, deployed index/hash, CDN | restore known-good index/assets; smoke-test deep links |
| API 502/503 | ALB target health, running tasks, error logs, port/SG | rollback, repair reachability, ensure multi-AZ capacity |
| API 401 | token type, issuer, client_id, expiry, clock | sign in again or correct config; never bypass check |
| API 403 | app permission vs AWS authorization, CloudTrail | fix minimum policy; never blanket-admin |
| Mongo timeout | Atlas access list/private DNS, SG/routing, pool stats | restore route, cap pool/scaling, use backoff |
| SQS backlog | age, workers, retries, DLQ, visibility | scale consumers within DB limits, resolve poison message |
| High bill | Cost Explorer by service/region/tag, NAT/ALB/IPv4/ECS/transfer, logs | delete idle lab resources; tighten retention and scale |
| Suspected credential leak | identify key/session, CloudTrail, affected resources | revoke/rotate, notify security, investigate, restore least privilege |

## Resilience & performance checklist

- [ ] ECS tasks spread across at least two AZs for production; ALB health configured, no direct exposed task port.
- [ ] Stateless API, DB external, timeouts + retries only for safe/idempotent operations, exponential backoff with jitter; queue DLQ.
- [ ] Define RPO/RTO, backups and verified restore exercise; distinguish AZ outage from regional disaster.
- [ ] Load-test in authorized nonproduction scope; measure browser LCP/API p95/CPU, DB query plan and connection caps. Don't scale an inefficient DB query blindly.
- [ ] Asset cache headers and origin auth verified, API responses with user-specific data no shared caching.
- [ ] Least privilege, MFA, no long-lived keys, no plaintext secrets in Vite, no demo auth reachable publicly.
- [ ] TLS, scoped CORS, verified JWT, ownership checks, security headers, abuse/rate limiting, dependency/image scanning, malware checks on uploaded file.
- [ ] Logs redact sensitive values; finite retention, audit monitoring, alert routing and incident owner.
- [ ] Deployment uses immutable artifacts, rollback verified, DB migration backwards-compatible, protected environment.

## Cost checklist

Do not assume free tier. Verify current pricing and account eligibility in your region. Build a monthly estimate as:
- CDN bytes + requests, S3 GB-month + requests + data access/transfer.
- Fargate task vCPU-hours + GB-hours × running task count; ALB hours and usage, NAT hours and bytes, public IPv4 charges.
- ECR storage, logs ingestion/retention/queries, Secrets Manager secret count and API calls, SQS API requests.
- Atlas tier/backup/transfer separately; domain/Route 53, endpoints, KMS, monitoring.
- Consider reserved/commitment plans only after stable usage is understood; not necessary for a learning lab.

Use tagged billing views and a monthly budget notification, not a hard cap. Before closing the lab, verify across all regions: ECS desired/running tasks, EC2/volumes/snapshots, ELB, NAT/EIPs, endpoints, buckets/versions, CloudFront, log groups, queues, ECR, secrets, Cognito, DNS and Atlas. Keep required audit data and budget controls. Never delete resources you don't own.

## Incident practice

1. Deploy a deliberately wrong readiness path in isolated lab, identify reason and roll back.
2. Reproduce deep-link problem with a temporary controlled config; restore function and verify missing .js still errors.
3. Stop worker, enqueue test jobs, restore worker and measure backlog/age recovery.
4. Make an unauthorized task PATCH and verify no mutation. Never perform security tests on systems you are not authorized to test.
5. Write a postmortem: impact, timeline (your lab), root cause, detection gap, immediate fix, long-term action, owner.

Official: [AWS Well-Architected Framework](https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html), [CloudWatch](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/WhatIsCloudWatch.html), [AWS pricing calculator](https://calculator.aws/).
