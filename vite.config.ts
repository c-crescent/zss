/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss()],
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
    include: ['src/**/*.test.{ts,tsx}'],
    // Simulation tests run in plain Node; UI tests opt into jsdom with a
    // `// @vitest-environment jsdom` comment at the top of the file.
    environment: 'node',
    setupFiles: ['./src/test-setup.ts'],
  },
}));
