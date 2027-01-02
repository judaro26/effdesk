# EffDesk Autonomous Engineering

## Purpose

EffDesk Autonomous Engineering is an internal, staged system for detecting platform regressions, investigating evidence, proposing code changes, and validating fixes. Its long-term goal is to reduce the manual work required to maintain and improve EffDesk without granting an AI agent unrestricted production access.

This program is separate from customer-facing EffDesk Intelligence.

## Current release: Sentinel 1.0

Sentinel is deterministic monitoring only. It does not invoke an AI model.

### Schedule

- GitHub Actions runs Sentinel every six hours, with a 12-hour lookback window so delayed scheduled runs are covered.
- A separate Sentinel Watchdog workflow checks the Sentinel schedule hourly at minute 47, 30 minutes after the normal :17 schedule. It reports a failed latest scheduled run immediately, a run still active for more than 45 minutes, or a successful run older than 6.5 hours.
- A manual run is available through GitHub Actions workflow dispatch and defaults to dry-run mode. Turn off the `dry_run` input only when intentionally creating public report issues.
- Runs are limited to the repository's `main` branch.
- The workflow has a five-minute timeout and does not install application dependencies.

### Signal sources

Sentinel reads GitHub Actions workflow-run metadata for `main`, GitHub commit-status metadata for the current `main` commit, commit-status metadata for up to 25 most recently updated open pull requests, and the public application liveness endpoint. It considers completed workflow runs with these conclusions:

- `failure`
- `timed_out`
- `startup_failure`
- `action_required`

Cancelled, skipped, successful, in-progress, stale-window, non-main-branch, and Sentinel's own runs are ignored. For deployment health, it considers only failed/error commit statuses whose context begins with `netlify/`, whose target is a canonical Netlify deployment-details URL, and whose timestamp is inside the lookback window. It checks the main commit and the head commits of up to 25 open pull requests. Query strings and fragments are removed from deployment links.

Workflow findings contain only workflow ID/name, run ID/URL, event, conclusion, completion time, branch, and commit SHA. Deployment findings contain only the Netlify status context, state, timestamp, commit SHA, optional open pull-request number, and a validated deployment-details URL. It does not download workflow logs or deploy logs, inspect repository diffs, read build artifacts, or access Netlify environment variables. The fixed public liveness probe requires HTTP 200 and the exact EffDesk service-health response, reports network errors and unexpected responses, and flags latency above five seconds. It uses a ten-second timeout, rejects redirects, and performs no database query.

### Deduplication and reporting

A workflow failure fingerprint is SHA-256 of the Sentinel version, workflow ID, commit SHA, and failure conclusion. A deployment fingerprint is SHA-256 of the Netlify status context, commit SHA, and failure state. An existing open issue containing the corresponding fingerprint suppresses another issue for the same signal.

A run creates at most three new GitHub issues. Additional findings are reported as deferred in the runner output and remain eligible for a later scheduled scan while within the lookback window.

Issue reports contain only public GitHub Actions or validated Netlify deployment-status metadata and a recommended human investigation checklist. They do not claim an AI diagnosis or root cause.

### Permissions and safety

The workflow has exactly these GitHub token permissions:

- `actions: read`
- `contents: read` (checkout only)
- `statuses: read` (GitHub commit-status metadata only)
- `pull-requests: read` (open PR numbers and head commit SHAs only)
- `issues: write` (deduplicated incident reports)

The workflow has no pull-request write, commit, contents-write, deployment, environment, package, or secret-read permissions. It cannot modify code, close issues, merge PRs, create deployments, or run migrations.

Additional hard limits are enforced in code:

- Monitoring branch is fixed to `main`.
- Lookback is bounded to 6–72 hours.
- New issue creation is bounded to 1–10 per run (default 3).
- API responses are size-limited and redirects are rejected.
- Only canonical `github.com/judaro26/effdesk/actions/runs/<id>` links are accepted.
- Dry-run mode is available for tests and manual verification.
- AI inference is hard-disabled in this version.

