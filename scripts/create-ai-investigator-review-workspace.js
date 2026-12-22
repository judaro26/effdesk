// Creates a local review workspace from synthetic report, artifact, and registry JSON.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { buildInvestigatorHumanReviewWorkspace } from './ai-investigator-human-review.js';

async function readJson(path) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch { throw new Error('Unable to read valid JSON: ' + path); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [reportPath, artifactPath, registryPath, outputPath] = process.argv.slice(2);
  if (!reportPath || !artifactPath || !registryPath || !outputPath) {
    console.error('Usage: node scripts/create-ai-investigator-review-workspace.js <report.json> <artifact.json> <registry.json> <workspace-output.json>');
    process.exitCode = 1;
  } else {
    try {
      const [report, artifact, registry] = await Promise.all([readJson(reportPath), readJson(artifactPath), readJson(registryPath)]);
      const result = buildInvestigatorHumanReviewWorkspace(report, artifact, registry);
      if (!result.ok) throw new Error(result.error);
      await writeFile(outputPath, JSON.stringify(result.workspace, null, 2) + '\n', { flag: 'wx' });
      console.log(JSON.stringify({ ok: true, evaluationId: result.workspace.evaluationId, outputPath, modelCount: result.workspace.models.length, decision: 'human_review_required' }, null, 2));
    } catch (error) {
      console.error('Unable to create Investigator review workspace: ' + (error?.message || 'Unknown error'));
      process.exitCode = 1;
    }
  }
}
