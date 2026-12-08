import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/.expo/**',
      '**/coverage/**',
      '**/generated.ts',
      '**/ios/**',
      '**/android/**',
    ],
  },
  {
    files: ['tests/performance/*.js'],
    languageOptions: { globals: { __ENV: 'readonly' } },
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { languageOptions: { globals: globals.node } },
  {
    files: ['**/*.test.*', '**/*.spec.*'],
    languageOptions: { globals: globals.jest },
  },
  {
    files: ['**/*.cjs'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
);
