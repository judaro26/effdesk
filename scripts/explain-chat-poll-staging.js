// Staging-only EXPLAIN ANALYZE for the exact public visitor poll SQL.
// The statement includes a heartbeat UPDATE; execute it inside a transaction and
// ROLLBACK so the diagnostic leaves no persistent staging data changes.
import pg from 'pg';
import { explicitSsl } from '../src/db.js';

const url = process.env.STAGING_DATABASE_URL;
const instance = Number(process.env.BENCH_INSTANCE || 1);
if (!url) throw new Error('STAGING_DATABASE_URL is required; DATABASE_URL is deliberately unsupported.');
if (!Number.isInteger(instance) || instance < 1 || instance > 3) throw new Error('BENCH_INSTANCE must be 1, 2, or 3.');

let parsed;
try { parsed = new URL(url); } catch { throw new Error('STAGING_DATABASE_URL must be a valid PostgreSQL URL.'); }
const dbName = decodeURIComponent(parsed.pathname.replace(/^\/+/, '')).toLowerCase();
if (!['postgres:', 'postgresql:'].includes(parsed.protocol) ||
    !parsed.hostname.toLowerCase().endsWith('.neon.tech') ||
    !parsed.hostname.toLowerCase().includes('-pooler') ||
    !/(^|[_-])(staging|stage|test)([_-]|$)/.test(dbName)) {
  throw new Error('Refusing to run: target must be a pooled Neon database whose name explicitly identifies staging/test.');
}

const orgId = `stg_effdesk_org_${String(instance).padStart(2, '0')}`;
const visitorKey = `stg-visitor-${orgId}-benchmark-${instance}`;
const pool = new pg.Pool({
  connectionString: explicitSsl(url), max: 1, connectionTimeoutMillis: 10000,
  ssl: { rejectUnauthorized: true }
});

const pollSql = `
with target as materialized (
  select cc.id,cc.status,cc.assignee_id,u.name as assignee_name,u.email as assignee_email
  from chat_conversations cc
  left join tickets legacy_ticket on legacy_ticket.org_id=cc.org_id and legacy_ticket.id=cc.source_ticket_id
  left join "user" u on u.id=cc.assignee_id
  where cc.org_id=$1 and (cc.chat_number=$2 or legacy_ticket.number=$2 or cc.id=$2)
  order by (cc.chat_number=$2) desc,(legacy_ticket.number=$2) desc
  limit 1
), heartbeat as (
  update chat_conversations cc
  set last_visitor_seen_at=case
    when cc.last_visitor_seen_at is null or cc.last_visitor_seen_at<now()-interval '15 seconds' then now()
    else cc.last_visitor_seen_at end
  from target t
  where cc.org_id=$1 and cc.id=t.id and t.status not in ('closed','solved')
  returning cc.id
), recent_messages as materialized (
  select cm.id,cm.kind,cm.author_name,cm.body,cm.created_at
  from chat_messages cm join target t on t.id=cm.conversation_id
  where cm.org_id=$1 and cm.kind in ('requester','agent') and cm.id>$3
  order by cm.id limit 100
)
select t.id,t.status,t.assignee_id,t.assignee_name,t.assignee_email,
  exists(select 1 from chat_presence p where p.org_id=$1 and p.conversation_id=t.id
    and p.user_id not like 'visitor:%' and p.typing=true and p.seen_at>now()-interval '15 seconds') as agent_typing,
  coalesce((select jsonb_agg(jsonb_build_object(
    'id',rm.id,'kind',rm.kind,'author_name',rm.author_name,'body',rm.body,'created_at',rm.created_at,
    'attachments',coalesce((select jsonb_agg(jsonb_build_object(
      'id',a.id,'filename',a.filename,'content_type',a.content_type,'size',a.size
    ) order by a.created_at) from attachments a where a.org_id=$1 and a.chat_message_id=rm.id),'[]'::jsonb)
  ) order by rm.id) from recent_messages rm),'[]'::jsonb) as messages,
  hb.updated_count
from target t cross join (select count(*)::int as updated_count from heartbeat) hb
`;

let client;
try {
  client = await pool.connect();
  const identity = await client.query('select current_database() as database, current_user as role');
  if (identity.rows[0].database.toLowerCase() !== dbName) throw new Error('Connected database does not match the staging URL database.');
  console.log(`Target verified: database=${dbName}; fixture=workspace ${instance}; role=${identity.rows[0].role}`);

  await client.query('begin');
  await client.query("select set_config('app.org_id', $1, true)", [orgId]);
  const fixture = await client.query(
    "select chat_number from chat_conversations where org_id=$1 and visitor_key=$2 and status in ('open','pending','on_hold') and chat_number is not null limit 1",
    [orgId, visitorKey]
  );
  if (!fixture.rowCount) throw new Error('Expected active synthetic benchmark visitor fixture was not found.');
  const chatNumber = Number(fixture.rows[0].chat_number);
  console.log('Running EXPLAIN (ANALYZE, BUFFERS, WAL, SETTINGS) on the production poll SQL; all writes will be rolled back.');
  const plan = await client.query('EXPLAIN (ANALYZE, BUFFERS, WAL, SETTINGS, FORMAT TEXT) ' + pollSql, [orgId, chatNumber, 0]);
  for (const row of plan.rows) console.log(row['QUERY PLAN']);

  const indexes = await client.query(`
    select indexname, indexdef
    from pg_indexes
    where schemaname='public' and tablename='chat_messages'
      and indexname in ('chat_messages_org_conversation_id_cursor_idx',
                        'chat_messages_org_conversation_id_created_at_id_idx')
    order by indexname
  `);
  console.log('Relevant chat_messages indexes:');
  for (const row of indexes.rows) console.log(`${row.indexname}: ${row.indexdef}`);
  await client.query('rollback');
  console.log('Diagnostic transaction rolled back; no persistent data changes.');
} catch (error) {
  if (client) await client.query('rollback').catch(() => {});
  console.error(error.message);
  process.exitCode = 1;
} finally {
  client?.release();
  await pool.end();
}
