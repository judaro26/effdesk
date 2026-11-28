# Production database security audit

The Production database security audit GitHub Actions workflow is manually triggered and read-only. It checks the connected role's superuser and BYPASSRLS attributes (including membership in privileged roles), then audits every public table with an org_id column for forced RLS and effective tenant policy coverage.

## One-time setup

1. In Neon, create a dedicated audit login for the production database. Do not use the application owner or migration role.
2. Grant only the catalog visibility and metadata access needed to inspect PostgreSQL role attributes and RLS policy metadata. The workflow does not need customer-row access.
3. Create a pooled connection string for that audit login, with SSL enabled.
4. In GitHub repository Actions secrets, add PRODUCTION_DATABASE_AUDIT_URL. Never put this value in workflow inputs, logs, or commits.
5. Run Actions → Production database security audit → Run workflow, and explicitly check confirm_production.

The script independently refuses URLs that are not credentialed pooled Neon URLs or whose database name resembles staging, test, development, or sandbox. It opens a PostgreSQL READ ONLY transaction and does not run migrations, alter roles, change policies, or read customer rows.

## Interpreting results

- role_bypass_protection: PASS means neither the login/current role nor a role membership can bypass RLS or act as a superuser.
- protected means forced RLS and tenant-aware policies cover all SQL commands.
- documented_exception means an intentionally cross-tenant resolver/control-plane table, with its rationale listed in the report.
- unapproved_gap means an unapproved table/policy gap; the workflow fails.

A passing result is a metadata/configuration audit, not a penetration test or proof of full application-level authorization. Review every documented exception and separately validate tenant access paths in the application.
