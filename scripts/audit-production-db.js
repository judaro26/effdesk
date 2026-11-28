// Read-only production database audit. Use a dedicated least-privilege login.
import { makePool } from '../src/db.js';
import { auditTenantPolicies, isTenantPredicate } from './lib/tenant-rls-audit.js';
import { INTENTIONAL_EXEMPTIONS } from './lib/tenant-rls-exemptions.js';
import { isSafeProductionAuditUrl } from './lib/production-db-audit.js';

const url = process.env.PRODUCTION_AUDIT_DATABASE_URL;
const runtimeRole = String(process.env.PRODUCTION_RUNTIME_ROLE || '');
if (!isSafeProductionAuditUrl(url) || !/^[a-z_][a-z0-9_$-]{0,62}$/i.test(runtimeRole)) {
  console.error('Refusing to connect: PRODUCTION_AUDIT_DATABASE_URL must be a credentialed pooled Neon production URL and PRODUCTION_RUNTIME_ROLE must be the runtime PostgreSQL role name.');
  process.exit(1);
}
const pool = makePool(url);
let client;
try {
  client = await pool.connect();
  await client.query('BEGIN READ ONLY');
  const readOnly = await client.query("SELECT current_setting('transaction_read_only') AS read_only");
  if (readOnly.rows[0]?.read_only !== 'on') throw new Error('Could not establish a read-only transaction.');
  const roleResult = await client.query(`
    SELECT target.rolname AS runtime_role,
      target.rolsuper AS runtime_is_superuser,
      target.rolbypassrls AS runtime_bypasses_rls,
      audit.rolname AS audit_connection_role,
      audit.rolsuper AS audit_is_superuser,
      audit.rolbypassrls AS audit_bypasses_rls,
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object('role', privileged.rolname,
          'superuser', privileged.rolsuper, 'bypassrls', privileged.rolbypassrls)
          ORDER BY privileged.rolname)
        FROM pg_roles privileged
        WHERE (privileged.rolsuper OR privileged.rolbypassrls)
          AND pg_has_role(target.rolname, privileged.oid, 'MEMBER')
      ), '[]'::jsonb) AS privileged_memberships
    FROM pg_roles target
    JOIN pg_roles audit ON audit.rolname = current_user
    WHERE target.rolname = $1
  `, [runtimeRole]);
  const role = roleResult.rows[0];
  if (!role) throw new Error('The supplied production runtime role was not found in pg_roles.');
  const memberships = role.privileged_memberships || [];
  const roleSafe = !role.runtime_is_superuser && !role.runtime_bypasses_rls
    && !role.audit_is_superuser && !role.audit_bypasses_rls && memberships.length === 0;
  const tableResult = await client.query(`
    SELECT n.nspname AS schema_name, c.relname AS table_name,
      c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced,
      COALESCE(jsonb_agg(jsonb_build_object('policyname', p.policyname,
        'permissive', p.permissive, 'cmd', p.cmd, 'roles', p.roles,
        'qual', p.qual, 'with_check', p.with_check))
        FILTER (WHERE p.policyname IS NOT NULL), '[]'::jsonb) AS policies
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'org_id' AND NOT a.attisdropped
    LEFT JOIN pg_policies p ON p.schemaname = n.nspname AND p.tablename = c.relname
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
    GROUP BY n.nspname, c.relname, c.relrowsecurity, c.relforcerowsecurity
    ORDER BY c.relname
  `);
  const findings = tableResult.rows.map(row => {
    const policies = row.policies || [], problems = [];
    if (!row.rls_enabled) problems.push('RLS is not enabled');
    if (!row.rls_forced) problems.push('RLS is not forced');
    if (!policies.length) problems.push('No RLS policy exists');
    problems.push(...auditTenantPolicies(policies, row.table_name));
    const exemption = INTENTIONAL_EXEMPTIONS[row.table_name] || null;
    return { schema_name: row.schema_name, table_name: row.table_name,
      rls_enabled: row.rls_enabled, rls_forced: row.rls_forced,
      policy_count: policies.length,
      has_tenant_using: policies.some(policy => isTenantPredicate(policy.qual)),
      has_tenant_check: policies.some(policy => isTenantPredicate(policy.with_check)),
      classification: !problems.length ? 'protected' : exemption ? 'documented_exception' : 'unapproved_gap',
      exemption_reason: exemption, problems };
  });
  const exceptions = findings.filter(row => row.classification === 'documented_exception').length;
  const failed = findings.filter(row => row.classification === 'unapproved_gap');
  console.log(JSON.stringify({
    checked_at: new Date().toISOString(), runtime_role: role.runtime_role, audit_connection_role: role.audit_connection_role,
    transaction_read_only: readOnly.rows[0].read_only, role_bypass_protection: roleSafe ? 'PASS' : 'FAIL',
    runtime_is_superuser: role.runtime_is_superuser, runtime_bypasses_rls: role.runtime_bypasses_rls,
    audit_is_superuser: role.audit_is_superuser, audit_bypasses_rls: role.audit_bypasses_rls,
    privileged_role_memberships: memberships, tenant_tables_checked: findings.length,
    protected: findings.length - exceptions - failed.length, documented_exceptions: exceptions,
    failed: failed.length, findings
  }, null, 2));
  if (!roleSafe || failed.length) process.exitCode = 1;
  await client.query('COMMIT');
} catch (error) {
  if (client) { try { await client.query('ROLLBACK'); } catch {} }
  console.error('Production database audit failed:', String(error?.message || error).slice(0, 300));
  process.exitCode = 1;
} finally {
  client?.release();
  await pool.end();
}
