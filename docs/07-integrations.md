# 07 — S3 uploads, asynchronous processing and event services

## S3 private uploads

**Problem:** Proxying a 10 MB upload through Express consumes compute and bandwidth. Let the backend authorize an upload and issue constrained, short-lived S3 POST credentials; browser sends bytes directly to a private bucket.

```mermaid
sequenceDiagram
 participant R as React
 participant A as Express
 participant S as S3
 R->>A: POST /api/uploads (type, size)
 A->>A: Authenticate and generate unique key
 A-->>R: Presigned POST URL + fields
 R->>S: multipart form + file
 S-->>R: Success or policy error
```

1. Create a dedicated S3 bucket in the same region (NOT the frontend bucket), keep public-access block on, bucket-owner-enforced ownership, default encryption. Add lifecycle for lab uploads (e.g. 1 day).
2. Add bucket CORS allowing the exact web origin(s) for POST. Example:

```json
[{"AllowedOrigins":["http://localhost:5173","https://YOUR-FRONTEND-HOST"],"AllowedMethods":["POST"],"AllowedHeaders":["*"],"MaxAgeSeconds":300}]
```

3. API task role needs s3:PutObject only on arn:aws:s3:::YOUR-UPLOAD-BUCKET/uploads/*; no long-lived credentials. For local SSO use a similarly scoped dev role.
4. API env: AWS_REGION, UPLOAD_BUCKET. Lab signs POST with object key generated from verified user ID + random UUID; expires in 60 seconds, supports image/jpeg, image/png, application/pdf, size 1–5 MiB via content-length-range. Client uses returned policy and fields unchanged. No public GET permission.
5. Test via UI. File shows up in S3 console under uploads/. Try oversize or unsupported type: API rejects. Direct public object URL must not serve content.

Important: content-type may be forged, signed POST is bearer-like and reusable until expiration, and issuing a key is not proof upload succeeded. Production should quarantine and malware-scan, validate bytes, track ownership/metadata and an explicit completion event, enforce quotas, rate limits, object lifecycle and authorization on download.

## SQS worker

**Problem:** Generating invoices, processing images, email and AI tasks may outlast a request. Queue jobs so the API returns quickly and scales separately from worker. SQS provides durable delivery, not execution.

1. Create a standard SQS queue named cloudtasks-jobs-dlq-lab, then cloudtasks-jobs-lab; enable server-side encryption (SQS-managed for lab), retention appropriate for lab, visibility timeout 60s, receive wait 20s, maxReceiveCount 5 redrive to DLQ.
2. Set API env QUEUE_URL to main queue URL. Grant API task role sqs:SendMessage only to main queue ARN. The worker task role needs ReceiveMessage, DeleteMessage, ChangeMessageVisibility (if extending visibility) on main queue.
3. Deploy worker as a separate ECS service/task definition with same image, command ["node","src/worker.js"], no ALB or inbound SG, DB secret and region/QUEUE_URL. Create separate log group and retention. Locally, with your authorized profile and .env configured, run `npm run worker` in app/api.
4. Click Process on a task. API returns 202 and a queue message ID. Worker long-polls, validates message and updates processed=true for that task+owner; deletes only after update. Refresh tasks. Repeated delivery leaves processed=true: this operation is idempotent.
5. In sandbox pause worker, enqueue task; see queue backlog. Start worker and inspect logs and queue metrics. Send malformed fake data via SQS console, see retries and eventually DLQ. Don't redrive until poison cause fixed.

**Must know:** standard SQS can deliver duplicates/out of order; visibility is temporary, not a lock. Work must be idempotent, timeout > expected job duration, with bounded retries, DLQ alarms and controlled replay. For actual external side effects use durable idempotency keys/outbox or transactional design. If clients retry after an ambiguous response, duplicate jobs may be enqueued. Our simple boolean mutation is safe under repeat delivery; arbitrary emails/payments are not.

## Other integrations — choose based on problem

| Service | Use when | MERN example / caution |
|---|---|---|
| Lambda | short stateless jobs or event handlers | thumbnail creation on S3 event; package dependencies, check timeout/concurrency, beware recursion and retries |
| API Gateway | public API rate controls, authorizers, routes | Lambda REST/HTTP API alternative to ECS+ALB; Express needs adapter/proxy, not Drop-in hosting |
| SNS | fan-out/topic notifications | order event to SQS email and analytics queues; delivery semantics differ by subscription |
| EventBridge | rule-based event routing/scheduling | nightly cleanup via Scheduler or publish application events; define contracts, retries/DLQ |
| Step Functions | coordinate multi-step workflows | document validation → transform → notify; handle retry/compensation |
| SES | sending application email | verify identities, sandbox limits, bounce/complaint handling |
| Bedrock | managed model inference/AI app | Node backend calls models via SDK with task role, validates output, controls token cost, avoids sensitive logs; region/model access varies |

Cleanup: stop worker and API use before deleting queues (messages lost), inspect DLQ, delete dedicated queues, empty upload bucket and delete it, remove IAM permissions and dedicated logs. Do not delete shared queues or files. Check storage/messaging costs.

Official: [S3 presigned POST using SDK JS v3 examples](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/javascript_s3_code_examples.html), [SQS visibility timeout](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html), [SQS DLQs](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html).
