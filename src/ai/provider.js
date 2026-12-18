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

// Deliberately does not inspect OPENAI_API_KEY or select a network provider.
export function getProductionProvider() {
  return disabledProvider();
}
