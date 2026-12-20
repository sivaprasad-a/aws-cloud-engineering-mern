# 05 — MongoDB Atlas, storage and Secrets Manager

**Problem:** A cloud app needs durable data and controlled network/credential access. Containers are ephemeral. MongoDB Atlas on AWS is still MongoDB, but it is a MongoDB-managed service, not a native AWS database service.

## Database decisions

| Need | Consider |
|---|---|
| Preserve MERN Mongo driver and document queries | MongoDB Atlas (or self-managed MongoDB with operational ownership) |
| Relational integrity and joins | RDS / Aurora PostgreSQL or MySQL |
| Managed key-value/document workloads with known access patterns | DynamoDB, redesign access patterns |
| Mongo-compatible API on AWS | DocumentDB: check exact driver, version and feature compatibility; not a drop-in MongoDB replacement |
| Repeated hot data, distributed cache | ElastiCache for Redis OSS/Valkey; not primary durable DB by default |
| Large binary files | S3, store only metadata/object key in MongoDB |

## Lab

1. Create an Atlas project for lab and choose AWS Region/tier based on approved budget and available features. Free/shared and dedicated tiers have different limitations; private endpoints/backups may require paid tiers.
2. Create a least-privilege database user for **cloudtasks** (readWrite only on that database). Atlas account login is different from database login.
3. For local testing add only your actual current public IP, preferably time-limited. For private ECS tasks connecting to public Atlas endpoints, allow only the fixed NAT EIP(s). Do not add 0.0.0.0/0. Production: assess Atlas private endpoint or peering support, DNS and routing, and restrict pathways.
4. Obtain the Atlas driver connection URI, substitute database username/password safely (URL-encode special characters). Run API locally with MONGODB_URI in ignored .env, then test CRUD. Use TLS and verify certificates (never disable TLS validation).
5. In AWS Secrets Manager console create an Other type of secret named cloudtasks-lab/mongodb-uri with plaintext value equal to the URI. Do not enter actual secrets in shell history, committed files or task JSON. Use AWS-managed encryption or approved customer KMS key.
6. Configure ECS task definition Secrets field: MONGODB_URI = secret ARN. Grant execution role GetSecretValue only on that ARN (plus KMS Decrypt when required). Task role only needs secrets access if application fetches the secret itself.
7. Deploy new task. Check /ready. Change secret only in sandbox and observe: injected values do not automatically update running tasks. Rotation needs new tasks or carefully implemented runtime reload and credential overlap.

## Scaling & failure awareness

- Use one connection pool per process; total max connections ≈ number of tasks × pool maximum (plus workers). Too many Fargate tasks can overwhelm Mongo.
- Compound index ownerId + createdAt supports list query; measure with explain before adding indexes. Avoid unbounded queries and huge payloads. Use keyset pagination in production.
- Separate schema migrations from app rollout or keep them backward compatible.
- Plan backup retention, point-in-time recovery (if available), recovery time objective (RTO) and recovery point objective (RPO). Test restoring to a separate cluster rather than overwriting production.
- Never cache per-tenant sensitive data under shared keys. If adding ElastiCache, use tenant-aware keys, TTL/jitter, cache-aside and explicit invalidation. Consider stampede and stale reads.

## Incident drill

Change the lab allowlist to exclude the API (do not do so in production). Readiness becomes 503 or startup fails depending on timing. Check Atlas network access, DNS resolution, outbound routes, URI encoding and connection-pool limits before changing code. Restore allowlist and confirm healthy targets.

Cleanup: remove Atlas users/IP rules, stop or delete the lab cluster after exporting any needed test data, schedule deletion of lab secret, remove dedicated endpoints/peering. Secrets Manager, backups and Atlas tiers may still incur charges. Confirm separately in AWS and Atlas billing.

Official: [Atlas IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/), [Atlas private endpoints](https://www.mongodb.com/docs/atlas/security-private-endpoint/), [ECS Secrets Manager injection](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/secrets-envvar-secrets-manager.html).
