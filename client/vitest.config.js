import { defineConfig, configDefaults } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    testTimeout: 20000,
    hookTimeout: 20000,
    // e2e/ holds the Playwright suite (npm run test:e2e), not Vitest tests
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
})