The repository is public. Sentinel issues and their linked workflow metadata are therefore public too. The issue body intentionally avoids log excerpts, customer information, tenant identifiers, secrets, and production data.

## Current scope and limitations

This release monitors GitHub Actions failures and Netlify deployment statuses exposed through GitHub commit statuses on `main` and up to 25 recently updated open pull requests. It does **not** query Netlify deploy logs or APIs, production application logs, Axiom, Grafana Cloud, Neon, customer tenants, or the production database. The liveness function is independent of context() and returns no deployment, tenant, or database details.

EffDesk already has structured, redacted application logging in `src/log.js` and aggregate Grafana OTLP export in `src/grafana-otlp.js`. Those are future signal sources, not part of this first monitor. A future adapter must use a dedicated read-only credential, strictly bounded aggregate queries, redaction, and explicit permission review. Do not add the production database URL or backup credentials to Sentinel.

The current monitor creates a report issue, not a code fix. Every diagnosis, change, PR merge, and deployment remains a human-controlled step.

### Sentinel Watchdog

The Watchdog is a separate GitHub Actions workflow from Sentinel. It reads only run metadata for `.github/workflows/effdesk-sentinel.yml` on `main`. It creates one deduplicated public issue when the latest scheduled run fails, remains active beyond 45 minutes, or no successful run has completed within 6.5 hours. The hourly workflow uses the job-scoped GitHub token with `actions: read`, `contents: read` for checkout, and `issues: write`; it has no workflow-write, deployment, production, database, or AI access. Manual runs default to dry-run mode. The Watchdog can detect failures or missed runs of the Sentinel workflow while GitHub Actions is operating, but it cannot detect a platform-wide GitHub Actions scheduling outage that also prevents the Watchdog from running. That stronger guarantee would require an external heartbeat monitor.

### Sentinel Investigator evidence packets

The first Autonomous Investigator milestone is a deterministic evidence-packet boundary, not an AI diagnosis. `src/sentinel-investigator.js` accepts already-normalized Sentinel signals and projects only a strict allowlist of public engineering metadata into bounded packets. It groups related signals by type, deduplicates by fingerprint, limits packet counts, and supplies investigation questions for a human reviewer or a future approved model.

Accepted signal types are GitHub Actions workflow failures, canonical Netlify deployment failures, canonical Netlify preview failures, and the fixed public application-liveness signal. URLs, commit SHAs, numeric identifiers, fingerprints, and status fields are validated before inclusion. Unknown signal types and unsafe URLs are rejected. The packet contains no workflow logs, source diffs, customer messages, tenant identifiers, database data, secrets, or deployment environment values.

This milestone does not call a model, construct a provider request, persist an investigation, create a PR, or perform remediation. Each packet explicitly records inference disabled, no customer data, no production/database access, no actions taken, and human approval required. The test suite covers signal validation, deduplication, type grouping, bounded output, and unsafe URL rejection.

### Sentinel Investigator deterministic diagnosis

The next milestone adds a deterministic correlation and hypothesis layer over the sanitized evidence packets. Workflow and Netlify deployment signals are grouped only when they share a validated commit SHA; application liveness signals remain separate because the current evidence does not provide a reliable commit association. Each incident includes stable identifiers and references back to packet/evidence indexes.

Hypotheses are deliberately cautious:
- A workflow and deployment failure on the same commit produces a moderate-confidence shared-change/build-pipeline hypothesis, not a confirmed root cause.
- Workflow-only or deployment-only incidents produce low-confidence hypotheses with explicit alternative explanations.
- Liveness failures produce a low-confidence process-availability hypothesis and explicitly do not imply database or tenant health.

Every hypothesis lists the missing evidence needed to assess it, such as failing job/step details, test output, deployment logs, and comparison with a successful run. The diagnosis summary exposes counts only to Sentinel's runner output; it does not create additional public issues or expose evidence contents in logs.

