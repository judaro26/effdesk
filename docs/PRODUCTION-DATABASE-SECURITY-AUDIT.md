# Production database security audit

The Production database security audit GitHub Actions workflow is manually triggered and read-only. It checks the named production runtime role's superuser and BYPASSRLS attributes (including membership in privileged roles), then audits every public table with an org_id column for forced RLS and effective tenant policy coverage.

## One-time setup

1. In Neon, create a dedicated, non-privileged audit login for the production database. It must not be a superuser, have BYPASSRLS, or be a member of a privileged role.
2. Grant the audit login CONNECT to the production database. The audit reads PostgreSQL role/catalog and RLS policy metadata only; it does not need SELECT access to customer tables.
3. Create a pooled connection string for that audit login, with SSL enabled.
4. In GitHub repository Actions secrets, add PRODUCTION_AUDIT_DATABASE_URL with the audit login's pooled connection string. This avoids storing the powerful production runtime credential in GitHub.
5. Find the username portion of the Netlify production site's DATABASE_URL. This is the runtime role to inspect.
6. Run Actions → Production database security audit → Run workflow, enter that exact role name in runtime_role, and explicitly check confirm_production.

The script refuses non-Neon/non-pooled URLs and database names resembling staging, test, development, or sandbox. It opens a PostgreSQL READ ONLY transaction and does not run migrations, alter roles, change policies, or read customer rows. It checks the named runtime role's direct superuser/BYPASSRLS flags and its membership in privileged roles, as well as ensuring the audit connection itself is not privileged.

If the audit login cannot read PostgreSQL role or policy metadata in your Neon configuration, the workflow will fail closed; do not grant it customer-table access to work around that without reviewing the required permissions first.

## Interpreting results

- role_bypass_protection: PASS means the named production runtime role has neither superuser nor BYPASSRLS and is not a member of a privileged role; the audit login is also non-privileged.
- protected means forced RLS and tenant-aware policies cover all SQL commands.
- documented_exception means an intentionally cross-tenant resolver/control-plane table, with its rationale listed in the report.
- unapproved_gap means an unapproved table/policy gap; the workflow fails.

A passing result is a metadata/configuration audit, not a penetration test or proof of full application-level authorization. Review every documented exception and separately validate tenant access paths in the application.

## Runtime schema-visibility diagnostic

The separate **Production runtime database login verification** workflow connects using
`PRODUCTION_RUNTIME_DATABASE_URL` and validates the live runtime login directly.
That secret must use the same Neon hostname, database, and runtime role configured in the
production Netlify `DATABASE_URL`; it may use either the direct or pooled endpoint, but it
must never contain the audit credential. Do not change the production endpoint merely to
satisfy this verifier. For serverless runtime traffic, a pooled endpoint is generally
preferable when the application is configured and tested to use it.

The verifier accepts direct and pooled Neon endpoints, while still rejecting non-Neon hosts,
non-production-looking database targets, and credentials other than `effdesk_runtime`.
It reports the connected database, session role, server address, search path,
database size, public/application table counts, and existence plus effective CRUD
privileges for the Better Auth tables (`user`, `session`, `account`,
`verification`, `twoFactor`, `organization`, `member`, `invitation`,
`rateLimit`) and `error_events`.

This diagnostic is read-only and uses a `BEGIN READ ONLY` transaction. It does not
run migrations, create objects, grant privileges, or inspect customer rows. A failed
schema check should be investigated against the reported database identity and catalog
results before any production change. Do not use `npx auth migrate` as a diagnostic.

