import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'src/api/generated', 'playwright-report', 'test-results'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
    },
  },
  {
    // Components must not touch the SignalR connection directly (CLAUDE.md / FE-04).
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/realtime/**', 'src/test/fakeConnection.ts', 'src/test/renderAtIncidentDetail.tsx', 'src/**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@microsoft/signalr',
              message: 'Use hooks from src/realtime/; only realtime/ may import SignalR.',
            },
          ],
          patterns: [
            {
              group: ['@/realtime/*', '**/realtime/*'],
              message: 'Import from @/realtime only; the rest of realtime/ is internal.',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
