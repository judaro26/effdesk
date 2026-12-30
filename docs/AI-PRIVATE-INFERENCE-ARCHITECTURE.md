# EffDesk Intelligence — private inference runtime architecture

**Status:** Proposed architecture; not deployment approval  
**Scope:** Synthetic-only runtime prototype and future private Investigator inference  
**Current production state:** Inference remains disabled. Customer-data processing remains disabled.

## 1. Decision summary

EffDesk should run model inference in a separately operated runtime service, outside the Netlify application process and without direct database access. The EffDesk application remains the policy-enforcement point: it authenticates the user, resolves the organization, checks the existing AI entitlement and ticket authorization, builds the tenant-scoped evidence context, and sends only a bounded prompt to the runtime gateway.

The runtime is an inference appliance, not an application backend. It receives a single request, executes one approved model revision, returns bounded text, and does not query EffDesk, call integrations, message customers, mutate tickets, or decide tenant permissions.

For the first prototype, prefer one replaceable host and one model process over Kubernetes, a GPU purchase, or a multi-node cluster. The architecture must not assume a specific cloud, GPU vendor, model family, or hosting provider. The initial synthetic prototype can run on a developer-controlled machine when available. A later hosted pilot requires a separately reviewed host and network design.

This is a target architecture, not a claim that a private network path from Netlify to a future runtime already exists. The deployed application currently uses an HTTPS gateway contract; any hosting choice must prove the required ingress, egress, TLS, and network controls rather than describe a public endpoint as private.

## 2. Logical topology

```text
Agent browser
    |
    | authenticated EffDesk session
    v
EffDesk application (Netlify)
    | 1. session + org membership + ai_assist entitlement
    | 2. ticket authorization + tenant-scoped context loader
    | 3. bounded prompt; no raw DB identifiers
    |
    | HTTPS /v1/generate
    | service authentication; strict timeout and payload limits
    v
Private inference gateway
    | 4. authenticate caller and enforce request limits
    | 5. validate model allowlist and request schema
    | 6. attach request/correlation ID; redact secrets
    v
Model worker (isolated process/container)
    | 7. approved immutable model artifact
    | 8. bounded concurrency, queue, memory and tokens
    v
Bounded response
    |
    v
EffDesk application
    | 9. strict JSON parse + evidence ID validation
    | 10. advisory result only
    v
Human reviewer in EffDesk Intelligence
```

The model worker must not have credentials or network routes to Neon, Netlify Blobs, customer integrations, email, ticket APIs, or the public internet. The gateway must not forward arbitrary URLs, tools, or function calls. The model's output is untrusted text and must pass the existing strict response parser and evidence validator before display.

## 3. Trust boundaries and responsibilities

### EffDesk application

- Remains responsible for identity, organization membership, entitlement, ticket-level authorization, and tenant-scoped evidence retrieval.
- Sends only the minimum evidence required by the approved Investigator prompt.
- Applies per-organization usage limits and global request limits before dispatch.
- Uses a provider implementation selected only through a separately reviewed activation change. Environment variables alone must not silently enable production inference.
- Validates every model response against the exact evidence context. Unknown, duplicate, missing, or excessive evidence references fail closed.
- Persists no prompt or response by default. If product requirements later need investigation history, define a separate tenant-scoped retention and deletion design first.

### Inference gateway

- Exposes only the versioned `POST /v1/generate` contract; no admin console, shell, model-download endpoint, or generic proxy.
- Authenticates the EffDesk caller using a dedicated service credential. Prefer short-lived credentials or mTLS if the selected hosting path supports them; otherwise use a high-entropy, rotatable bearer credential over verified TLS with strict secret handling.
- Enforces request size, token, timeout, concurrency, queue-depth, and rate limits independently of caller-supplied values.
- Rejects redirects, unknown fields, unsupported roles, oversized payloads, invalid model IDs, and requests outside the allowlist.
- Returns generic errors to the application; internal logs must not include authorization headers, prompts, completions, or secrets.
- Does not accept a tenant ID as authority. Tenant authorization is performed by EffDesk before the request. A non-sensitive correlation ID may be passed for audit linking.

### Model worker

