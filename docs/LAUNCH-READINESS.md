# EffDesk launch-readiness program

This is the release gate and evidence ledger for the production launch-readiness work. It continues the previously agreed seven-phase plan. Work is staging-first, split into small reviewable pull requests, and must not use production customer data for tests or load generation.

## Release rules

- Use the dedicated Neon staging project and staging Netlify site for functional acceptance, destructive drills, and all load tests.
- Never run load or stress tests against production.
- Use synthetic tenants, agents, tickets, and conversations only.
- Do not mark a phase Passed from a unit test alone when the phase requires a deployed staging or production configuration check.
- Record the commit, workflow run, test profile, target environment, date, result, and any caveats for every acceptance run.
- Production changes and PR merges remain subject to explicit owner approval.
- A green deploy or CI run is not, by itself, launch acceptance.

Status meanings: **Passed** = evidence exists for the stated scope; **In progress** = partial evidence or follow-up remains; **Not started** = no adequate evidence yet; **Blocked** = a known issue prevents acceptance.

## Current evidence ledger

| Phase | Status | Existing evidence | Remaining release work |
|---|---|---|---|
| 1. Security and tenant isolation | In progress | Prior production runtime smoke test passed with the restricted runtime role (no BYPASSRLS); tenant-isolation audit reported zero gaps. PR #232 and the staging role audit PR #233 are merged. Security regression workflow includes effective RLS policy checks, API authorization, attachments, chat, Help Center, exports, and role tests. | Re-run the security regression suite on the release candidate. Re-run the read-only production database security audit and staging DB-role audit; inspect documented RLS exceptions and confirm the active runtime role and role memberships. Validate cross-tenant access through representative application paths. |
| 2. Backup and recovery | In progress | Encrypted off-site PostgreSQL and Netlify Blobs backups are configured. A previous isolated restore drill restored a database snapshot and attachment objects; the scheduled encrypted-backup workflow has previously succeeded. | Verify a fresh backup and checksum, then complete a fresh isolated restore using a separate Neon recovery database and Netlify recovery site. Record recovery duration, data checks, and any manual steps. Confirm retention and offline age-key custody. |
| 3. Performance and multi-tenant scalability | In progress | Staging load workflows support smoke, standard, and stress profiles; read-only, mixed-chat, tenant-fairness, and three-instance chat workloads exist. Prior standard benchmark: about 29.1 requests/sec and p95 344 ms. A previous multi-instance chat run had zero failures, but one runner showed materially higher visitor latency (p95 up to about 910 ms) and SQL p95 around 60 ms versus about 25–32 ms on the other runners. | Repeat comparable staging runs. Investigate pool acquisition waits, connection lease duration, Neon compute/network variability, and runner-region effects before raising concurrency. Capture p50/p95/p99, error rate, throughput, pool pressure, and SQL fingerprints. Do not infer production capacity from staging alone. |
| 4. Billing and entitlements | In progress | Free plan ticket cap and seat limits are implemented; server-side enforcement and usage reporting have dedicated tests. Paid plans and lifetime licenses have separate entitlement behavior. | Re-run ticket-cap concurrency, seat-limit, plan-change, entitlement-cache invalidation, webhook, and upgrade/downgrade scenarios. Confirm customer-visible messaging and that existing paid/lifetime entitlements are unaffected. Resolve or explicitly classify any environment-related CI failures. |
| 5. End-to-end workflows and responsive UI | In progress | The repository has broad Node/jsdom feature tests and a real-browser mobile layout check at 390px covering desk, Help Center, and marketing pages. Recent visual refresh PRs cover the agent workspace, dashboard, chat, Help Center, Contacts/Companies, workspace management, and Reports. | Run the complete test suite on the release candidate. Exercise deployed staging flows with real test accounts: sign-in, ticket create/reply/note/assign/solve/close, attachments, chat visitor-to-agent round trip, Help Center request and tracking, contacts/companies, integrations, reports/CSV, admin settings, and billing. Check desktop, tablet, phone, empty/error/loading states, and non-classic themes. |
| 6. Accessibility and operational readiness | In progress | Refreshed UI styles include keyboard focus and reduced-motion treatment in several areas. Performance telemetry, Grafana ingestion, encrypted backups, and incident/monitoring documentation exist. | Complete a formal keyboard-only, focus-order, contrast, screen-reader, and reduced-motion audit. Verify alerts, dashboards, log redaction, incident response, rollback ownership, backup alerts, and support escalation. Add automated accessibility checks where the existing browser harness can support them reliably. |
| 7. Final staging acceptance | Not started | A dedicated staging environment, synthetic workspaces, seeded fixtures, and guarded manual workflows exist. | Run the final release-candidate checklist after phases 1–6 are accepted. Record build SHA, staging deploy identity, workflow links, test accounts/tenant fixtures (no credentials), outstanding risks, and owner sign-off. Only then prepare the production rollout and post-deploy smoke plan. |

## Known regression watchlist

These are items to explicitly recheck; do not assume they are resolved merely because unrelated PRs merged:

- A browser alert previously reported `TypeError: Failed to fetch` on `/agent/10003/tickets`; the cause was still unresolved in the prior development discussion.
- Agent ticket filters had previously reset when returning to a view, and the right-column Linear/Jira create-issue action had scrolled the column unexpectedly. Recheck saved filters and right-column scroll position.
- Ticket close/navigation, global opened/unopened state, and activity history should be included in the ticket workflow acceptance run.
- Linear/Jira issue creation, OAuth callback behavior, and tenant-scoped integration connections should be checked with staging test connections.

## Test inventory and execution

The repository's `npm test` script runs every `scripts/test-*.js` file sequentially. The security workflow runs a targeted security suite against ephemeral PostgreSQL 17. Existing dedicated staging workflows include:

- **Staging multi-tenant load test** — read-only, mixed chat, tenant fairness, and three-instance chat; smoke before standard or stress.
- **Staging HTTP Live Chat benchmark** — deployed staging public widget configuration and visitor polling.
- **Staging multi-instance chat** — independent application instances sharing only the synthetic staging database.
- **Staging DB role audit** — verifies the staging application role is not privileged.
- **Production DB security audit** — read-only metadata audit of the configured production runtime role; not a penetration test.
- **Encrypted off-site backups** and isolated restore drills.

Before each manual workflow run, confirm its target, profile, and safety gate. For any workflow requiring a staging database, verify the configured secret still points to the dedicated staging project. Never copy secrets into logs, PRs, test reports, or this document.

## Acceptance record

Append a dated entry after each meaningful run:

| Date (UTC) | Phase | Commit SHA | Environment / profile | Workflow or evidence | Result and caveats |
|---|---|---|---|---|---|
| 2026-12-04 | Baseline created | 0bb86d5600935a04a259a83dfc3406f1f01aa935 | Documentation review | Repository test inventory and prior launch-readiness context | Baseline only; no new tests executed by this documentation change. |

## Immediate next actions

1. Establish a clean baseline on current `main`: review latest Actions results and run the complete repository test suite.
2. Re-run staging DB-role and tenant-isolation checks, then record their exact workflow evidence.
3. Repeat staging performance smoke runs, including multi-instance chat; investigate the prior runner-3 latency outlier before standard/stress escalation.
4. Proceed through backup restore, billing, deployed workflow, accessibility, and final acceptance gates in that order.
