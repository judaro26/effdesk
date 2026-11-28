export function isSafeProductionAuditUrl(value) {
  let url;
  try { url = new URL(value); } catch { return false; }
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  return ['postgres:', 'postgresql:'].includes(url.protocol)
    && url.hostname.endsWith('.neon.tech')
    && url.hostname.includes('-pooler')
    && !/staging|stage|test|dev|sandbox/i.test(database)
    && !!url.username
    && !!url.password
    && url.searchParams.get('sslmode') !== 'disable';
}
