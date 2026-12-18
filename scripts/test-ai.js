// Privacy boundary tests for EffDesk Intelligence. These checks intentionally require no customer data or provider credentials.
import { readFile } from 'node:fs/promises';
import { check, done } from './lib/check.js';
import { getProductionProvider, PROVIDER_STATUS, createMockProvider } from '../src/ai/provider.js';

const source = await readFile(new URL('../src/ai.js', import.meta.url), 'utf8');
const providerSource = await readFile(new URL('../src/ai/provider.js', import.meta.url), 'utf8');
const provider = getProductionProvider();

check('production provider is explicitly disabled', provider.status === PROVIDER_STATUS.DISABLED && provider.id === 'disabled');
let rejected = false;
try { await provider.generate({ messages: [{ role: 'user', content: 'synthetic test' }] }); }
catch (error) { rejected = error.code === 'AI_PROVIDER_DISABLED'; }
check('disabled provider rejects generation without network access', rejected);\nconst mock = createMockProvider(async () => 'synthetic result');\ncheck('tests can inject a mock without enabling production inference', mock.status === PROVIDER_STATUS.READY && await mock.generate() === 'synthetic result' && getProductionProvider().status === PROVIDER_STATUS.DISABLED);
check('legacy OpenAI endpoint is absent from the AI implementation', !source.includes('api.openai.com'));
check('legacy OpenAI key cannot activate inference', !/env\\s*\\.\\s*OPENAI_API_KEY|process\\.env\\s*\\.\\s*OPENAI_API_KEY/.test(source));
check('production provider selection does not inspect external provider credentials', !/env\\s*\\.\\s*OPENAI_API_KEY|process\\.env\\s*\\.\\s*OPENAI_API_KEY/.test(providerSource));
check('AI usage is reported as unconfigured while private hosting is unavailable', source.includes('configured: false') && source.includes("provider: 'disabled'"));
check('ticket-level AI actions return a clear unavailable response', source.includes('temporarily unavailable') && source.includes('return unavailable()'));
check('no external fetch call exists in the AI implementation', !/\bfetch\s*\(/.test(source));
done();
