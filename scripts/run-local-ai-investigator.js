// Local-only EffDesk Investigator smoke test.
// Uses synthetic evidence and a loopback Ollama instance; never reads EffDesk data.
import { pathToFileURL } from 'node:url';
import { buildInvestigationMessages, parseInvestigationResponse } from '../src/ai/investigator-prompt.js';

export const LOCAL_OLLAMA_ENDPOINT = 'http://127.0.0.1:11434/api/chat';
const MAX_MODEL_RESPONSE_BYTES = 32768;
const REQUEST_TIMEOUT_MS = 120000;

export const SYNTHETIC_INVESTIGATION_CONTEXT = Object.freeze({
  ticket: Object.freeze({
    evidenceId: 'ticket:4201',
    number: 4201,
    subject: 'Example: customer cannot export a report',
    status: 'open',
    priority: 'normal',
    channel: 'email',
    type: 'incident',
    tags: Object.freeze(['reports', 'export']),
    createdAt: '2026-01-15T10:00:00.000Z',
    updatedAt: '2026-01-15T10:05:00.000Z'
  }),
  conversation: Object.freeze([
    Object.freeze({
      evidenceId: 'message:synthetic-1',
      kind: 'requester',
      createdAt: '2026-01-15T10:00:00.000Z',
      text: 'The monthly report export fails with a timeout. The report contains about 8,000 rows.'
    }),
    Object.freeze({
      evidenceId: 'message:synthetic-2',
      kind: 'agent',
      createdAt: '2026-01-15T10:05:00.000Z',
      text: 'The customer can still open the report in the browser. No confirmed cause has been identified.'
    })
  ]),
  similarCases: Object.freeze([
    Object.freeze({
      evidenceId: 'ticket:4190',
      ticketNumber: 4190,
      subject: 'Large report export timed out',
      status: 'solved',
      priority: 'normal',
      channel: 'web',
      tags: Object.freeze(['reports', 'export']),
      updatedAt: '2026-01-10T09:00:00.000Z'
    })
  ])
});

function validModelName(model) {
  return typeof model === 'string' &&
    /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,127}$/.test(model);
}

export async function runLocalInvestigatorSmoke({ model, fetchImpl = globalThis.fetch, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  if (!validModelName(model)) throw new Error('Provide a valid local Ollama model name as the first argument.');
  if (typeof fetchImpl !== 'function') throw new Error('A fetch implementation is required.');
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 300000) {
    throw new Error('The local model timeout must be between 1000 and 300000 ms.');
  }

  const prepared = buildInvestigationMessages(SYNTHETIC_INVESTIGATION_CONTEXT);
  if (!prepared.ok) throw new Error('Synthetic Investigator prompt preparation failed.');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  let responseText;
  try {
    const response = await fetchImpl(LOCAL_OLLAMA_ENDPOINT, {
      method: 'POST',
      redirect: 'error',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        model,
        messages: prepared.messages,
        stream: false,
        format: 'json',
        options: { temperature: 0.2, num_predict: 900 }
      }),
      signal: controller.signal
    });
    if (!response?.ok) throw new Error('Local Ollama request failed. Confirm Ollama is running and the model is available.');
    const raw = await response.text();
    if (Buffer.byteLength(raw, 'utf8') > MAX_MODEL_RESPONSE_BYTES) {
      throw new Error('Local Ollama response exceeded the size limit.');
    }
    let payload;
    try { payload = JSON.parse(raw); } catch {
      throw new Error('Local Ollama returned an invalid response envelope.');
    }
    responseText = payload?.message?.content;
    if (typeof responseText !== 'string' || !responseText.trim()) {
      throw new Error('Local Ollama returned no generated message content.');
    }
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Local Ollama request timed out.');
    throw error;
  } finally {
    clearTimeout(timeout);
  }

  const parsed = parseInvestigationResponse(SYNTHETIC_INVESTIGATION_CONTEXT, responseText);
  if (!parsed.ok) {
    throw new Error('The model output did not pass EffDesk evidence validation: ' + parsed.error);
  }

  return {
    ok: true,
    model,
    mode: 'local_synthetic_smoke_test',
    evidenceCount: 1 + SYNTHETIC_INVESTIGATION_CONTEXT.conversation.length + SYNTHETIC_INVESTIGATION_CONTEXT.similarCases.length,
    analysis: parsed.analysis
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const model = process.argv[2];
  try {
    const result = await runLocalInvestigatorSmoke({ model });
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('EffDesk local Investigator test failed: ' + (error?.message || 'Unknown error'));
    process.exitCode = 1;
  }
}
