// Platform product feedback: never shares tenant CSAT data or credentials with the browser.
const clean = (v, n) => String(v == null ? '' : v).replace(/\u0000/g, '').trim().slice(0, n);
export async function submitProductFeedback(pool, input, { env = process.env, actor, fetchFn = fetch } = {}) {
  const kind = clean(input.kind, 20), title = clean(input.title, 160), body = clean(input.body, 10000);
  if (!['bug', 'feature', 'idea'].includes(kind)) return { ok: false, status: 400, error: 'Choose a bug, feature request, or idea.' };
  if (title.length < 4 || body.length < 10) return { ok: false, status: 400, error: 'Add a title and at least 10 characters describing the feedback.' };
  const token = String(env.EFFDESK_FEEDBACK_GITHUB_TOKEN || '').trim();
  const repo = String(env.EFFDESK_FEEDBACK_GITHUB_REPO || 'judaro26/effdesk').trim();
  if (!token || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) return { ok: false, status: 503, error: 'Product feedback delivery is not configured. Ask a platform administrator to configure GitHub delivery.' };
  const labels = ({ bug: ['product-feedback', 'bug'], feature: ['product-feedback', 'enhancement'], idea: ['product-feedback', 'idea'] })[kind];
  const issueBody = ['**EffDesk product feedback**', '', '**Type:** ' + kind, '**Submitted by:** ' + clean(actor, 254), '', body, '', '_Submitted from the EffDesk platform admin console._'].join('\n');
  try {
    const response = await fetchFn('https://api.github.com/repos/' + repo + '/issues', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '[' + kind.toUpperCase() + '] ' + title, body: issueBody, labels })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !Number.isInteger(result.number) || !/^https:\/\/github\.com\//.test(result.html_url || '')) {
      const status = response.status === 401 || response.status === 403 ? 502 : 502;
      return { ok: false, status, error: 'GitHub did not accept the feedback (' + (response.status || 'network error') + '). Check the repository-scoped token permissions and repository setting, then try again.' };
    }
    await pool.query('insert into platform_feedback (kind, title, body, submitted_by, github_issue_number, github_issue_url) values ($1,$2,$3,$4,$5,$6)', [kind, title, body, clean(actor, 254), result.number, result.html_url]);
    return { ok: true, issueNumber: result.number, issueUrl: result.html_url };
  } catch {
    return { ok: false, status: 502, error: 'GitHub could not be reached. Your feedback was not submitted; please try again.' };
  }
}
