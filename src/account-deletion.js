// src/account-deletion.js
// Owner-requested workspace deletion with a 30-day cancellation window.
// The request ledger intentionally has no FK to organization so a minimal
// completion record survives the tenant's cascading database deletion.
import crypto from 'node:crypto';

export const DELETION_GRACE_DAYS = 30;
export const DELETION_GRACE_MS = DELETION_GRACE_DAYS * 86400000;
const fail = (error, status = 400) => ({ ok: false, status, error });

export async function requestWorkspaceDeletion(pool, { orgId, actorId, actorEmail, confirmSlug, now = Date.now() }) {
  if (!orgId || !actorId) return fail('Workspace and signed-in owner are required.');
  const c = await pool.connect();
  try {
    await c.query('begin');
    const org = (await c.query('select id,slug from "organization" where id=$1 for update', [String(orgId)])).rows[0];
    if (!org) { await c.query('rollback'); return fail('Workspace not found.', 404); }
    const owner = (await c.query("select 1 from member where \"organizationId\"=$1 and \"userId\"=$2 and role='owner'", [org.id, String(actorId)])).rowCount > 0;
    if (!owner) { await c.query('rollback'); return fail('Only a workspace owner can request deletion.', 403); }
    if (String(confirmSlug || '') !== org.slug) { await c.query('rollback'); return fail('Enter the exact workspace address to confirm deletion.', 400); }
    const billing = (await c.query('select status,paddle_subscription_id from subscriptions where org_id=$1', [org.id])).rows[0];
    if (billing?.paddle_subscription_id && !['canceled','cancelled'].includes(String(billing.status || '').toLowerCase())) {
      await c.query('rollback');
      return fail('Cancel the paid subscription in billing before requesting workspace deletion.', 409);
    }
    const existing = (await c.query("select id,status,scheduled_for from account_deletion_requests where org_id=$1 and status in ('requested','processing','failed') order by requested_at desc limit 1 for update", [org.id])).rows[0];
    if (existing) {
      await c.query('commit');
      return { ok: true, existing: true, request: { id: existing.id, status: existing.status, scheduledFor: existing.scheduled_for } };
    }
    const scheduledFor = new Date(Number(now) + DELETION_GRACE_MS);
    const id = crypto.randomUUID();
    const row = (await c.query(`insert into account_deletion_requests
      (id,org_id,org_slug,requested_by,requested_email,scheduled_for,status)
      values($1,$2,$3,$4,$5,$6,'requested')
      returning id,status,scheduled_for`,
      [id, org.id, org.slug, String(actorId), String(actorEmail || '').slice(0,254), scheduledFor.toISOString()])).rows[0];
    await c.query('commit');
    return { ok: true, existing: false, request: { id: row.id, status: row.status, scheduledFor: row.scheduled_for } };
  } catch (error) {
    try { await c.query('rollback'); } catch {}
    if (error.code === '23505') return fail('A deletion request is already active for this workspace.', 409);
    throw error;
  } finally { c.release(); }
}

export async function cancelWorkspaceDeletion(pool, { orgId, actorId }) {
  if (!orgId || !actorId) return fail('Workspace and signed-in owner are required.');
  const owner = (await pool.query("select 1 from member where \"organizationId\"=$1 and \"userId\"=$2 and role='owner'", [String(orgId), String(actorId)])).rowCount > 0;
  if (!owner) return fail('Only a workspace owner can cancel deletion.', 403);
  const result = await pool.query(`update account_deletion_requests
    set status='cancelled',cancelled_at=now(),locked_at=null,last_error=null
    where org_id=$1 and status='requested' and scheduled_for>now()
    returning id,status,cancelled_at`, [String(orgId)]);
  if (!result.rowCount) return fail('There is no cancellable deletion request. Once deletion has started, it cannot be cancelled.', 409);
  return { ok: true, request: { id: result.rows[0].id, status: result.rows[0].status, cancelledAt: result.rows[0].cancelled_at } };
}

export async function getWorkspaceDeletion(pool, { orgId, actorId }) {
  const owner = (await pool.query("select 1 from member where \"organizationId\"=$1 and \"userId\"=$2 and role='owner'", [String(orgId || ''), String(actorId || '')])).rowCount > 0;
  if (!owner) return fail('Only a workspace owner can view deletion status.', 403);
  const row = (await pool.query(`select id,status,requested_at,scheduled_for,completed_at,cancelled_at,last_error
    from account_deletion_requests where org_id=$1 order by requested_at desc limit 1`, [String(orgId)])).rows[0];
  return { ok: true, request: row ? {
    id: row.id, status: row.status, requestedAt: row.requested_at,
    scheduledFor: row.scheduled_for, completedAt: row.completed_at,
    cancelledAt: row.cancelled_at, hasError: !!row.last_error
  } : null };
}

// Scheduled worker: delete DB records first, then the shared blob-store prefix.
// If either step fails, the durable ledger retries; a missing organization does
// not prevent a retry of blob cleanup.
export async function processDueWorkspaceDeletions(pool, store, { now = Date.now(), batchSize = 2, leaseMs = 120000 } = {}) {
  if (!store || typeof store.list !== 'function' || typeof store.delete !== 'function') throw new Error('A Netlify Blobs store is required for workspace deletion.');
  const current = new Date(now), stale = new Date(now - Math.max(1000, Number(leaseMs) || 120000));
  const claimed = await pool.query(`with due as (
      select id from account_deletion_requests
      where scheduled_for <= $1 and (
        status in ('requested','failed') or (status='processing' and locked_at <= $2)
      )
      order by scheduled_for,id limit $3 for update skip locked
    )
    update account_deletion_requests r
    set status='processing',locked_at=$1,last_error=null
    from due where r.id=due.id
    returning r.id,r.org_id,r.org_slug`,
    [current.toISOString(), stale.toISOString(), Math.max(1, Math.min(10, Number(batchSize) || 2))]);
  const summary = { claimed: claimed.rowCount, completed: 0, failed: 0 };
  for (const request of claimed.rows) {
    try {
      const org = (await pool.query('select id from "organization" where id=$1', [request.org_id])).rows[0];
      if (org) {
        const c = await pool.connect();
        try {
          await c.query('begin');
          await c.query('update "session" set "activeOrganizationId"=null where "activeOrganizationId"=$1', [request.org_id]);
          await c.query('delete from "organization" where id=$1', [request.org_id]);
          await c.query('commit');
        } catch (error) {
          try { await c.query('rollback'); } catch {}
          throw error;
        } finally { c.release(); }
      }
      const prefix = String(request.org_id) + '/';
      for await (const page of store.list({ prefix, paginate: true })) {
        for (const blob of page.blobs || []) {
          const key = String(blob.key || '');
          if (!key.startsWith(prefix)) throw new Error('Blob store returned a key outside the workspace prefix.');
          await store.delete(key);
        }
      }
      await pool.query(`update account_deletion_requests
        set status='completed',completed_at=now(),locked_at=null,last_error=null
        where id=$1 and status='processing'`, [request.id]);
      summary.completed++;
    } catch (error) {
      await pool.query(`update account_deletion_requests
        set status='failed',locked_at=null,last_error=$2
        where id=$1 and status='processing'`, [request.id, String(error?.message || error).slice(0,2000)]).catch(() => null);
      summary.failed++;
    }
  }
  return summary;
}
