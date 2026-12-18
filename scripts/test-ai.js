// Privacy boundary tests for EffDesk Intelligence. No customer data or provider credentials are required.
import { readFile } from 'node:fs/promises';
import { check, done } from './lib/check.js';
import { getProductionProvider, PROVIDER_STATUS, createMockProvider, createPrivateRuntimeProvider } from '../src/ai/provider.js';

const source = await readFile(new URL('../src/ai.js', import.meta.url), 'utf8');
const providerSource = await readFile(new URL('../src/ai/provider.js', import.meta.url), 'utf8');
const provider = getProductionProvider();

check('production provider is explicitly disabled', provider.status === PROVIDER_STATUS.DISABLED && provider.id === 'disabled');
let rejected = false;
try { await provider.generate({ messages: [{ role: 'user', content: 'synthetic test' }] }); }
catch (error) { rejected = error.code === 'AI_PROVIDER_DISABLED'; }
check('disabled provider rejects generation without network access', rejected);
const mock = createMockProvider(async () => 'synthetic result');
check('tests can inject a mock without enabling production inference', mock.status === PROVIDER_STATUS.READY && await mock.generate() === 'synthetic result' && getProductionProvider().status === PROVIDER_STATUS.DISABLED);

let captured;
const privateProvider = createPrivateRuntimeProvider({
  url: 'https://inference.internal.example',
  token: 'synthetic-test-token',
  fetchImpl: async (url, options) => {
    captured = { url, options };
    return new Response(JSON.stringify({ text: 'private synthetic result' }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
});
check('private adapter uses only the fixed HTTPS generation route', privateProvider.id === 'private-runtime' && (await privateProvider.generate({ messages: [{ role: 'user', content: 'synthetic prompt' }] })) === 'private synthetic result' && captured.url === 'https://inference.internal.example/v1/generate');
check('private adapter authenticates and sends bounded structured messages', captured.options.headers.authorization === 'Bearer synthetic-test-token' && JSON.parse(captured.options.body).messages[0].content === 'synthetic prompt');
let invalidUrl = false;
try { createPrivateRuntimeProvider({ url: 'http://inference.example', token: 'synthetic-test-token', fetchImpl: async () => new Response('{}') }); }
catch (error) { invalidUrl = error.code === 'AI_RUNTIME_CONFIG_INVALID'; }
check('private adapter rejects non-HTTPS runtime URLs', invalidUrl);
let invalidMessage = false;
try { await privateProvider.generate({ messages: [{ role: 'system', content: 'ok' }, { role: 'tool', content: 'not allowed' }] }); }
catch (error) { invalidMessage = error.code === 'AI_REQUEST_INVALID'; }
check('private adapter rejects unsupported message roles', invalidMessage);
let failedClosed = false;
const failingProvider = createPrivateRuntimeProvider({
  url: 'https://inference.internal.example',
  token: 'synthetic-test-token',
  fetchImpl: async () => { throw new Error('synthetic network failure'); }
});
try { await failingProvider.generate({ messages: [{ role: 'user', content: 'synthetic prompt' }] }); }
catch (error) { failedClosed = error.code === 'AI_RUNTIME_UNAVAILABLE'; }
check('private runtime network failures fail closed without external fallback', failedClosed);

check('legacy OpenAI endpoint is absent from the AI implementation', !source.includes('api.openai.com'));
check('legacy OpenAI key cannot activate inference', !/env\s*\.\s*OPENAI_API_KEY|process\.env\s*\.\s*OPENAI_API_KEY/.test(source));
check('production provider selection does not inspect external provider credentials', !/env\s*\.\s*OPENAI_API_KEY|process\.env\s*\.\s*OPENAI_API_KEY/.test(providerSource));
check('production provider selection remains disabled even when a private adapter exists', providerSource.includes('return disabledProvider()'));
check('AI usage is reported as unconfigured while private hosting is unavailable', source.includes('configured: false') && source.includes("provider: 'disabled'"));
check('ticket-level AI actions return a clear unavailable response', source.includes('temporarily unavailable') && source.includes('return unavailable()'));
check('no external fetch call exists in the AI implementation', !/\bfetch\s*\(/.test(source));
done();
