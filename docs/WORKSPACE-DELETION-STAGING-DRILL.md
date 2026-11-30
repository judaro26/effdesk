# Staging drill: owner-requested workspace deletion

This runbook verifies the owner-facing deletion workflow added alongside the backend lifecycle. **Run this only against the dedicated EffDesk staging Netlify site and the dedicated `effdesk_staging` Neon database. Never use a production workspace or production credentials.**

The application enforces a 30-day grace period. The staging drill may shorten the due time for one disposable test request, but only after independently verifying the staging database identity.

## Preconditions

- [ ] PR containing the owner-facing workspace deletion UI is deployed to the staging Netlify site.
- [ ] The staging site's `DATABASE_URL` points to the dedicated `effdesk_staging` Neon database, not production.
- [ ] The staging site's Netlify Blobs store is isolated from production. Confirm the configured site/store identity in Netlify before continuing.
- [ ] The staging database migration includes `085_tenant_data_deletion.sql`.
- [ ] You have a disposable staging owner account and can create a temporary workspace.
- [ ] No production R2 bucket, Neon project, production site, or real customer data is involved.

If any environment identity is ambiguous, stop. Do not proceed based on a variable name alone; verify the actual database host/database name and Netlify site/store in their provider consoles.

## Drill A — authorization, confirmation and cancellation

1. Create a temporary workspace with a unique slug, for example `deletion-drill-YYYYMMDD`, in staging only.
2. Add a second staging user as a non-owner member.
3. As the non-owner, confirm that the Workspace deletion setting is not exposed. If you call the endpoint directly, it must reject status reads and mutations.
4. As the owner, open **Manage → Data and compliance → Workspace deletion**.
5. Confirm that no active deletion request is shown.
6. Enter an incorrect slug and verify the UI refuses to submit.
7. Enter the exact slug and schedule deletion. Confirm the request status is `requested` and the scheduled date is approximately 30 days in the future.
8. Refresh the page and verify the request remains visible.
9. Cancel the request during the grace period. Confirm the status becomes `cancelled`.
10. Verify the temporary workspace and its test records still exist.

## Drill B — live-data deletion and blob cleanup

Only proceed after Drill A passes. Use a **new disposable workspace** so the cancellation test and deletion test remain independent.

1. Create synthetic records in the disposable workspace: a ticket and messages, a contact, a help-center article, and at least one uploaded attachment or image if the staging widget/store supports it.
2. Record the exact workspace ID, slug, deletion-request ID, and the expected workspace-prefixed blob keys. Do not copy customer data.
3. As the workspace owner, request deletion and verify the 30-day schedule.
4. Reconfirm the staging DB identity immediately before any manual due-time adjustment. In the staging database only, use the exact deletion-request UUID to move this one request's `scheduled_for` into the past. Do not update by slug, status alone, or broad predicates. Keep the original timestamp in the drill notes.
5. Allow the staging scheduled worker to process the due request. Do not invoke an undocumented production endpoint or run the worker against a production environment.
6. Verify the ledger row reaches `completed`, the organization row is gone, and the workspace-prefixed Netlify Blobs objects are gone.
7. Verify an unrelated staging workspace, its member, tickets and blobs remain intact.
8. Verify the owner’s global sign-in account remains intact and can still access other workspaces.
9. Verify the UI/API no longer allows access to the deleted workspace. The durable deletion ledger is platform control-plane metadata; it is not a customer-facing workspace record.

## Failure and retry checks

- For a controlled object-store failure, use an isolated test store or a test-only failure injection already supported by the staging harness. Do not damage shared staging credentials or production storage.
- Confirm a post-database blob-cleanup failure is recorded as `failed` and is retried by a later worker run.
- Confirm database deletion failure leaves the organization and blobs untouched.
- Capture the worker summary and the request ledger status for the drill record. Do not include secrets, raw connection strings, or customer PII.

## Exit criteria

- [ ] Owner-only UI and endpoint authorization verified.
- [ ] Exact-slug confirmation verified.
- [ ] 30-day grace period and cancellation verified.
- [ ] Disposable workspace rows and prefixed blobs removed.
- [ ] Unrelated workspace, user account and data remain intact.
- [ ] Failure/retry behavior verified or explicitly recorded as not yet exercised.
- [ ] Staging database and blob-store identities recorded without secrets.
- [ ] Backup retention settings checked separately in Neon and R2; live deletion is not evidence that historical backups have expired.

A successful drill proves the tested staging configuration and tested data paths only. It does not establish a production backup-erasure deadline, legal approval, or a guarantee that every third-party integration has revoked its own credentials.
