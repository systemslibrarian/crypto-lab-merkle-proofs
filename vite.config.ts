/// <reference types="vitest/config" />
import { defineConfig } from 'vitest/config';
import pyodideAssets from 'crypto-lab-hidden-bit/vite-pyodide';
import pythonKit from 'crypto-lab-hidden-bit/vite-python-kit';

export default defineConfig({
  worker: { format: 'es' as const },
  plugins: [
    pyodideAssets(),
    pythonKit({ directory: 'python', fileName: 'merkle-proofs-python-kit.zip', prefix: 'merkle-proofs-python-kit' }),
  ],
  base: '/crypto-lab-merkle-proofs/',
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: true,
  },
  test: {
    globals: true,
    environment: 'node',
    // Playwright specs live in e2e/ and are run via `npm run test:a11y`.
    // Keep them out of the vitest (unit) run.
    exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**'],
  },
});
