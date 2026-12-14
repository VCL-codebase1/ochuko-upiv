module.exports = {
  preset: 'jest-expo',
  clearMocks: true,
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/main.ts', '!src/**/*.d.ts'],
  coverageReporters: ['text', 'lcov', 'json-summary'],
  coverageThreshold: {
    global: { statements: 70, branches: 60, functions: 70, lines: 70 },
  },
  transformIgnorePatterns: [
    'node_modules/(?!(?:\\.pnpm/[^/]+/node_modules/)?(?:(?:@react-native|@react-navigation|@expo)(?:/|\\+)|(?:react-native|expo|jest-expo)(?:/|@|-)))',
  ],
};
