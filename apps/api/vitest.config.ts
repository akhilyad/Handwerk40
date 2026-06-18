import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The codebase uses NodeNext-style ".js" import specifiers that resolve to
  // their ".ts" siblings (both in this package and in the workspace packages it
  // pulls in as source). Teach Vite's resolver the same mapping tsc uses.
  resolve: {
    extensionAlias: {
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    // Deterministic secrets so the webhook-signature tests exercise the real
    // HMAC verification path (the mock adapters only enforce signatures when a
    // secret is configured). These are read by config/env.ts at import time.
    env: {
      NODE_ENV: 'test',
      RETELL_WEBHOOK_SECRET: 'whsec_retell_test_secret_0123456789',
      STRIPE_WEBHOOK_SECRET: 'whsec_stripe_test_secret_0123456789',
      JWT_SECRET: 'test-jwt-secret-please-change-me-0123456789',
      ENCRYPTION_KEY: 'test-encryption-key-change-me-0123456789',
    },
  },
});
