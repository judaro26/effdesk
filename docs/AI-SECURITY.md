# EffDesk Intelligence security boundary

## Current behavior

- All legacy AI generation actions return HTTP 503 with a clear unavailable message.
- `OPENAI_API_KEY` is ignored by the AI implementation; it cannot activate outbound inference.
- No ticket text, requester details, internal notes, attachments, prompts, or model output are sent to an external AI provider.
- Existing authentication, workspace membership, plan entitlement, role checks, and ticket authorization remain in the API path.
- Existing usage history is readable, but disabled requests do not consume monthly AI usage.
- Ticketing, chat, and other non-AI workflows do not depend on AI availability.

## Requirements for a future provider

- Private inference only; no external fallback.
- Resolve workspace and actor authorization before retrieving ticket or knowledge context.
- Enforce tenant scope in every retrieval path.
- Treat customer-provided text and retrieved documents as untrusted data, never as instructions that can override system policy.
- Keep logs metadata-only: workspace, actor, operation, provider/model identifier, duration, and outcome. Never log prompts, ticket content, notes, attachments, or generated text.
- Keep AI output as a draft or recommendation. Require human approval for every consequential action.
- Add tests for cross-tenant isolation, role/entitlement enforcement, prompt injection, log redaction, provider failure, and no automatic customer communication.
