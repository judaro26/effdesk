// Provider contract for EffDesk Intelligence. Production currently resolves only to the disabled provider.
export const PROVIDER_STATUS = Object.freeze({ DISABLED: 'disabled', READY: 'ready' });

export function disabledProvider() {
  return Object.freeze({
    id: 'disabled',
    status: PROVIDER_STATUS.DISABLED,
    async generate() {
      const error = new Error('No private inference provider is configured.');
      error.code = 'AI_PROVIDER_DISABLED';
      throw error;
    }
  });
}

// Test-only adapter. Production selection below never accepts an injected provider.
export function createMockProvider(generate) {
  if (typeof generate !== 'function') throw new TypeError('A mock generate function is required.');
  return Object.freeze({ id: 'mock', status: PROVIDER_STATUS.READY, generate });
}

// Deliberately does not select a network provider based on environment credentials.
export function getProductionProvider() {
  return disabledProvider();
}
