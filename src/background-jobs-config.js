// Staging can opt out of scheduled background processing without touching production.
// The default remains enabled so existing deployments preserve their current behavior.
export function backgroundJobsEnabled(env = process.env) {
  return String(env.BACKGROUND_JOBS_ENABLED ?? 'true').trim().toLowerCase() !== 'false';
}
