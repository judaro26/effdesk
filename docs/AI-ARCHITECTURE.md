# EffDesk Intelligence architecture

## Current release boundary

EffDesk has legacy ticket-level AI actions (suggested replies, summaries, and draft rewriting). Those actions are currently **disabled** while the privacy-first inference foundation is prepared. The production code does not select or call OpenAI, and the presence of `OPENAI_API_KEY` does not enable inference.

The provider boundary in `src/ai/provider.js` now includes a private HTTPS runtime adapter with a fixed `POST /v1/generate` contract. The adapter is deliberately not selected by production: `getProductionProvider()` continues to return the disabled provider. Runtime activation requires a separate deployment and security review. There is no automatic external-provider fallback.

The private gateway contract accepts a bounded array of `system`, `user`, and `assistant` messages and returns JSON containing a `text` string. It uses bearer authentication, rejects non-HTTPS URLs and redirects, applies a request timeout, bounds response size, and fails closed on network or protocol errors. The gateway is an EffDesk-controlled runtime, not an external AI API.

## Target experience

EffDesk Intelligence will have both a global investigation workspace and a ticket-level assistant. The first functional capability will be the AI Investigator: evidence-linked ticket investigation, similar cases restricted to the same organization, root-cause hypotheses, and recommended next steps.

## Autonomy

AI output is advisory. A human must approve every consequential action. AI must not send customer messages, close tickets, change permissions, or invoke external actions without explicit human approval.

## Planned layers

1. Provider gateway and private inference runtime.
2. Tenant-scoped context retrieval and evidence references.
3. AI Investigator and ticket-level assistant.
4. Approved knowledge sources and reusable AI Skills.
5. Permissioned connected actions with human approval and audit history.

## Runtime deployment

The current EffDesk application uses Netlify and Neon. Hosting model inference privately does not mean those existing infrastructure operators disappear. A future deployment decision must distinguish private model inference from a fully self-operated infrastructure stack.

## Investigation context (initial implementation)

`src/ai/context.js` provides a read-only, tenant-scoped context loader for the first Investigator iteration. It loads the authorized ticket conversation through the existing ticket access path, then retrieves up to five historical tickets sharing at least one tag. Historical retrieval runs in `withOrg()`, includes an explicit `org_id` predicate, excludes the current ticket, and selects only ticket summary fields.

The context projection includes at most twenty recent messages (up to 4,000 characters each), ticket summaries, timestamps, tags, and stable ticket/message evidence references. It deliberately excludes requester identity, visitor IP/location/browser provenance, attachments, lifecycle metadata, and raw database IDs. Similar-case retrieval is intentionally conservative: tickets without shared tags do not trigger a broad historical search.

This is context preparation only. It does not call a model, activate the private runtime, expose a new API route, or perform ticket actions. Production inference remains disabled and all consequential actions remain subject to human approval.


## Investigator analysis validation (initial implementation)

`src/ai/investigator.js` validates and projects a structured analysis draft against the evidence identifiers already present in a tenant-scoped investigation context. The summary, each finding, each root-cause hypothesis, and each recommendation must cite one or more known evidence references. Unknown, missing, duplicate, or excessive references reject the complete draft. Text and collection sizes are bounded, and confidence/priority values use fixed enums.

The returned object is explicitly advisory, marks human review as required, and contains no actions taken. This is a deterministic validation boundary, not a model or inference engine: it does not generate conclusions, invoke the private runtime, expose an API route, persist content, or change production inference activation. Synthetic tests exercise valid output, unsupported citations, missing evidence, invalid enums, and bounds.


## Mock investigation orchestration

`src/ai/mock-investigation.js` joins the successful result shape from `loadInvestigationContext()` to the deterministic evidence validator. Its caller must supply a mock analysis draft; the module does not generate conclusions or invoke any provider. It returns a clearly labelled `mode: "mock"` result only after every claim passes evidence-reference validation. Failed context loads and malformed/unsupported drafts fail closed.

This is an isolated orchestration seam for synthetic tests and future integration work. It has no database, network, provider, persistence, route, or ticket-action dependency. It does not enable inference or change the disabled production provider. Human review remains mandatory, and no actions are taken.


## Investigator prompt preparation

`src/ai/investigator-prompt.js` builds a bounded pair of provider-compatible messages from an already-authorized investigation context. The system instruction is fixed and ticket content is serialized separately as untrusted JSON data; embedded instructions in customer-controlled fields must not override system rules. Context size is bounded before message construction.

The response parser accepts strict JSON only: it does not strip Markdown, repair malformed output, or extract partial objects. Parsed drafts are passed to the existing evidence validator, which rejects unsupported references and enforces the Investigator output schema. The result remains advisory and requires human review.

This module is a pure preparation/parsing boundary. It does not call the private runtime, access the database, expose an API route or UI, persist content, or activate production inference. Tests use synthetic context and responses only.


## Mock Investigator workflow integration

`src/ai/investigator-workflow.js` connects bounded prompt preparation to the existing mock investigation validator. It accepts only a successful context result from the tenant-scoped context boundary, checks prompt bounds, and validates a supplied synthetic draft. The returned result is labelled `mode: "mock"`, remains advisory, requires human review, and contains no actions taken. It deliberately does not return the prompt or raw context, which may contain customer content.

This is an internal integration seam, not a route or user-facing feature. It does not invoke the private runtime, send prompts to any provider, access the database itself, persist content, or enable production inference. Tests use synthetic fixtures only. A future authenticated endpoint and UI require a separate security review; production inference remains disabled.


## Tenant-authorized Investigator API preparation

The authenticated ticket API exposes the `ai-investigate-prepare` action behind the existing session, organization-membership, workspace-status, and `ai_assist` entitlement checks. It loads the requested ticket through the existing authorization-aware ticket path and tenant-scoped historical context loader, then builds the bounded Investigator prompt in memory.

The endpoint returns preparation metadata only: mode, prompt-prepared status, message count, and evidence counts. It never returns ticket content, prompt text, evidence text, or raw database identifiers. It does not invoke the private runtime or any external provider, persist investigation content, or perform ticket actions. The response explicitly marks analysis unavailable, advisory status, human review required, and an empty actions-taken list. Production inference remains disabled.
