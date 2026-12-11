import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'public/ionicons', 'android']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // Permite tirar campos de um objeto com "const { a, ...resto } = obj"
      // sem usar "a" depois.
      'no-unused-vars': ['error', { ignoreRestSiblings: true }],
      // Regra nova, pensada para o React Compiler. Ela marca o padrão que o
      // projeto usa em todas as telas: buscar dados ao abrir a tela e limpar o
      // formulário quando um modal abre. Esse padrão funciona; reescrever as
      // ~35 telas e modais para outro formato é uma refatoração à parte.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
])
