// Strictly project GitHub Actions job/step metadata; never include logs or outputs.
const clean = (value, max = 100) => String(value ?? '')
  .replace(/[\u0000-\u001f\u007f]/g, ' ')
  .replace(/\s+/g, ' ').trim().slice(0, max);

const FAILURES = new Set(['failure', 'timed_out', 'startup_failure', 'action_required']);

export function normalizeSentinelJobEvidence(payload) {
  if (!payload || !Array.isArray(payload.jobs)) {
    return { ok: false, status: 'unavailable', jobs: [], failedSteps: [], classification: 'metadata_unavailable' };
  }
  const jobs = [];
  const failedSteps = [];
  for (const job of payload.jobs.slice(0, 20)) {
    if (!job || !Number.isSafeInteger(Number(job.id)) || Number(job.id) < 1 ||
        typeof job.name !== 'string' || !Array.isArray(job.steps)) continue;
    const jobName = clean(job.name, 100);
    const conclusion = clean(job.conclusion, 32).toLowerCase();
    const status = clean(job.status, 32).toLowerCase();
    jobs.push({ id: Number(job.id), name: jobName, conclusion, status });
    if (FAILURES.has(conclusion)) {
      for (const step of job.steps.slice(0, 30)) {
        if (!step || !Number.isInteger(Number(step.number)) || Number(step.number) < 1 ||
            typeof step.name !== 'string') continue;
        const stepConclusion = clean(step.conclusion, 32).toLowerCase();
        if (!FAILURES.has(stepConclusion)) continue;
        failedSteps.push({
          job: jobName,
          name: clean(step.name, 100),
          number: Number(step.number),
          conclusion: stepConclusion
        });
      }
    }
  }
  const failedJobs = jobs.filter(job => FAILURES.has(job.conclusion));
  const names = failedSteps.map(step => step.name).join(' ').toLowerCase();
  let classification = 'job_or_runner_failure';
  if (failedSteps.length && /test|spec|regression|lint|type.?check|coverage/.test(names)) classification = 'test_or_quality_check_failure';
  else if (failedSteps.length && /build|compile|bundle|package/.test(names)) classification = 'build_failure';
  else if (failedSteps.length && /install|setup|checkout|download/.test(names)) classification = 'dependency_or_setup_failure';
  else if (failedJobs.length && !failedSteps.length) classification = 'job_failure_without_failed_step_metadata';
  return {
    ok: true,
    status: 'available',
    jobs,
    failedJobs: failedJobs.map(job => ({ id: job.id, name: job.name, conclusion: job.conclusion })),
    failedSteps,
    classification
  };
}
