// Shared test setup — restores fetch after each test
import { beforeAll, afterAll } from 'vitest';

beforeAll(() => {
  // Store original fetch in case we need it
  if (!globalThis._originalFetch) {
    globalThis._originalFetch = globalThis.fetch;
  }
});

afterAll(() => {
  // Restore original fetch
  if (globalThis._originalFetch) {
    globalThis.fetch = globalThis._originalFetch;
  }
});
