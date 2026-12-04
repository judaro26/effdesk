// netlify/functions/auth.mjs: see src/handlers.js
import { logged, captureConsole, info as logInfo, warn as logWarn } from '../../src/log.js';
captureConsole();
import { context } from '../../src/context.js';

// Capture the identity and schema visible to the *actual Netlify auth function*
// only when Better Auth reports a schema mismatch. This is metadata-only: no
// customer rows, connection strings, credentials, grants, or schema changes.
async function logAuthSchemaMismatch(pool) {
  const result = await pool.query(`
    SELECT
      current_user AS current_user,
      session_user AS session_user,
      current_database() AS current_database,
      current_schema() AS current_schema,
      current_setting('search_path') AS search_path,
      inet_server_addr()::text AS server_address,
      COALESCE((
        SELECT json_agg(json_build_object(
          'table_name', expected.table_name,
          'exists', actual.oid IS NOT NULL,
          'can_select', CASE WHEN actual.oid IS NULL THEN false
            ELSE has_table_privilege(current_user, actual.oid, 'SELECT') END,
          'can_insert', CASE WHEN actual.oid IS NULL THEN false
            ELSE has_table_privilege(current_user, actual.oid, 'INSERT') END,
          'can_update', CASE WHEN actual.oid IS NULL THEN false
            ELSE has_table_privilege(current_user, actual.oid, 'UPDATE') END,
          'can_delete', CASE WHEN actual.oid IS NULL THEN false
            ELSE has_table_privilege(current_user, actual.oid, 'DELETE') END
        ) ORDER BY expected.table_name)
        FROM (VALUES
          ('user'), ('session'), ('account'), ('verification'), ('twoFactor'),
          ('organization'), ('member'), ('invitation'), ('rateLimit'), ('error_events')
        ) AS expected(table_name)
        LEFT JOIN pg_class actual
          ON actual.relnamespace = to_regnamespace('public')
          AND actual.relname = expected.table_name
          AND actual.relkind IN ('r', 'p')
      ), '[]'::json) AS required_tables
  `);
  logInfo('auth_database_schema_mismatch_diagnostic', result.rows[0] || {});
}

export default logged('auth', async req => {
  const ctx = context();
  try {
    return await ctx.auth.handler(req);
  } catch (error) {
    if (error?.code === 'SCHEMA_MISMATCH' || /Database schema mismatch/i.test(String(error?.message || ''))) {
      try {
        await logAuthSchemaMismatch(ctx.pool);
      } catch (diagnosticError) {
        // Do not replace the original auth error or log database/connection details.
        logWarn('auth_database_schema_diagnostic_failed', {
          code: /^[A-Z0-9_-]{1,32}$/i.test(String(diagnosticError?.code || ''))
            ? String(diagnosticError.code) : undefined
        });
      }
    }
    throw error;
  }
});
export const config = { path: '/api/auth/*' };
