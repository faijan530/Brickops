import { defineConfig } from 'eslint/config';
import expoConfig from 'eslint-config-expo/flat.js';

export default defineConfig([
  expoConfig,
  {
    ignores: ['.expo/**', 'android/**', 'node_modules/**'],
    rules: {
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'import/no-named-as-default-member': 'off',
      'react-hooks/set-state-in-effect': 'warn'
    }
  }
]);
