import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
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
      // Only files where a unit test isn't meaningful (app bootstrap, test setup).
      exclude: ['src/main.tsx', 'src/setupTests.ts'],
    },
  },
})
