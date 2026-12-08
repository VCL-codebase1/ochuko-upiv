module.exports = {
  preset: 'jest-expo',
  clearMocks: true,
  transformIgnorePatterns: [
    'node_modules/(?!(?:\\.pnpm/)?(?:(?:@react-native|@react-navigation|@expo)(?:/|\\+)|(?:react-native|expo|jest-expo)(?:/|@|-)))',
  ],
};
