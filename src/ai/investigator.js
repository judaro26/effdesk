// Deterministic validation and projection for EffDesk Investigator output.
// This module does not invoke a model, perform actions, or persist customer content.

const LIMITS = Object.freeze({ summary: 1200, title: 180, detail: 1200, findings: 8, hypotheses: 5, recommendations: 6, refsPerItem: 8 });
const clean = (value, max) => typeof value === 'string' ? value.replace(/\\u0000/g, '').trim().slice(0, max) : '';
const fail = error => ({ ok: false, status: 422, error });

function evidenceIndex(context) {
  if (!context || typeof context !== 'object' || !context.ticket || !Array.isArray(context.conversation) || !Array.isArray(context.similarCases)) return null;
  const refs = new Set();
  if (typeof context.ticket.evidenceId === 'string') refs.add(context.ticket.evidenceId);
  for (const item of [...context.conversation, ...context.similarCases]) {
    if (item && typeof item.evidenceId === 'string') refs.add(item.evidenceId);
  }
  return refs;
}

function projectEvidenceRefs(value, known) {
  if (!Array.isArray(value) || value.length < 1 || value.length > LIMITS.refsPerItem) return null;
  const refs = [...new Set(value)];
  if (refs.length !== value.length || refs.some(ref => typeof ref !== 'string' || !known.has(ref))) return null;
  return refs;
}

function projectItems(items, maxItems, known, detailKey, allowedValues) {
  if (!Array.isArray(items) || items.length > maxItems) return null;
  const output = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') return null;
    const title = clean(item.title, LIMITS.title);
    const detail = clean(item[detailKey], LIMITS.detail);
    const evidenceIds = projectEvidenceRefs(item.evidenceIds, known);
    if (!title || !detail || !evidenceIds) return null;
    const projected = { title, [detailKey]: detail, evidenceIds };
    if (allowedValues) {
      if (!allowedValues.includes(item.level)) return null;
      projected.level = item.level;
    }
    output.push(projected);
  }
  return output;
}

// Accepts a provider-produced draft only after every claim is linked to evidence
// already present in the tenant-scoped context. Invalid/unsupported references
// reject the entire draft rather than being silently discarded.
export function validateInvestigationAnalysis(context, draft) {
  const known = evidenceIndex(context);
  if (!known || !draft || typeof draft !== 'object') return fail('Investigation evidence or analysis is invalid.');
  const summary = clean(draft.summary, LIMITS.summary);
  const summaryEvidence = projectEvidenceRefs(draft.evidenceIds, known);
  if (!summary || !summaryEvidence) return fail('The investigation summary must cite available evidence.');

  const findings = projectItems(draft.findings, LIMITS.findings, known, 'detail');
  const hypotheses = projectItems(draft.hypotheses, LIMITS.hypotheses, known, 'rationale', ['low', 'medium', 'high']);
  const recommendations = projectItems(draft.recommendations, LIMITS.recommendations, known, 'rationale', ['low', 'normal', 'high']);
  if (!findings || !hypotheses || !recommendations) return fail('Investigation items must be bounded and cite only available evidence.');

  return {
    ok: true,
    analysis: {
      summary,
      evidenceIds: summaryEvidence,
      findings,
      hypotheses: hypotheses.map(({ title, rationale, evidenceIds, level }) => ({ title, rationale, confidence: level, evidenceIds })),
      recommendations: recommendations.map(({ title, rationale, evidenceIds, level }) => ({ title, rationale, priority: level, evidenceIds })),
      advisory: true,
      humanReviewRequired: true,
      actionsTaken: []
    }
  };
}

export const INVESTIGATION_LIMITS = LIMITS;
