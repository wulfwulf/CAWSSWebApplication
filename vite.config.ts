import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Tests live in tests/ and import the code under test as '@/...'.
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setupTests.ts'],
    // Each test starts with empty mock call history; mocked implementations are kept.
    clearMocks: true,
    css: true,
    // Typing-heavy user-event tests can exceed the 5000ms default under full-suite load.
    testTimeout: 15000,
    // Pinned so tests don't depend on a local .env (DockerImagePicker prefixes images with this host).
    env: {
      VITE_DOCKER_REGISTRY_PUBLIC_URL: 'http://localhost:5000',
    },
    coverage: {
      provider: 'v8',
      // text-summary: CI log (badge regex), cobertura: MR coverage view, html: browsable artifact.
      reporter: ['text-summary', 'json-summary', 'cobertura', 'html'],
      // Reports every matching file, including ones no test imports.
      include: ['src/**/*.{ts,tsx}'],
      // Only files where a unit test isn't meaningful (app bootstrap).
      exclude: ['src/main.tsx'],
    },
  },
})
