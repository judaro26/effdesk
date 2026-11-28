# Production runtime role: migration table isolation

The `effdesk_runtime` login is for application traffic, not schema changes. Production builds apply migrations using the dedicated `DATABASE_MIGRATION_URL`; `scripts/migrate-on-build.js` deliberately does not fall back to `DATABASE_URL`.

## Safe rollout

1. Confirm the production Netlify `DATABASE_MIGRATION_URL` points to the intended migration-capable Neon role and that the latest production build/migration completed successfully.
2. Confirm the production runtime login verification workflow is green before changing grants.
3. In the production Neon SQL Editor, connected as the database owner/administrator (not `effdesk_runtime`), inspect current grants:

   ```sql
   SELECT grantee, privilege_type
   FROM information_schema.role_table_grants
   WHERE table_schema = 'public'
     AND table_name = 'schema_migrations'
   ORDER BY grantee, privilege_type;
   ```

4. If the result shows grants to `effdesk_runtime`, revoke only those direct grants:

   ```sql
   REVOKE ALL PRIVILEGES ON TABLE public.schema_migrations FROM effdesk_runtime;
   ```

   Do not change ownership or grants for the migration role. If access remains through `PUBLIC` or another role, stop and review that grant path rather than broadening the revocation.
5. Re-run **Production runtime database login verification** with `confirm_production` enabled. It must report `schema_migrations_not_accessible_to_runtime: true` and pass all other checks.
6. Smoke-test normal application traffic and confirm the next production build can still apply migrations using `DATABASE_MIGRATION_URL`.

## Scope and rollback

This is a narrowly scoped runtime privilege reduction. It does not change application code paths, table ownership, RLS policies, or migration-role permissions. Do not revoke access from `neondb_owner` or the configured migration role.

If the verifier or application smoke tests fail, inspect the exact grant path and restore only the necessary grant to `effdesk_runtime` while investigating:

```sql
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.schema_migrations TO effdesk_runtime;
```

Restoring that grant is a temporary rollback, not the desired steady state. Keep production `DATABASE_URL` and `DATABASE_MIGRATION_URL` separate.
