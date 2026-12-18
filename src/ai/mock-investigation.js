// Mock-only orchestration joining tenant-scoped context with evidence validation.
// This module accepts a supplied draft; it does not generate text or invoke a provider.
import { validateInvestigationAnalysis } from './investigator.js';

/**
 * Validate a supplied mock draft against the output of loadInvestigationContext().
 * This deliberately has no provider, database, persistence, route, or action dependency.
 */
export function runMockInvestigation(contextResult, mockDraft) {
  if (!contextResult?.ok || !contextResult.context) {
    return {
      ok: false,
      status: Number.isInteger(contextResult?.status) ? contextResult.status : 422,
      error: 'A successful tenant-scoped investigation context is required.'
    };
  }

  const validated = validateInvestigationAnalysis(contextResult.context, mockDraft);
  if (!validated.ok) return validated;

  return {
    ok: true,
    mode: 'mock',
    analysis: validated.analysis
  };
}
