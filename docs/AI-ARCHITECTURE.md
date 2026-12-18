# EffDesk Intelligence architecture

## Current release boundary

EffDesk has legacy ticket-level AI actions (suggested replies, summaries, and draft rewriting). Those actions are currently **disabled** while the privacy-first inference foundation is prepared. The production code does not select or call OpenAI, and the presence of `OPENAI_API_KEY` does not enable inference.

The provider boundary in `src/ai/provider.js` defines the minimal `generate` contract. Production resolves to a disabled provider until a separately reviewed private runtime adapter is implemented. There is no automatic external-provider fallback.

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
