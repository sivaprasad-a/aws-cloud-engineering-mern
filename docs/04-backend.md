# 04 — VPC, EC2, ECR, ECS Fargate and ALB

**Problem:** Your API needs a reachable, reliable runtime that survives process crashes, deploys without long downtime and scales as traffic changes. The network should expose only the intended ingress.

## Choose compute deliberately

| Compute | Good for | Responsibility / limitation |
|---|---|---|
| EC2 | learning Linux, bespoke runtime, steady workload | you patch OS, install runtime, manage process and instances |
| ECS on Fargate | existing Docker/Express API and workers | AWS manages underlying hosts; you configure network, image, tasks, scaling |
| Lambda + API Gateway | bursty, event-driven functions | execution limits, cold starts, stateless handlers, DB connections |
| App Runner / managed alternative | simpler web service delivery if available for your account | less network/deploy control; verify availability and costs |
| EKS | teams with genuine Kubernetes needs | cluster/platform complexity; not needed for most MERN apps |

EC2 does not automatically reload code or scale. ECS schedules tasks; Fargate supplies compute. ECR stores images, it does not run them. ALB distributes HTTP requests to healthy targets. API Gateway exposes and manages APIs; it is not the Express runtime.

## Network mental model

```mermaid
flowchart LR
 Internet --> IGW[Internet gateway]
 IGW --> ALB[Public ALB in AZ A and B]
 subgraph VPC
 ALB --> A[Task in private subnet A]
 ALB --> B[Task in private subnet B]
 A --> NAT[NAT or endpoints]
 B --> NAT
 end
 NAT --> Atlas[(Atlas public endpoint, TLS and allowlist)]
```

A public subnet has a route to an internet gateway. A private subnet has no direct internet gateway route; outbound internet may use NAT (charged) or private VPC endpoints for supported AWS services. Route tables decide reachability; security groups are stateful allow rules; network ACLs are stateless subnet rules. Two subnets in two AZs do not create redundancy unless you actually run multiple tasks and configure dependencies.

## Lab A: optional EC2 comparison (do not expose demo auth)

Launch a small supported Amazon Linux instance in your lab VPC only if you understand charges. Attach an IAM role for Systems Manager Session Manager, configure prerequisites including outbound connectivity, and avoid inbound SSH. Use approved access to install Node/container runtime, run the same API with production env, and bind a reverse proxy/TLS endpoint if exposing it. For a local-only test, use Session Manager port forwarding. Use systemd or a container restart policy; a terminal process alone is not a deployment. Validate /health, disconnect, then verify it still runs. Terminate the instance, release unused elastic IP and delete unattached disks/snapshots after lab. Prefer the more concrete container lab below.

## Lab B: container deployment

**Cost warning:** Fargate, ALB, NAT, IPv4, ECR, logs and Atlas may incur ongoing charges. Plan one short sandbox session. Do not use a real production cluster. Do chapter 05 and 06 prerequisites before starting the service.

### 1. Build and publish

```bash
aws sts get-caller-identity
export ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
export ECR_REPO=cloudtasks-api-lab
export ECR_REGISTRY="$ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com"
export IMAGE="$ECR_REGISTRY/$ECR_REPO"
export TAG="$(git rev-parse --short HEAD)"
aws ecr create-repository --repository-name "$ECR_REPO" --image-tag-mutability IMMUTABLE --image-scanning-configuration scanOnPush=true
aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "$ECR_REGISTRY"
docker build --platform linux/amd64 -t "$IMAGE:$TAG" app/api
docker push "$IMAGE:$TAG"
```

Review scanning and fix critical risks. Use a new immutable tag for each build; store digest/revision for rollback. The Dockerfile uses npm ci with the committed lockfile for repeatable dependency installation. Review and refresh locks intentionally.

### 2. VPC and ingress (console)

