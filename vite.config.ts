import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
    css: true,
    // Default (5000ms) is tight for tests that simulate realistic keystroke-by-keystroke typing
    // across several fields (@testing-library/user-event) once the suite is large enough to run
    // many jsdom environments in parallel - seen to intermittently time out under full-suite load
    // even though the same test passes instantly in isolation. Real hangs still fail, just later.
    testTimeout: 15000,
    // Pinned so tests never depend on a developer's local, untracked .env: DockerImagePicker prefixes
    // images with this host, and CI has no .env at all (its tests failed there while passing locally).
    env: {
      VITE_DOCKER_REGISTRY_PUBLIC_URL: 'http://localhost:5000',
    },
    coverage: {
      provider: 'v8',
      // text-summary -> printed to the CI job log (parsed by .gitlab-ci.yml's `coverage:` regex),
      // cobertura -> GitLab merge request coverage visualization, html -> browsable artifact.
      reporter: ['text-summary', 'json-summary', 'cobertura', 'html'],
      // `include` alone is enough in this vitest version to report every matching file (even one
      // with zero tests) instead of only files a test happens to import - a separate `all: true`
      // flag used to be required for that but no longer exists on CoverageOptions (vitest 5;
      // verified empirically that `include` alone still reports all 45 src files, not just the
      // ones under test).
      include: ['src/**/*.{ts,tsx}'],
      // Only files where a unit test genuinely isn't meaningful, not files that are merely
      // untested. main.tsx is app bootstrap (createRoot().render(...) against a real DOM root) -
      // exercised by actually running the app, not by a jsdom unit test. Extend this only for the
      // same reason, not to silence a component/hook that's just inconvenient to test.
      exclude: ['src/main.tsx', 'src/setupTests.ts'],
    },
  },
})
