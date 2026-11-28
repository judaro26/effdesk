# Production database security audit

The Production database security audit GitHub Actions workflow is manually triggered and read-only. It checks the connected role's superuser and BYPASSRLS attributes (including membership in privileged roles), then audits every public table with an org_id column for forced RLS and effective tenant policy coverage.

## One-time setup

1. In the Netlify production site's environment variables, identify the exact pooled DATABASE_URL used by the running application. This is the runtime role we need to verify—not a separate audit login.
2. In GitHub repository Actions secrets, add PRODUCTION_RUNTIME_DATABASE_URL with that exact value. This stores a production database credential in GitHub Actions, so restrict repository access and do not expose it to untrusted workflows or pull-request code.
3. Run Actions → Production database security audit → Run workflow, and explicitly check confirm_production.

The script issues only hard-coded PostgreSQL catalog/metadata SELECT statements inside a READ ONLY transaction. It does not read customer rows, and it refuses staging/test/dev database names. If you do not want the production runtime credential stored in GitHub, do not add the secret; we can design a separate verification path, but a separate audit role cannot prove the actual runtime role's privileges.

The script independently refuses URLs that are not credentialed pooled Neon URLs or whose database name resembles staging, test, development, or sandbox. It opens a PostgreSQL READ ONLY transaction and does not run migrations, alter roles, change policies, or read customer rows.

## Interpreting results

- role_bypass_protection: PASS means neither the login/current role nor a role membership can bypass RLS or act as a superuser.
- protected means forced RLS and tenant-aware policies cover all SQL commands.
- documented_exception means an intentionally cross-tenant resolver/control-plane table, with its rationale listed in the report.
- unapproved_gap means an unapproved table/policy gap; the workflow fails.

A passing result is a metadata/configuration audit, not a penetration test or proof of full application-level authorization. Review every documented exception and separately validate tenant access paths in the application.
