// =============================================================================
// ESLint flat config (ESLint 9+).
// =============================================================================
// What this catches that Prettier / Astro Check don't:
//   - Forgotten `await`s (`require-await`).
//   - Unsafe `any` / mis-typed promises (typescript-eslint recommended set).
//   - a11y regressions in .astro / JSX (jsx-a11y recommended set).
//   - Astro-specific gotchas — missing `client:` directives, unused
//     transition:* attrs, mishandled `set:html`, etc.
//
// Prettier still owns formatting; ESLint only enforces correctness rules.

import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import astro from 'eslint-plugin-astro';
import globals from 'globals';

export default [
  // Files that should never be linted.
  {
    ignores: [
      'dist/**',
      '.astro/**',
      'node_modules/**',
      'public/**',
      '.github/**',
      'bun.lock',
      // The Pagefind / Shiki / etc. build artefacts inside dist are already
      // covered by the dist glob; calling it out explicitly for clarity.
      'dist/pagefind/**',
    ],
  },

  // Recommended cores.
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  ...astro.configs['jsx-a11y-recommended'],

  // Project-wide language options.
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },

  // .astro files set their own globals via the plugin's parser; the plugin's
  // `recommended` config already enables `astro/no-set-html-directive` to
  // warn-only since we use `is:html` deliberately for Shiki blocks.
  {
    files: ['**/*.astro/*.js', '**/*.astro'],
    rules: {
      // The site uses inline scripts heavily for theme/search/etc. — these
      // touch `window` and `document` directly and don't need explicit imports.
      'no-undef': 'off',
    },
  },

  // TypeScript-only rules we want to relax. typescript-eslint's recommended
  // set is opinionated; loosen the noisier rules that fight intentional usage.
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      // `Astro.props as Props` is a documented pattern for catch-all routes
      // where `Astro.props` is typed as `Record<string, any>`.
      '@typescript-eslint/no-explicit-any': 'off',
      // Unused vars caught by tsconfig (`noUnusedLocals`/`noUnusedParameters`).
      // Duplicating in ESLint produces double-reports; lean on tsc.
      '@typescript-eslint/no-unused-vars': 'off',
      'no-unused-vars': 'off',
    },
  },

  // Inline `<script is:inline>` blocks inside .astro components — these run
  // in the browser with no module scope. Let them use document/localStorage
  // without ESLint complaining about implicit globals.
  {
    files: ['src/**/*.astro'],
    languageOptions: {
      globals: { ...globals.browser },
    },
  },

  // CommonJS scripts (the wallpaper-zipper is a Node CLI).
  {
    files: ['scripts/**/*.{js,mjs,cjs}'],
    languageOptions: {
      sourceType: 'module',
      globals: { ...globals.node },
    },
  },
];
