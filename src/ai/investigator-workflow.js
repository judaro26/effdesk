// Mock-only integration seam for the EffDesk Investigator.
// The caller must provide an already tenant-authorized context result.
// This module prepares bounded prompt messages but never sends them to a provider.
import { buildInvestigationMessages } from './investigator-prompt.js';
import { runMockInvestigation } from './mock-investigation.js';

export function prepareMockInvestigation(contextResult, mockDraft) {
  if (!contextResult?.ok || !contextResult.context) {
    return {
      ok: false,
      status: Number.isInteger(contextResult?.status) ? contextResult.status : 422,
      error: 'A successful tenant-scoped investigation context is required.'
    };
  }

  const prompt = buildInvestigationMessages(contextResult.context);
  if (!prompt.ok) return prompt;

  const mock = runMockInvestigation(contextResult, mockDraft);
  if (!mock.ok) return mock;

  // Do not return the prompt or raw context: they may contain customer content.
  return {
    ok: true,
    mode: 'mock',
    promptPrepared: true,
    messageCount: prompt.messages.length,
    analysis: mock.analysis
  };
}