- Runs as a non-root identity with read-only model artifacts and a minimal filesystem.
- Has no database credentials, application secrets, cloud control-plane credentials, or general outbound network access.
- Loads only a model revision that has passed license review, synthetic protocol tests, human quality review, and the separate deployment-readiness gate.
- Applies a hard context window, output-token ceiling, memory limit, and request deadline.
- Does not use model tools, shell execution, retrieval plugins, web browsing, or arbitrary function calling in the first release.
- Is replaceable independently of the gateway and application.

## 4. Network and hosting decision

The application currently calls a configured HTTPS gateway. This means a future hosted gateway must be reachable from the Netlify function environment. Do not assume that a private RFC1918 address, private DNS name, or VPC-only service is reachable from Netlify.

Before selecting a host, compare these deployment shapes:

1. **Developer-local synthetic prototype:** loopback-only Ollama or compatible runtime on a personal/developer machine. Synthetic fixtures only. No EffDesk API, customer data, or production credentials.
2. **Single-host private pilot:** one dedicated host running the gateway and worker behind a restrictive ingress boundary. Only the EffDesk application egress identity should be able to call it. Use provider-supported static egress, a secure tunnel, or a supported private connectivity mechanism only after verifying compatibility and operational ownership.
3. **Multi-host production service:** separate gateway and worker nodes, private service network, health checks, rolling model deployment, capacity isolation, and tested failover. This is not justified until measured usage and service-level targets require it.

Do not expose the model worker directly to the internet. If the only viable route is a public HTTPS gateway, treat it as a hardened public API: strict caller authentication, ingress allowlisting where reliable, rate limiting, no redirects, verified TLS, DDoS controls, and no other public worker ports. Public reachability is not equivalent to private networking.

No hosting provider or paid plan is selected by this document. Existing Netlify and Neon services remain third-party infrastructure operators; self-hosting inference alone does not make the entire EffDesk stack self-hosted.

## 5. Identity, tenant isolation, and data minimization

- The application must complete all user, organization, entitlement, and ticket checks before building the prompt.
- The gateway authenticates the application service, not an end-user browser. Browser clients never receive the runtime credential.
- The runtime treats all prompt content as untrusted data. Ticket text cannot override system policy, reveal other tenants, or request tool use.
- The runtime receives only bounded evidence fields already projected by `src/ai/context.js`; do not add requester identity, IP/location/browser provenance, attachments, raw database IDs, or unrelated account data by default.
- Tenant identity must not be used as a substitute for authorization. If a tenant-scoped request ID is needed for rate accounting, derive it from the authenticated application context and avoid returning it in model-visible prompt content.
- Add explicit tests that one tenant's context cannot be placed in another tenant's request, including concurrent requests and cache reuse. The inference service should be stateless across requests; do not share prompt caches across tenants unless isolation and eviction are independently proven.
- Never log prompt/completion content in gateway, worker, reverse-proxy, crash, tracing, or hosting-provider logs.

## 6. Secrets, transport, and egress

- Store the service credential only in the EffDesk server environment and the runtime's secret store. Never expose it to browser code, build logs, diagnostics, or PR artifacts.
- Use verified TLS for every hosted hop. Disable redirects. Rotate credentials with a documented overlap and revocation procedure.
- Restrict inbound traffic to the application ingress path and required operator health checks. Health endpoints must disclose only minimal service status and must not reveal model paths, versions, environment variables, or configuration.
- Default worker egress to deny. Permit only explicitly required internal gateway communication and approved time synchronization/telemetry destinations, if any. Model downloads and updates happen in a separate controlled maintenance process, not at runtime.
- Pin model artifacts by immutable digest and verify checksums before loading. Preserve publisher, license text/source, revision, quantization, and artifact digest in the model registry/evaluation record.

## 7. Availability, abuse resistance, and resource controls

The gateway and application must both enforce limits; neither should trust the other as the sole guard.

- Per-request: maximum prompt bytes/chars, context tokens, output tokens, wall-clock timeout, and response bytes.
- Per-tenant: bounded concurrent investigations and a usage budget aligned with the EffDesk plan.
- Global: bounded queue depth, worker concurrency, memory, CPU/GPU utilization, and request rate.
- Overload behavior: reject quickly with a retryable generic response; never create an unbounded queue or hold database connections while waiting for inference.
- Circuit breaker: open after a defined failure threshold; require operator review before returning to half-open; allow one controlled probe.
- Health: distinguish gateway process health, model-loaded readiness, worker saturation, and inference success. A process responding to HTTP is not proof the model is ready.
- Deployment: drain in-flight requests, load and warm the exact artifact, run synthetic smoke tests, then route a small controlled synthetic cohort. Roll back to the previous immutable artifact on failed checks.

