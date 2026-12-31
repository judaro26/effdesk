// src/csat.js: CUSTOMER SATISFACTION. When a ticket is solved, the requester gets one email (once per ticket, ever) with a link to a small page: good or bad, and an optional comment.
// The link carries a signature, so only the person who got the email can rate; opening the link rates nothing (mail scanners open links), the person presses the button on the page.
import crypto from 'node:crypto';
import { withOrg } from './db.js';
import { PRODUCT } from './config.js';
import { enqueueJob } from './jobs.js';
export const csatToken = (env, orgId, number) => crypto.createHmac('sha256', String(env.BETTER_AUTH_SECRET || '')).update(`csat:${orgId}:${number}`).digest('base64url').slice(0, 22);
export const tokenOk = (env, orgId, number, t) => { const a = Buffer.from(csatToken(env, orgId, number)), b = Buffer.from(String(t || '')); return !!env.BETTER_AUTH_SECRET && a.length === b.length && crypto.timingSafeEqual(a, b); };
export const getCsatSettings = async (pool, orgId) => withOrg(pool, orgId, async c => { const row = (await c.query('select csat_on, csat_delay_hours, csat_message from org_settings where org_id = $1', [orgId])).rows[0] || {}; return { enabled: row.csat_on !== false, delayHours: [0, 24, 72].includes(Number(row.csat_delay_hours)) ? Number(row.csat_delay_hours) : 0, message: String(row.csat_message || '').slice(0, 500) }; });
export const csatOn = async (pool, orgId) => (await getCsatSettings(pool, orgId)).enabled;
export const setCsatOn = (pool, orgId, on) => withOrg(pool, orgId, c => c.query('insert into org_settings (org_id, csat_on) values ($1,$2) on conflict (org_id) do update set csat_on = $2', [orgId, !!on]));
export async function setCsatSettings(pool, orgId, input = {}) { const delay = Number(input.delayHours), message = String(input.message || '').replace(/[\\u0000-\\u001f\\u007f]/g, ' ').trim().slice(0, 500); if (![0, 24, 72].includes(delay)) return { ok: false, error: 'Choose an allowed survey delay.' }; await withOrg(pool, orgId, c => c.query('insert into org_settings (org_id, csat_on, csat_delay_hours, csat_message) values ($1,true,$2,$3) on conflict (org_id) do update set csat_delay_hours=$2, csat_message=$3', [orgId, delay, message])); return { ok: true, settings: await getCsatSettings(pool, orgId) }; }
// after a ticket becomes solved: ask for a rating (never twice for one ticket)
export async function surveyIfSolved(pool, mailer, env, orgId, number, { portal = '' } = {}) {
  if (!mailer || !mailer.csat) return { sent: false, queued: false };
  try {
    const settings = await getCsatSettings(pool, orgId); if (!settings.enabled) return { sent: false, queued: false };
    const data = await withOrg(pool, orgId, async c => {
      const ticket = (await c.query("select id, number, status, requester_email from tickets where org_id = $1 and number = $2", [orgId, Number(number) || 0])).rows[0];
      if (!ticket || ticket.status !== 'solved' || !ticket.requester_email) return null;
      const fresh = (await c.query('insert into csat_ratings (ticket_id, org_id) values ($1,$2) on conflict do nothing returning 1', [ticket.id, orgId])).rowCount;
      return fresh ? ticket : null;
    });
    if (!data) return { sent: false, queued: false };
    const job = await enqueueJob(pool, orgId, {
      type: 'email.csat_survey',
      payload: { number: Number(data.number), ...(portal ? { portal: String(portal).slice(0, 1000) } : {}) },
      idempotencyKey: 'csat-ticket:' + String(data.id),
      maxAttempts: 8,
      runAt: new Date(Date.now() + settings.delayHours * 60 * 60 * 1000)
    });
    return { sent: false, queued: !['failed', 'succeeded'].includes(job.status), jobId: job.id || null };
  } catch (e) { console.warn('csat queue error:', e.message); return { sent: false, queued: false }; }
}
export async function rate(pool, orgId, number, rating, comment) {
  const legacy = rating === 'good' ? 5 : rating === 'bad' ? 1 : null;
  const parsed = legacy === null ? Number(rating) : legacy;
  const val = Number.isInteger(parsed) && parsed >= 1 && parsed <= 5 ? parsed : null; if (val === null) return false;
  const text = String(comment || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, 1000);
  return withOrg(pool, orgId, async c => (await c.query('update csat_ratings set rating = $3, comment = $4, rated_at = now() where org_id = $1 and ticket_id = (select id from tickets where org_id = $1 and number = $2)', [orgId, Number(number) || 0, val, text])).rowCount > 0);
}
export async function ratingOf(pool, orgId, number) {
  return withOrg(pool, orgId, async c => { const r = (await c.query('select r.rating, r.comment, r.rated_at from csat_ratings r join tickets t on t.id = r.ticket_id where r.org_id = $1 and t.number = $2', [orgId, Number(number) || 0])).rows[0]; return r && r.rating !== null ? { rating: Number(r.rating), good: Number(r.rating) >= 4, comment: r.comment, ratedAt: r.rated_at } : null; });
}
