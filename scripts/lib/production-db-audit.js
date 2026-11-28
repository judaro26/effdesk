export function isSafeProductionAuditUrl(value) {
  let url, database;
  try {
    url = new URL(value);
    database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  } catch { return false; }
  return ['postgres:', 'postgresql:'].includes(url.protocol)
    && url.hostname.endsWith('.neon.tech')
    && url.hostname.includes('-pooler')
    && !/staging|stage|test|dev|sandbox/i.test(database)
    && !!url.username
    && !!url.password
    && url.searchParams.get('sslmode') !== 'disable';
}