- VPC wizard: two public subnets for ALB in distinct AZs, two private subnets for tasks. For a learning exercise you may choose a NAT gateway for outbound connections (cost, single-AZ dependency); production review per-AZ NAT, VPC endpoints and private Atlas connectivity.
- Public ALB security group: inbound TCP 443 from intended clients (for public app: internet), 80 only if redirecting to HTTPS. Use an ACM certificate in the same region and a domain you control. Outbound to task SG on 4000.
- Task SG: inbound TCP 4000 only from ALB SG; no SSH. Outbound required HTTPS and MongoDB traffic per Atlas configuration. Use no public IP in private subnets.
- Create target group type **IP**, HTTP port 4000, health path /ready, success code 200. Create an internet-facing ALB in both public subnets, attach HTTPS listener forwarding to your target group. Verify SG and subnet settings.
- Route 53/your DNS: alias/API hostname to ALB, confirm certificate matches before exposing the UI.

### 3. ECS task definition and service

Create CloudWatch log group /ecs/cloudtasks-api-lab with short retention (e.g. 7 days). Use ECS console:

| Setting | Value |
|---|---|
| Launch type | Fargate, Linux x86_64 |
| Network | awsvpc |
| Lab size | 0.25 vCPU, 0.5 GiB (adjust if needed) |
| Execution role | ECS execution role (ECR/logs); explicitly grant read of only Mongo secret; KMS decrypt if customer key |
| Task role | App-only permissions from [examples](../examples/iam), optional S3/SQS |
| Container | name api; immutable image URI; port 4000; essential |
| Command | default npm start |
| Env | NODE_ENV=production, PORT=4000, DB_NAME=cloudtasks, CORS_ORIGIN=https://your-frontend-host, COGNITO_USER_POOL_ID, COGNITO_CLIENT_ID, AWS_REGION |
| Secret | MONGODB_URI from Secrets Manager secret ARN (plaintext URI stored in secret, not task definition) |
| Logs | awslogs, group /ecs/cloudtasks-api-lab, stream prefix api |

Create ECS cluster, service with 1 task for short lab (2+ across AZs in production), attach IP target group to api:4000, choose private subnets and task SG; disable public IP. Set health-check grace time to account for startup and enable deployment circuit breaker with rollback. Service auto-scaling can target CPU/memory or ALB requests per target; verify min/max and DB limits before load testing.

### 4. Verify

```bash
aws ecs describe-services --cluster cloudtasks-lab --services cloudtasks-api-lab \
  --query 'services[0].events[0:5]'
aws logs tail /ecs/cloudtasks-api-lab --since 10m
curl -i https://YOUR-API-HOST/health
curl -i https://YOUR-API-HOST/ready
curl -i https://YOUR-API-HOST/api/tasks
```

Expect 200 for health/readiness, 401 for unauthenticated tasks. After Cognito login, verify end-to-end from the React UI. If tasks can't start, inspect stopped task reason, execution role, secret permission, NAT/routes, image architecture, logs. If targets unhealthy: check port, SG, ALB health path, readiness, Atlas connection.

### 5. Rollout and rollback

Publish a new immutable image. Create a new task definition revision with its image, update ECS service to this revision, wait for stability and run smoke tests. For a broken release, revert to previous known-good task definition:

```bash
aws ecs update-service --cluster cloudtasks-lab --service cloudtasks-api-lab \
  --task-definition 'cloudtasks-api-lab:PREVIOUS_REVISION'
aws ecs wait services-stable --cluster cloudtasks-lab --services cloudtasks-api-lab
```

A database migration must be backward compatible for rollback to succeed. Do not put sessions in process memory; rolling deployments replace tasks.

### Cleanup order

Scale lab service to zero, delete service, then delete its ALB/listeners/target group and cluster. Delete the dedicated ECR repository (images only after confirming no deployment references them), CloudWatch log group, allocated NAT gateways and EIPs, unused endpoints, SGs/subnets/routes/VPC or dedicated stack. Remove lab DNS/ACM and Atlas access rules. Check Cost Explorer later for residual resources. Never delete shared VPC/network components.

Official: [ECS Fargate](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/getting-started-fargate.html), [ECS IAM roles](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs-iam-role-overview.html), [ECS deploy circuit breaker](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-circuit-breaker.html), [VPC](https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html).
