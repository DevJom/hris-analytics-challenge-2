import { randomBytes } from 'node:crypto';
import { defineConfig } from 'vitest/config';

process.env.JWT_SECRET ||= randomBytes(32).toString('base64');

export default defineConfig({
  test: { include: ['test/personal-info-api.integration.ts'], testTimeout: 30000, hookTimeout: 30000 },
});