Initial numeric thresholds should be configuration defaults informed by measured hardware, not universal promises. The pure policy checks in `src/ai/runtime-readiness.js` are a starting checklist, not enforcement.

## 8. Audit and observability

Record metadata sufficient to reconstruct operational events without retaining customer content:

- UTC timestamp, request/correlation ID, runtime and gateway build, model ID and immutable digest.
- Tenant-scoped internal accounting key only where required for quota enforcement; do not put it into model prompts or public logs.
- Request outcome class, latency, prompt/output token counts, queue wait, worker saturation, timeout/retry/circuit state.
- Authentication and policy failures, deployment/rollback events, model-load failures, and operator approvals.
- Actor/approver identity for configuration changes and production activation.

Never record credentials, full prompts, completions, raw ticket/message IDs, requester information, or attachment content in general operational logs. Define access controls and retention for metadata before a hosted pilot. Audit logs must be tamper-resistant enough for the chosen deployment and should be exported to the existing operational monitoring path without waking staging databases unnecessarily.

## 9. Model and artifact lifecycle

1. Register an exact model revision and source.
2. Verify the publisher's actual license and permitted commercial use.
3. Download through a controlled maintenance workflow; verify artifact digest.
4. Run the existing synthetic protocol suite and comparative evaluation on the target hardware.
5. Complete independent human quality review and reviewer calibration.
6. Record reproducibility manifest and immutable evaluation artifact.
7. Complete runtime security, tenant-isolation, secret-handling, and capacity tests against the exact artifact.
8. Obtain separate deployment approval.
9. Deploy with customer-data processing still disabled; run synthetic smoke and rollback checks.
10. Only after a separate product, privacy, security, and operational approval may a later change enable limited customer-data inference.

Model tags such as `latest` are not immutable revisions. No model is pre-approved by this architecture.

## 10. Rollout milestones and explicit non-goals

### Milestone A — design and contract (this PR)

Document trust boundaries, deployment options, controls, and staged rollout. No runtime code or configuration changes.

### Milestone B — local synthetic runtime packaging

When a personal/developer machine is available, package a loopback-only synthetic runtime and verify the existing request/response contract. Do not install or run this on a managed work device. No hosted endpoint, EffDesk API, customer data, or production secrets.

### Milestone C — isolated hosted synthetic pilot

Only after selecting a host and proving the Netlify-to-gateway network design, deploy a gateway and model worker with synthetic-only requests. Test authentication, egress, TLS, tenant isolation, redaction, limits, overload, recovery, and rollback. Do not activate the production provider.

### Milestone D — separate production activation review

Requires measured evidence for the exact model and runtime revision, privacy/data-retention review, threat-model review, cost and capacity review, operational ownership, incident/rollback runbook, and explicit approval. A green CI run or readiness packet is not sufficient.

### Non-goals

This architecture does not buy hardware, select a paid host, deploy a model, change Netlify/Neon configuration, add an inference API route, enable a provider, process customer data, store prompts/completions, grant autonomous actions, or change the `mdv` tenant. It does not claim the runtime is already private or independently secured.

## 11. Acceptance checklist for a future hosted synthetic pilot

- [ ] Gateway is reachable only through the approved application ingress path; worker has no public listener.
- [ ] TLS verification and caller authentication are demonstrated with positive and negative tests.
- [ ] Redirects, arbitrary URLs, unknown model IDs, oversized requests, and malformed payloads are rejected.
- [ ] Worker egress-deny behavior is demonstrated, including attempted DNS and outbound connections.
- [ ] Runtime has no DB, object-storage, integration, email, or application credentials.
- [ ] Concurrent synthetic requests cannot cross-contaminate tenant contexts or cached state.
- [ ] Logs, traces, crash reports, and metrics contain no prompt/completion or secret content.
- [ ] Queue, concurrency, memory, timeout, rate, and per-tenant quotas are enforced under load.
- [ ] Saturation and worker failure return bounded errors and open the circuit safely.
- [ ] Restart, model-load failure, artifact checksum mismatch, deployment rollback, and credential rotation are tested.
- [ ] Exact model digest, license, runtime build, hardware, evaluation manifest, and approval record are retained.
- [ ] Customer-data processing and production activation remain disabled throughout the pilot.
