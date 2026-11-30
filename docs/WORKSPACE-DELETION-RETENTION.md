# Workspace deletion and retention lifecycle

## Customer-initiated workspace deletion

A verified workspace owner can request deletion by entering the exact workspace slug. A request starts a **30-day grace period**. Any workspace owner can cancel during that period. Once processing begins, cancellation is no longer possible.

A paid Paddle subscription must already be cancelled before a deletion request is accepted. EffDesk does not silently abandon an active recurring subscription. User accounts remain intact; only the selected workspace and its tenant data are deleted. If a person belongs to other workspaces, those workspaces and memberships remain intact.

## Deletion execution

The scheduled background worker processes due requests. It first clears stale Better Auth active-workspace pointers and deletes the organization row in a database transaction. Tenant records with cascading organization foreign keys are removed by PostgreSQL. It then deletes every Netlify Blobs object under the exact `<organization-id>/` prefix, covering ticket attachments, chat attachments and help-center images in the shared store. If blob cleanup fails after the database deletion, the durable request remains retryable and the next run continues deleting that prefix even though the organization row is already gone.

Blob deletion is idempotent. If the database deletion fails, blob cleanup is not started and the organization remains intact. If blob cleanup fails after the database transaction commits, the workspace is already deleted from the live database and the request is marked failed with a bounded diagnostic; the worker retries the remaining prefix on a later run. The request ledger intentionally has no organization foreign key so the minimal completion/cancellation record survives the tenant cascade.

## Backups and limits

Deletion from the live database and Netlify Blobs store does **not** immediately erase historical encrypted R2 backups or Neon point-in-time recovery data. Those copies expire according to the retention settings actually configured with the providers. The backup runbook currently recommends considering a 30-day R2 lifecycle policy but does not prove that one is configured. Do not promise a fixed backup-erasure deadline until R2 lifecycle and Neon retention settings have been checked in the live provider consoles.

This workflow does not delete the user's global Better Auth account, remove records from other workspaces, revoke customer-owned tokens at third-party providers, delete customer-managed external systems, or alter offline copies. Owners should disconnect integrations and revoke provider-side credentials before the deletion date. Provider-side subscription cancellation is a prerequisite.

## API

The owner-only endpoint is `/api/account-deletion`: `GET ?orgId=...` returns status, `POST` with `{ orgId, confirmSlug }` requests deletion, and `DELETE` with `{ orgId }` cancels a pending request. The endpoint requires a verified Better Auth session and same-origin mutation requests. The first implementation exposes the backend workflow; a customer-facing settings screen is tracked separately.

## Operational verification

- Monitor deletion requests in `account_deletion_requests`; investigate any `failed` status.
- A `completed` status means live tenant rows and workspace-prefixed Netlify Blobs objects were deleted. It does not mean historical backups have expired.
- Periodically verify the R2 lifecycle rule, Neon retention configuration, and restore/expiry behavior.
- Counsel must approve customer-facing deletion and backup-retention language separately.
