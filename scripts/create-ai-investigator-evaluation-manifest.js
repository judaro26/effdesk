// Builds a reproducibility manifest from local evaluation and environment JSON files.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { buildInvestigatorEvaluationManifest } from './ai-investigator-evaluation-manifest.js';

async function readJson(path) {
  const raw = await readFile(path, 'utf8');
  return JSON.parse(raw);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [reportPath, environmentPath, outputPath] = process.argv.slice(2);
  if (!reportPath || !environmentPath || !outputPath) {
    console.error('Usage: node scripts/create-ai-investigator-evaluation-manifest.js <evaluation-report.json> <environment.json> <manifest-output.json>');
    process.exitCode = 1;
  } else {
    try {
      const [report, environment] = await Promise.all([readJson(reportPath), readJson(environmentPath)]);
      const result = buildInvestigatorEvaluationManifest(report, environment);
      if (!result.ok) throw new Error(result.error);
      await writeFile(outputPath, JSON.stringify(result.manifest, null, 2) + '\n', { flag: 'wx' });
      console.log(JSON.stringify({ ok: true, evaluationId: result.manifest.evaluationId, outputPath }, null, 2));
    } catch (error) {
      console.error('Unable to create Investigator evaluation manifest: ' + (error?.message || 'Unknown error'));
      process.exitCode = 1;
    }
  }
}
