/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

/** The game's version: the one number to change is `version` in package.json. */
const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string };

export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss()],
  // Read in src/ui/version.ts.
  define: { __APP_VERSION__: JSON.stringify(version) },
  // GitHub Pages serves a project site under /<repo>/, so production asset
  // paths must be prefixed. The dev server stays at the root.
  base: command === 'build' ? '/zss/' : '/',
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // A single-page game is loaded once, so a larger bundle is fine.
  build: { chunkSizeWarningLimit: 1024 },
  test: {
    globals: true,
    environment: 'node',
    // Two projects, so each kind of test pays only for what it needs.
    // Run one with `--project sim` or `--project app`.
    projects: [
      {
        extends: true,
        test: {
          // Sim and content are pure and deterministic (ESLint-enforced), so
          // test files can share workers instead of each spawning its own,
          // and they skip the DOM matcher setup.
          name: 'sim',
          include: ['src/sim/**/*.test.ts', 'src/content/**/*.test.ts'],
          isolate: false,
        },
      },
      {
        extends: true,
        test: {
          // UI, store and persistence keep per-file isolation: they share
          // module state (the Zustand store, fake IndexedDB). UI tests opt
          // into jsdom with a `// @vitest-environment jsdom` comment.
          name: 'app',
          // vmThreads runs each file in its own VM context on shared threads:
          // still isolated (own module state per file) but far cheaper than a
          // worker per file, which halves this project's time with jsdom.
          pool: 'vmThreads',
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: ['src/sim/**', 'src/content/**'],
          setupFiles: ['./src/test-setup.ts'],
        },
      },
    ],
  },
}));
