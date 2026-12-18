// netlify/functions/background-jobs.mjs
// Netlify invokes this scheduled worker every minute. Jobs are claimed with
// PostgreSQL SKIP LOCKED leases, so overlapping invocations cannot own the same job.
import { backgroundJobsEnabled } from '../../src/background-jobs-config.js';
import { context } from '../../src/context.js';
import { info as logInfo, warn as logWarn } from '../../src/log.js';
import { runJobs } from '../../src/jobs.js';
import { deliverWebhook } from '../../src/webhooks.js';
import { deliverTicketEmailJob } from '../../src/ticket-mail-jobs.js';
import { deliverChatEmailJob } from '../../src/chat-mail-jobs.js';
import { deliverAgentNoticeJob, deliverCsatSurveyJob } from '../../src/notification-jobs.js';
import { processDueWorkspaceDeletions } from '../../src/account-deletion.js';

export default async function backgroundJobs() {
  // Check the opt-out before creating the database pool. This lets an unused
  // staging deployment keep its Neon compute idle. Production remains enabled
  // by default unless explicitly configured otherwise.
  if (!backgroundJobsEnabled()) {
    const summary = {
      claimed: 0, succeeded: 0, retried: 0, failed: 0,
      organizationsVisited: 0, tenantsProcessed: 0, maxJobsPerTenant: 0,
      durationMs: 0, skipped: true, reason: 'disabled_by_environment',
      workspaceDeletion: { claimed: 0, completed: 0, failed: 0 }
    };
    logInfo('background_jobs_run', { worker: 'scheduled', ...summary });
    return new Response(JSON.stringify({ ok: true, ...summary }), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }

  const { pool, mailer, store } = context();
  const summary = await runJobs(pool, {
    'webhook.deliver': (orgId, payload) => deliverWebhook(pool, orgId, payload),
    'ticket.email.deliver': (orgId, payload, job) => deliverTicketEmailJob(pool, mailer, store, process.env, orgId, payload, job),
    'chat.email.deliver': (orgId, payload, job) => deliverChatEmailJob(pool, mailer, orgId, payload, job),
    'email.agent_notice': (orgId, payload, job) => deliverAgentNoticeJob(pool, mailer, orgId, payload, job),
    'email.csat_survey': (orgId, payload, job) => deliverCsatSurveyJob(pool, mailer, process.env, orgId, payload, job)
  }, { batchSize: Math.max(1, Math.min(50, Number(process.env.BACKGROUND_JOB_BATCH_SIZE) || 10)), leaseMs: 120000 });
  const deletion = await processDueWorkspaceDeletions(pool, store, { batchSize: Math.max(1, Math.min(5, Number(process.env.WORKSPACE_DELETION_BATCH_SIZE) || 2)), leaseMs: 120000 });
  const telemetry = { worker: 'scheduled', ...summary, workspaceDeletion: deletion };
  if (summary.failed > 0 || deletion.failed > 0) logWarn('background_jobs_run', telemetry);
  else logInfo('background_jobs_run', telemetry);
  return new Response(JSON.stringify({ ok: true, ...summary, workspaceDeletion: deletion }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

export const config = { schedule: '*/1 * * * *' };
