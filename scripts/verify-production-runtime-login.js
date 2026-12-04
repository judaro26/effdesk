import pg from 'pg';

const connectionString = process.env.PRODUCTION_RUNTIME_DATABASE_URL;
const expectedRole = 'effdesk_runtime';
const expectedDatabase = 'neondb';

function validateUrl(value) {
  try {
    const url = new URL(value);
    const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
    return ['postgres:', 'postgresql:'].includes(url.protocol)
      && url.hostname.endsWith('.neon.tech')
      && url.hostname.includes('-pooler')
      && !/staging|stage|test|dev|sandbox/i.test(url.hostname + database)
      && database === expectedDatabase
      && decodeURIComponent(url.username) === expectedRole
      && !!url.password
      && url.searchParams.get('sslmode') !== 'disable';
  } catch {
    return false;
  }
}

if (!validateUrl(connectionString)) {
  console.error('Refusing to connect: expected a credentialed pooled Neon production URL for effdesk_runtime on neondb.');
  process.exit(1);
}

const client = new pg.Client({
  connectionString,
  connectionTimeoutMillis: 10000,
  ssl: { rejectUnauthorized: true }
});

try {
  await client.connect();
  await client.query('BEGIN READ ONLY');

  const identityResult = await client.query(`
    SELECT current_user AS current_user,
      session_user AS session_user,
      current_database() AS current_database,
      current_schema() AS current_schema,
      current_setting('search_path') AS search_path,
      inet_server_addr()::text AS server_address,
      pg_size_pretty(pg_database_size(current_database())) AS database_size,
      current_setting('row_security') AS row_security,
      r.rolcanlogin, r.rolsuper, r.rolcreatedb, r.rolcreaterole,
      r.rolreplication, r.rolbypassrls, r.rolinherit
    FROM pg_roles r
    WHERE r.rolname = current_user
  `);
  const identity = identityResult.rows[0];
  if (!identity) throw new Error('Connected role was not found in pg_roles.');

  const catalogResult = await client.query(`
    SELECT
      (SELECT count(*)::int FROM pg_catalog.pg_tables
        WHERE schemaname = 'public') AS public_table_count,
      (SELECT count(*)::int FROM pg_catalog.pg_tables
        WHERE schemaname NOT IN ('pg_catalog', 'information_schema')) AS application_table_count
  `);

  const requiredTableResult = await client.query(`
    SELECT expected.table_name,
      (actual.oid IS NOT NULL) AS exists,
      CASE WHEN actual.oid IS NULL THEN false
        ELSE has_table_privilege(current_user, actual.oid, 'SELECT') END AS can_select,
      CASE WHEN actual.oid IS NULL THEN false
        ELSE has_table_privilege(current_user, actual.oid, 'INSERT') END AS can_insert,
      CASE WHEN actual.oid IS NULL THEN false
        ELSE has_table_privilege(current_user, actual.oid, 'UPDATE') END AS can_update,
      CASE WHEN actual.oid IS NULL THEN false
        ELSE has_table_privilege(current_user, actual.oid, 'DELETE') END AS can_delete
    FROM (VALUES
      ('user'), ('session'), ('account'), ('verification'), ('twoFactor'),
      ('organization'), ('member'), ('invitation'), ('rateLimit'), ('error_events')
    ) AS expected(table_name)
    LEFT JOIN pg_class actual
      ON actual.relnamespace = 'public'::regnamespace
      AND actual.relname = expected.table_name
      AND actual.relkind IN ('r', 'p')
    ORDER BY expected.table_name
  `);

  const catalog = catalogResult.rows[0];
  const requiredTables = requiredTableResult.rows;
  const authTables = requiredTables.filter(row => row.table_name !== 'error_events');
  const authTablesPresent = authTables.every(row => row.exists);
  const authTablesReadableAndWritable = authTables.every(row =>
    row.can_select && row.can_insert && row.can_update && row.can_delete);

  const membershipResult = await client.query(`
    SELECT parent.rolname AS granted_role,
      parent.rolsuper, parent.rolbypassrls, parent.rolcreatedb,
      parent.rolcreaterole, parent.rolreplication
    FROM pg_auth_members m
    JOIN pg_roles parent ON parent.oid = m.roleid
    JOIN pg_roles member ON member.oid = m.member
    WHERE member.rolname = current_user
    ORDER BY parent.rolname
  `);

  const inheritedPrivilegedResult = await client.query(`
    SELECT privileged.rolname, privileged.rolsuper, privileged.rolbypassrls,
      privileged.rolcreatedb, privileged.rolcreaterole, privileged.rolreplication
    FROM pg_roles privileged
    WHERE (privileged.rolsuper OR privileged.rolbypassrls
      OR privileged.rolcreatedb OR privileged.rolcreaterole
      OR privileged.rolreplication)
      AND pg_has_role(current_user, privileged.oid, 'MEMBER')
    ORDER BY privileged.rolname
  `);

  const schemaResult = await client.query(`
    SELECT has_schema_privilege(current_user, 'public', 'USAGE') AS can_use_schema,
      has_schema_privilege(current_user, 'public', 'CREATE') AS can_create_objects
  `);

  const ownedResult = await client.query(`
    SELECT count(*)::int AS tables_owned
    FROM pg_tables
    WHERE schemaname = 'public' AND tableowner = current_user
  `);

  const tablePrivilegeResult = await client.query(`
    SELECT count(*)::int AS table_count,
      count(*) FILTER (WHERE has_table_privilege(current_user,
        format('%I.%I', schemaname, tablename), 'SELECT'))::int AS select_count,
      count(*) FILTER (WHERE has_table_privilege(current_user,
        format('%I.%I', schemaname, tablename), 'INSERT'))::int AS insert_count,
      count(*) FILTER (WHERE has_table_privilege(current_user,
        format('%I.%I', schemaname, tablename), 'UPDATE'))::int AS update_count,
      count(*) FILTER (WHERE has_table_privilege(current_user,
        format('%I.%I', schemaname, tablename), 'DELETE'))::int AS delete_count
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename <> 'schema_migrations'
  `);

  const migrationTablePrivilegeResult = await client.query(`
    SELECT EXISTS (
      SELECT 1
      FROM pg_tables t
      WHERE t.schemaname = 'public'
        AND t.tablename = 'schema_migrations'
        AND (
          has_table_privilege(current_user, 'public.schema_migrations', 'SELECT')
          OR has_table_privilege(current_user, 'public.schema_migrations', 'INSERT')
          OR has_table_privilege(current_user, 'public.schema_migrations', 'UPDATE')
          OR has_table_privilege(current_user, 'public.schema_migrations', 'DELETE')
          OR has_table_privilege(current_user, 'public.schema_migrations', 'TRUNCATE')
          OR has_table_privilege(current_user, 'public.schema_migrations', 'REFERENCES')
          OR has_table_privilege(current_user, 'public.schema_migrations', 'TRIGGER')
        )
    ) AS has_runtime_access
  `);

  const identitySafe = identity.current_user === expectedRole
    && identity.session_user === expectedRole
    && identity.current_database === expectedDatabase
    && identity.row_security === 'on'
    && identity.rolcanlogin
    && !identity.rolsuper
    && !identity.rolcreatedb
    && !identity.rolcreaterole
    && !identity.rolreplication
    && !identity.rolbypassrls
    && !identity.rolinherit;

  const schema = schemaResult.rows[0];
  const owned = ownedResult.rows[0];
  const privileges = tablePrivilegeResult.rows[0];
  const tablesAccessible = Number(privileges.table_count) > 0
    && ['select_count', 'insert_count', 'update_count', 'delete_count']
      .every(key => Number(privileges[key]) === Number(privileges.table_count));
  const migrationTableHasRuntimeAccess = migrationTablePrivilegeResult.rows[0].has_runtime_access;

  const report = {
    identity,
    database_catalog: {
      public_table_count: Number(catalog.public_table_count),
      application_table_count: Number(catalog.application_table_count),
      required_tables: requiredTables
    },
    direct_role_memberships: membershipResult.rows,
    inherited_privileged_memberships: inheritedPrivilegedResult.rows,
    schema,
    tables_owned_by_runtime_role: owned.tables_owned,
    public_table_privileges: privileges,
    schema_migrations_runtime_access: migrationTableHasRuntimeAccess,
    checks: {
      expected_login_and_database: identitySafe,
      no_direct_role_memberships: membershipResult.rows.length === 0,
      no_inherited_privileged_memberships: inheritedPrivilegedResult.rows.length === 0,
      schema_usage_without_create: schema.can_use_schema && !schema.can_create_objects,
      runtime_owns_no_public_tables: Number(owned.tables_owned) === 0,
      schema_migrations_not_accessible_to_runtime: !migrationTableHasRuntimeAccess,
      crud_grants_cover_all_application_tables: tablesAccessible,
      better_auth_tables_present: authTablesPresent,
      better_auth_tables_have_crud_privileges: authTablesReadableAndWritable
    }
  };

  console.log(JSON.stringify(report, null, 2));
  await client.query('COMMIT');

  if (Object.values(report.checks).some(value => value !== true)) {
    console.error('Runtime database login verification FAILED.');
    process.exitCode = 1;
  } else {
    console.log('Runtime database login verification PASSED.');
  }
} catch (error) {
  try { await client.query('ROLLBACK'); } catch {}
  console.error('Runtime database login verification failed:', String(error?.message || error).slice(0, 300));
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
