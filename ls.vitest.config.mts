import { defineConfig } from 'vitest/config'

// Lesson 29: evals run with Vitest, and LangSmith's reporter records each result as an
// experiment, so you can compare runs before and after a change.
export default defineConfig({
  test: {
    include: ['evals/**/*.eval.ts'],
    reporters: ['langsmith/vitest/reporter'],
    // Real model calls: give each case time, and run them one after another (free-tier limits).
    testTimeout: 180_000,
    fileParallelism: false
  }
})
