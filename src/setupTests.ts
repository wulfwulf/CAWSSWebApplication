import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'

// Vitest globals are intentionally left off (see vite.config.ts), so Testing Library's
// automatic afterEach(cleanup) never registers itself - do it explicitly instead, otherwise
// components from one test (e.g. WorkloadForm) leak into the next test's DOM.
afterEach(() => {
  cleanup()
})
