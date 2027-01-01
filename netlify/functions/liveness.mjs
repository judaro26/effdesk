// Public process-liveness endpoint. Deliberately does not initialize context(), auth, storage, or a database pool.
export default async function liveness(req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' } });
  }
  return new Response(req.method === 'HEAD' ? null : JSON.stringify({ ok: true, service: 'effdesk' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}
export const config = { path: '/api/liveness' };
