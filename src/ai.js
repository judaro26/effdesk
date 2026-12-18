// src/ai.js: privacy-first AI boundary. No inference provider is enabled in this release.
// Existing ticket-level AI actions remain safely unavailable until an explicitly reviewed
// private inference provider is implemented and configured. OPENAI_API_KEY is intentionally ignored.
import { withOrg } from './db.js';
import { getTicket } from './tickets.js';

const clean = (v, n) => String(v == null ? '' : v).replace(/\u0000/g, '').trim().slice(0, n);
const fail = (error, status = 400) => ({ ok: false, status, error });
export const MODES = { friendlier: 'warmer and friendlier, still professional', shorter: 'shorter and to the point, same meaning', clearer: 'clearer and simpler, in plain words', fix: 'with spelling, grammar and punctuation corrected, changing nothing else', formal: 'more formal and polished' };
const month = () => new Date().toISOString().slice(0, 7);
export const cap = env => Math.max(1, Number(env.AI_MONTHLY_CAP) || 1000);
const unavailable = () => fail('EffDesk Intelligence is temporarily unavailable while private model hosting is being prepared. No ticket content has been sent to an external AI provider.', 503);
const capFor = async (pool, env, orgId) => { const r = (await pool.query('select ai_monthly from org_overrides where org_id = $1', [orgId])).rows[0]; return r && r.ai_monthly != null ? r.ai_monthly : cap(env); };
export async function usage(pool, env, orgId) {
  const r = (await withOrg(pool, orgId, c => c.query('select calls from ai_usage where org_id = $1 and month = $2', [orgId, month()]))).rows[0];
  return { used: r ? r.calls : 0, cap: await capFor(pool, env, orgId), configured: false, provider: 'disabled' };
}
export async function suggestReply(pool, env, orgId, actor, number) {
  const ticket = await getTicket(pool, orgId, actor, number);
  if (!ticket.ok) return ticket;
  return unavailable();
}
export async function summarize(pool, env, orgId, actor, number) {
  const ticket = await getTicket(pool, orgId, actor, number);
  if (!ticket.ok) return ticket;
  return unavailable();
}
export async function rewrite(pool, env, orgId, mode, text) {
  if (!clean(text, 4000)) return fail('Write something first.');
  if (!MODES[mode]) return fail('Choose how to rewrite it.');
  return unavailable();
}
