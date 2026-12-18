// Synthetic-only tests for the tenant-scoped investigation context projection.
import { readFile } from 'node:fs/promises';
import { check, done } from './lib/check.js';
import { projectInvestigationContext } from '../src/ai/context.js';

const messages = Array.from({ length: 25 }, (_, i) => ({
  id: i + 1, kind: i % 2 ? 'agent' : 'requester', body: ' synthetic message ' + i + ' ',
  created_at: '2026-12-01T00:00:00.000Z', author_name: 'Private Name', author_id: 'private-user'
}));
const projected = projectInvestigationContext({
  ok: true,
  ticket: {
    id: 99, number: 42, subject: ' Synthetic issue ', status: 'open', priority: 'high',
    channel: 'email', type: 'incident', tags: ['billing'], requester_name: 'Private Name',
    requester_email: 'private@example.test', provenance: { ip_address: '192.0.2.1', user_agent: 'private' },
    created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-02T00:00:00.000Z'
  },
  messages
}, Array.from({ length: 8 }, (_, i) => ({
  number: 100 + i, subject: 'Related issue ' + i, status: 'solved', priority: 'normal',
  channel: 'email', tags: ['billing'], updated_at: '2026-12-02T00:00:00.000Z',
  requester_email: 'private@example.test'
})));

check('context projection returns only the authorized ticket summary', projected.ok && projected.context.ticket.number === 42 && projected.context.ticket.subject === 'Synthetic issue');
check('conversation is bounded to the latest twenty messages', projected.context.conversation.length === 20 && projected.context.conversation[0].evidenceId === 'message:6');
check('message text is normalized and bounded', projected.context.conversation.every(m => m.text.length <= 4000 && !m.text.includes('\u0000')));
check('similar cases are bounded to five', projected.context.similarCases.length === 5);
check('evidence references are stable ticket and message identifiers', projected.context.similarCases[0].evidenceId === 'ticket:100' && projected.context.conversation[0].evidenceId === 'message:6');
const serialized = JSON.stringify(projected.context);
check('requester identity and visitor provenance are excluded', !serialized.includes('private@example.test') && !serialized.includes('Private Name') && !serialized.includes('192.0.2.1') && !serialized.includes('user_agent'));
check('attachments, lifecycle links and raw database identifiers are excluded', !serialized.includes('attachments') && !serialized.includes('lifecycle') && !serialized.includes('"id":99'));

const source = await readFile(new URL('../src/ai/context.js', import.meta.url), 'utf8');
check('similar-case retrieval uses explicit organization and current-ticket filters', /where org_id = \$1[\s\S]*and id <> \$2/.test(source));
check('similar-case retrieval runs inside tenant-scoped withOrg', /withOrg\(pool, orgId/.test(source));
check('retrieval selects no requester or provenance columns', !/requester_email|requester_name|ticket_provenance|user_agent|ip_address/.test(source));
check('retrieval is bounded and does not invoke an inference provider', /limit \$4/.test(source) && !/generate\s*\(/.test(source));
done();
