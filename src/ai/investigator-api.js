// Authenticated API preparation boundary for EffDesk Intelligence.
// Loads only the caller's authorized, tenant-scoped ticket context and returns
// non-content metadata. No inference, persistence, or ticket action occurs.
import { loadInvestigationContext } from './context.js';
import { buildInvestigationMessages } from './investigator-prompt.js';

export function projectInvestigationPreparation(contextResult) {
  if (!contextResult?.ok || !contextResult.context) {
    return {
      ok: false,
      status: Number.isInteger(contextResult?.status) ? contextResult.status : 422,
      error: 'A successful tenant-scoped investigation context is required.'
    };
  }

  const prompt = buildInvestigationMessages(contextResult.context);
  if (!prompt.ok) return prompt;

  return {
    ok: true,
    mode: 'preparation_only',
    promptPrepared: true,
    messageCount: prompt.messages.length,
    evidenceCounts: {
      conversationMessages: Array.isArray(contextResult.context.conversation) ? contextResult.context.conversation.length : 0,
      similarCases: Array.isArray(contextResult.context.similarCases) ? contextResult.context.similarCases.length : 0
    },
    analysisAvailable: false,
    advisory: true,
    humanReviewRequired: true,
    actionsTaken: []
  };
}

export async function prepareInvestigationRequest(pool, orgId, actor, ticketNumber) {
  const number = Number(ticketNumber);
  if (!Number.isSafeInteger(number) || number < 1) {
    return { ok: false, status: 400, error: 'Choose a valid ticket.' };
  }
  const contextResult = await loadInvestigationContext(pool, orgId, actor, number);
  return projectInvestigationPreparation(contextResult);
}
