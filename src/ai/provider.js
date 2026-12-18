// Provider contract for EffDesk Intelligence. Production currently resolves only to the disabled provider.
export const PROVIDER_STATUS = Object.freeze({ DISABLED: 'disabled', READY: 'ready' });

const MAX_MESSAGES = 40;
const MAX_MESSAGE_CHARS = 16000;
const MAX_PROMPT_CHARS = 64000;
const MAX_RESPONSE_BYTES = 32768;
const DEFAULT_TIMEOUT_MS = 30000;

function providerError(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > MAX_MESSAGES) {
    throw providerError('The private inference request is invalid.', 'AI_REQUEST_INVALID');
  }
  let total = 0;
  return messages.map(message => {
    if (!message || !['system', 'user', 'assistant'].includes(message.role) || typeof message.content !== 'string') {
      throw providerError('The private inference request is invalid.', 'AI_REQUEST_INVALID');
    }
    if (!message.content.trim() || message.content.length > MAX_MESSAGE_CHARS) {
      throw providerError('The private inference request is invalid.', 'AI_REQUEST_INVALID');
    }
    total += message.content.length;
    if (total > MAX_PROMPT_CHARS) throw providerError('The private inference request is too large.', 'AI_REQUEST_TOO_LARGE');
    return { role: message.role, content: message.content };
  });
}

function privateEndpoint(value) {
  let url;
  try { url = new URL(String(value || '')); } catch {
    throw providerError('A valid private inference URL is required.', 'AI_RUNTIME_CONFIG_INVALID');
  }
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password || url.search || url.hash) {
    throw providerError('The private inference URL must be an HTTPS base URL without credentials or query parameters.', 'AI_RUNTIME_CONFIG_INVALID');
  }
  return new URL('/v1/generate', url).toString();
}

async function boundedResponseText(response) {
  if (!response.body || typeof response.body.getReader !== 'function') {
    const value = await response.text();
    if (Buffer.byteLength(value, 'utf8') > MAX_RESPONSE_BYTES) {
      throw providerError('The private inference response was too large.', 'AI_RESPONSE_TOO_LARGE');
    }
    return value;
  }
  const reader = response.body.getReader(), chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES) {
        await reader.cancel().catch(() => {});
        throw providerError('The private inference response was too large.', 'AI_RESPONSE_TOO_LARGE');
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock?.();
  }
  return Buffer.concat(chunks, size).toString('utf8');
}

// Private runtime contract: POST /v1/generate with { messages, max_tokens, temperature },
// returning JSON { text }. This adapter is not selected by production yet.
export function createPrivateRuntimeProvider({ url, token, fetchImpl = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const endpoint = privateEndpoint(url);
  if (typeof token !== 'string' || !token.trim() || token.length > 4096) {
    throw providerError('A private inference authentication token is required.', 'AI_RUNTIME_CONFIG_INVALID');
  }
  if (typeof fetchImpl !== 'function') throw providerError('A fetch implementation is required.', 'AI_RUNTIME_CONFIG_INVALID');
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 120000) {
    throw providerError('The private inference timeout must be between 1000 and 120000 ms.', 'AI_RUNTIME_CONFIG_INVALID');
  }

  return Object.freeze({
    id: 'private-runtime',
    status: PROVIDER_STATUS.READY,
    async generate({ messages, maxTokens = 512, temperature = 0.2 } = {}) {
      const safeMessages = validateMessages(messages);
      if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 4096 ||
          typeof temperature !== 'number' || !Number.isFinite(temperature) || temperature < 0 || temperature > 2) {
        throw providerError('The private inference options are invalid.', 'AI_REQUEST_INVALID');
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchImpl(endpoint, {
          method: 'POST', redirect: 'error',
          headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ messages: safeMessages, max_tokens: maxTokens, temperature }),
          signal: controller.signal
        });
        if (!response || !response.ok) {
          throw providerError('The private inference runtime returned an unsuccessful response.', 'AI_RUNTIME_UNAVAILABLE');
        }
        let payload;
        try { payload = JSON.parse(await boundedResponseText(response)); } catch (error) {
          if (error && error.code && String(error.code).startsWith('AI_')) throw error;
          throw providerError('The private inference runtime returned an invalid response.', 'AI_RESPONSE_INVALID');
        }
        if (!payload || typeof payload.text !== 'string' || !payload.text.trim() || payload.text.length > MAX_RESPONSE_BYTES) {
          throw providerError('The private inference runtime returned an invalid response.', 'AI_RESPONSE_INVALID');
        }
        return payload.text;
      } catch (error) {
        if (error && error.code && String(error.code).startsWith('AI_')) throw error;
        if (controller.signal.aborted) throw providerError('The private inference runtime timed out.', 'AI_RUNTIME_TIMEOUT');
        throw providerError('The private inference runtime could not be reached.', 'AI_RUNTIME_UNAVAILABLE');
      } finally {
        clearTimeout(timeout);
      }
    }
  });
}

export function disabledProvider() {
  return Object.freeze({
    id: 'disabled',
    status: PROVIDER_STATUS.DISABLED,
    async generate() { throw providerError('No private inference provider is configured.', 'AI_PROVIDER_DISABLED'); }
  });
}

// Test-only adapter. Production selection below never accepts an injected provider.
export function createMockProvider(generate) {
  if (typeof generate !== 'function') throw new TypeError('A mock generate function is required.');
  return Object.freeze({ id: 'mock', status: PROVIDER_STATUS.READY, generate });
}

// Environment variables cannot activate inference; deployment activation requires separate review.
export function getProductionProvider() {
  return disabledProvider();
}
