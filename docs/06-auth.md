# 06 — Cognito, JWT, API authorization and security

**Problem:** Building secure passwords, resets, MFA, login and token issuance from scratch is complex. Cognito user pools are an identity provider for customers. IAM governs AWS resource access. Identity pools (optional) exchange identity for scoped AWS credentials; this capstone does not use them.

## Configure the lab

1. In Cognito create a user pool for CloudTasks, enable email sign-in/verification as desired, use strong password policy, consider MFA. Disable uncontrolled public sign-up if not required.
2. Create a public SPA app client **without client secret**. Enable authorization code grant (not implicit); use PKCE. Configure Cognito managed login domain; use scopes openid, email, profile. Use exact allowed callback URLs http://localhost:5173/ for local test and https://YOUR-CLOUDFRONT-HOST/ for cloud. Set sign-out URL similarly where needed. Use HTTPS except localhost.
3. Create a lab user and complete its required verification/reset steps.
4. Configure app/web/.env (public values only):

```dotenv
VITE_API_URL=http://localhost:4000
VITE_COGNITO_AUTHORITY=https://cognito-idp.us-west-2.amazonaws.com/us-west-2_EXAMPLE
VITE_COGNITO_CLIENT_ID=replace_public_client_id
```

The actual issuer includes your User Pool ID. React uses react-oidc-context, Authorization Code + PKCE, and sends the **access token** in Authorization: Bearer. Browser-visible client ID is not a secret. For real production, assess browser token/XSS risks, CSP, BFF with Secure HttpOnly cookies/CSRF, refresh and revocation handling. This sample uses in-memory OIDC user storage and interactive login, not persistent token storage.

5. Configure the API .env:

```dotenv
NODE_ENV=production
PORT=4000
MONGODB_URI=replace_with_lab_uri
DB_NAME=cloudtasks
CORS_ORIGIN=http://localhost:5173
COGNITO_USER_POOL_ID=us-west-2_EXAMPLE
COGNITO_CLIENT_ID=replace_public_client_id
```

In production the middleware uses aws-jwt-verify to validate signature/JWKS, issuer, expiration, token_use=access and client_id. It obtains identity from verified sub, never a caller-provided ownerId. Every task query is ownership-scoped. This demo expects tokens for one specific app client; add OAuth resource-server scopes/groups to restrict operations as product requirements grow.

6. Restart API and Vite; sign in, create task. Clear the local session and use a separate private browser window to sign in as another lab user (Cognito SSO may persist independently). Confirm first user's tasks cannot be read/modified (list empty; patch another user’s ID returns 404). No token or expired/wrong token returns 401.

## What to remember

- ID token describes who signed in; access token is for authorizing an API. Decoding a JWT is not verification. A signed JWT can still be invalid for your app/client.
- 401 = missing/invalid authentication. 403 = authenticated but forbidden. 404 for resources another user owns avoids revealing existence.
- CORS is browser enforcement, not authentication. Restrict allowed origins rather than wildcard when using credentials; Postman/curl is not bound by CORS.
- Real production: add rate limiting (shared limit store or WAF/API Gateway), WAF rules where appropriate, HTTPS, CSRF protection for cookie auth, CSP, secure log redaction, token revocation strategy, abuse monitoring, resource-level RBAC/ABAC. Don't log access tokens or credentials.
- JWT claims may not immediately reflect user changes. Short-lived access tokens and application authorization checks are important.

Cleanup: delete dedicated Cognito app client/domain/pool after confirming no users need them. Remove registrations and OAuth URLs. Do not delete shared identities.

Official: [Cognito access tokens](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-the-access-token.html), [PKCE](https://docs.aws.amazon.com/cognito/latest/developerguide/using-pkce-in-authorization-code.html), [JWT verification](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html).
