import { defineConfig } from 'vitest/config';
import path from 'path';

/**
 * Unit tests for the app's PURE logic only - no React Native / Expo runtime.
 * These modules import types only, so they run fast under plain Node. UI and
 * native behaviour are out of scope here (they need a device / Expo Go).
 */
export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