The diagnosis engine is deterministic and metadata-only. It does not call a model, retrieve logs, inspect source diffs, access customer or tenant data, persist investigation records, or perform remediation. It explicitly marks root cause unconfirmed, inference disabled, and human approval required.

### Sentinel Investigator job and step evidence

For each newly selected GitHub Actions workflow finding, Sentinel makes one additional read-only GitHub Actions jobs request, bounded to 100 jobs. `src/sentinel-job-evidence.js` projects at most 20 job summaries and 30 failed steps per failed job into an allowlisted structure containing job/step names, numeric IDs, status, and conclusion. It does not retrieve logs, annotations, command output, artifacts, source files, or environment values.

The deterministic classifier uses only failed step names to provide cautious categories such as test/quality-check, build, dependency/setup, or general job/runner failure. These are triage hints, not root-cause claims. If metadata is missing, the report explicitly marks it unavailable. Job and step details are included in the bounded human-review report, not in public Sentinel issue bodies.

The extra request is made only for workflow findings selected under the existing per-run issue cap. Redirects, timeouts, response-size limits, and GitHub API error handling remain enforced by the shared API client. The runner stops safely if the metadata request fails, before creating any report issues.

### Sentinel Investigator human review report

The human-review milestone adds `src/sentinel-investigator-review.js`, which renders the deterministic diagnosis as a bounded Markdown report. It includes incident references, correlation type, signal categories, confidence-labelled hypotheses, supporting packet/evidence references, validated source links, missing evidence, and an explicit reviewer decision boundary.

The report is generated from the same in-memory, sanitized evidence packets used by the diagnosis engine. It does not fetch additional data, persist reports, create a second issue, invoke a model, or add customer/tenant information. Only allowlisted GitHub Actions, canonical Netlify deployment, and fixed public liveness evidence can be rendered. The output is capped at 12,000 characters and the runner exposes it as a review artifact in its JSON result; it is not added to public issue bodies.

Every report labels hypotheses as unconfirmed, retains the diagnosis confidence levels, and states that human approval is required before any consequential action. This is a review aid, not an operational approval or root-cause attestation.

## Next gated capabilities

| Stage | Capability | Required gate |
|---|---|---|
| 1 | GitHub Actions Sentinel | Included in this release; deterministic only |
| 2 | Sanitized application-health signals | Public process-liveness probe included; aggregate telemetry still requires dedicated read-only credentials and a reviewed privacy contract |
| 3 | AI incident investigation | Evidence-packet boundary implemented; provider activation still requires separate approval, strict data minimization, budget cap, and no raw customer data |
| 4 | Feature/bug implementation | Explicit task approval, isolated branch/workspace, bounded file scope |
| 5 | Independent quality validation | Existing security suite, regression tests, preview checks, evidence report |
| 6 | Human-reviewed PR delivery | Agent may open a PR; owner reviews and merges |
| 7 | Carefully approved remediation | Separate runbooks, reversible actions, audit and rollback controls |

No later stage is activated by a successful Sentinel run. Each stage requires its own reviewed implementation and permissions.

## Cost controls for future AI stages

- Do not invoke AI when there is no new actionable finding.
- Deduplicate incidents before inference.
- Batch related failures into one investigation.
- Enforce per-run, daily, and monthly spending ceilings.
- Limit automated repair attempts and stop after repeated failures.
- Prefer deterministic tests and static analysis for routine checks.
- Keep AI provider credentials out of application runtime and production deployments.

## Testing

Run the deterministic monitor tests:

```sh
node scripts/test-sentinel.js
node scripts/test-sentinel-investigator.js
node scripts/test-sentinel-investigator-diagnosis.js
```

Tests use mocked GitHub API responses. They make no network calls, no model calls, and no database connections.

The scheduled workflow can also be run manually from GitHub Actions on `main`. Manual runs default to `dry_run=true`, so they create no issues unless the operator explicitly opts into report creation. Do not add external service or production credentials to the workflow.
