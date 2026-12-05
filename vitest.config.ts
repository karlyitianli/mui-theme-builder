import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Test files with no DOM or React dependency: pure data transforms, the
// reducer, the exporter, and the theme-option mapping. They run in the plain
// node environment, so they skip jsdom startup entirely. Everything else
// (files that render components or touch localStorage) stays in jsdom.
// component-registry.test.ts and mui-palette.test.ts are data-only; the two
// localStorage test files (color-format, panel-width) stay in jsdom because
// they read window.localStorage.
const logicFiles = [
  'src/app/shell-v2/component-registry.test.ts',
  'src/app/shell-v2/mui-palette.test.ts',
  'src/domain/components/button-recipe.test.ts',
  'src/domain/palette-defaults.test.ts',
  'src/domain/project/migrate-foundation-defaults.test.ts',
  'src/domain/project/theme-presets.test.ts',
  'src/domain/project/validate-theme-project.test.ts',
  'src/generator/emit-theme-tsx.test.ts',
  'src/state/editor-reducer.test.ts',
  'src/theme/component-adapters/component-adapters.test.ts',
  'src/theme/create-runtime-theme.test.ts',
  'src/theme/foundation-mapping.test.ts',
  'src/theme/project-to-theme-options.test.ts',
];

// Runner tuning, spike task 4.3 (Dec 4, 2026): the threads pool at half the
// visible CPUs is both faster and stable on the 1.5-shared-CPU VM, where the
// default worker count flakes with TestTimeoutError (baseline 261s with 2
// timeout flakes; threads at 2 workers 236s clean; the split at threads/2
// 234s clean). '50%' scales on a bigger machine instead of pinning 2.
// Note: Vitest 4 removed test.poolOptions; the worker cap is the top-level
// maxWorkers option now, not poolOptions.threads.maxWorkers.
export default defineConfig({
  plugins: [react()],
  test: {
    pool: 'threads',
    maxWorkers: '50%',
    projects: [
      {
        test: {
          name: 'logic',
          environment: 'node',
          include: logicFiles,
          // The logic files share no mutable global state, so they reuse one
          // worker instead of spawning one per file: 6.9s down to 3.4s.
          isolate: false,
        },
      },
      {
        test: {
          name: 'render',
          environment: 'jsdom',
          setupFiles: ['./src/test/setup.ts'],
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: logicFiles,
          // Render stays isolated: the localStorage tests assume it, and
          // dropping isolation produced a real assertion failure (generated
          // CSS leaking between files) as well as timeouts.
        },
      },
    ],
  },
});
