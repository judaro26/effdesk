// Creates a local immutable artifact record from a report, manifest, and registry.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { buildInvestigatorEvaluationArtifact } from './ai-investigator-evaluation-artifacts.js';
async function readJson(path) { try { return JSON.parse(await readFile(path, 'utf8')); } catch { throw new Error('Unable to read valid JSON: ' + path); } }
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [reportPath, manifestPath, registryPath, outputPath] = process.argv.slice(2);
  if (!reportPath || !manifestPath || !registryPath || !outputPath) {
    console.error('Usage: node scripts/create-ai-investigator-evaluation-artifact.js <report.json> <manifest.json> <registry.json> <artifact-output.json>');
    process.exitCode = 1;
  } else {
    try {
      const [report, manifest, registry] = await Promise.all([readJson(reportPath), readJson(manifestPath), readJson(registryPath)]);
      const result = buildInvestigatorEvaluationArtifact(report, manifest, registry);
      if (!result.ok) throw new Error(result.error);
      const output = { ...result.artifact, proposedRegistryUpdates: result.proposedRegistryUpdates };
      await writeFile(outputPath, JSON.stringify(output, null, 2) + '\n', { flag: 'wx' });
      console.log(JSON.stringify({ ok: true, evaluationId: output.evaluationId, outputPath, modelCount: output.models.length, decision: output.decision }, null, 2));
    } catch (error) {
      console.error('Unable to create Investigator evaluation artifact: ' + (error?.message || 'Unknown error'));
      process.exitCode = 1;
    }
  }
}
