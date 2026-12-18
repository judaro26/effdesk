// Tenant-scoped, read-only evidence preparation for EffDesk Intelligence.
// This module does not invoke a model or expose requester/provenance metadata.
import { withOrg } from '../db.js';
import { getTicket } from '../tickets.js';

const MAX_MESSAGES = 20;
const MAX_MESSAGE_CHARS = 4000;
const MAX_SIMILAR = 5;
const clean = (value, limit) => String(value == null ? '' : value).replace(/\u0000/g, '').trim().slice(0, limit);

function projectMessage(message) {
  return {
    evidenceId: 'message:' + String(message.id),
    kind: ['requester', 'agent', 'note'].includes(message.kind) ? message.kind : 'other',
    createdAt: message.created_at,
    text: clean(message.body, MAX_MESSAGE_CHARS)
  };
}

// Pure projection is exported so privacy and size limits can be tested without a database.
export function projectInvestigationContext(ticketResult, similarRows = []) {
  if (!ticketResult?.ok || !ticketResult.ticket) return ticketResult || { ok: false, status: 404, error: 'No such ticket.' };
  const ticket = ticketResult.ticket;
  const messages = (Array.isArray(ticketResult.messages) ? ticketResult.messages : [])
    .slice(-MAX_MESSAGES)
    .map(projectMessage)
    .filter(message => message.text);
  const similar = (Array.isArray(similarRows) ? similarRows : []).slice(0, MAX_SIMILAR).map(row => ({
    evidenceId: 'ticket:' + String(row.number),
    ticketNumber: Number(row.number),
    subject: clean(row.subject, 200),
    status: clean(row.status, 32),
    priority: clean(row.priority, 16),
    channel: clean(row.channel, 32),
    tags: Array.isArray(row.tags) ? row.tags.slice(0, 20).map(tag => clean(tag, 30)) : [],
    updatedAt: row.updated_at
  }));
  return {
    ok: true,
    context: {
      ticket: {
        evidenceId: 'ticket:' + String(ticket.number),
        number: Number(ticket.number),
        subject: clean(ticket.subject, 200),
        status: clean(ticket.status, 32),
        priority: clean(ticket.priority, 16),
        channel: clean(ticket.channel, 32),
        type: clean(ticket.type, 32),
        tags: Array.isArray(ticket.tags) ? ticket.tags.slice(0, 20).map(tag => clean(tag, 30)) : [],
        createdAt: ticket.created_at,
        updatedAt: ticket.updated_at
      },
      conversation: messages,
      similarCases: similar
    }
  };
}

// Similar cases are deliberately conservative: only tickets sharing at least one
// normalized tag are considered. Every query is explicitly scoped by org_id and
// executes inside withOrg/RLS. Requester, contact, visitor and attachment data
// are never selected.
export async function loadInvestigationContext(pool, orgId, actor, ticketNumber) {
  const current = await getTicket(pool, orgId, actor, ticketNumber, { messageLimit: MAX_MESSAGES });
  if (!current?.ok) return current;
  const tags = [...new Set((Array.isArray(current.ticket.tags) ? current.ticket.tags : [])
    .map(tag => clean(tag, 30).toLowerCase()).filter(Boolean))].slice(0, 20);
  if (!tags.length) return projectInvestigationContext(current, []);
  const similarRows = await withOrg(pool, orgId, async client => (await client.query(`
    select number, subject, status, priority, channel, tags, updated_at
    from tickets
    where org_id = $1
      and id <> $2
      and tags && $3::text[]
    order by updated_at desc, id desc
    limit $4
  `, [orgId, current.ticket.id, tags, MAX_SIMILAR])).rows);
  return projectInvestigationContext(current, similarRows);
}
