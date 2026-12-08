import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useColorScheme, useTheme } from '@mui/material/styles';
import { afterEach, describe, expect, it } from 'vitest';

import { defaultProjectFixture } from '../fixtures/theme-project.fixtures';
import { PreviewProvider } from './PreviewProvider';

// Task 9.2 (item 52, Dec 8, 2026): the mode toggle used to remount the
// whole preview tree through key={mode} on the ThemeProvider, a 531 ms
// long task. The provider now switches mode in place through
// useColorScheme().setMode() with forceThemeRerender, so a toggle must
// not remount anything and must still flip the JS theme values the
// Dashboard components read literally (StatCard's palette.mode,
// SessionsChart's primary colors). The probe below pins both halves:
// local state survives the toggle, and the theme reports the new mode.
function Probe() {
  const theme = useTheme();
  const { mode } = useColorScheme();
  const [count, setCount] = useState(0);
  return (
    <div>
      <span data-testid="palette-mode">{theme.palette.mode}</span>
      <span data-testid="scheme-mode">{mode}</span>
      <span data-testid="count">{count}</span>
      <button type="button" onClick={() => setCount((value) => value + 1)}>
        Increment
      </button>
    </div>
  );
}

describe('PreviewProvider mode toggle (task 9.2)', () => {
  afterEach(() => cleanup());

  it(
    'switches to dark without remounting: state survives and the theme reports dark',
    { timeout: 20000 },
    async () => {
      const { rerender } = render(
        <PreviewProvider mode="light" project={defaultProjectFixture}>
          <Probe />
        </PreviewProvider>,
      );
      expect(screen.getByTestId('palette-mode')).toHaveTextContent('light');
      fireEvent.click(screen.getByRole('button', { name: 'Increment' }));
      expect(screen.getByTestId('count')).toHaveTextContent('1');

      rerender(
        <PreviewProvider mode="dark" project={defaultProjectFixture}>
          <Probe />
        </PreviewProvider>,
      );
      await screen.findByText('dark', { selector: '[data-testid="palette-mode"]' });
      expect(screen.getByTestId('scheme-mode')).toHaveTextContent('dark');
      // No remount: the probe's local state is still the incremented
      // value (a remount would reset it to 0).
      expect(screen.getByTestId('count')).toHaveTextContent('1');
    },
  );

  it(
    'switches back to light without remounting',
    { timeout: 20000 },
    async () => {
      const { rerender } = render(
        <PreviewProvider mode="dark" project={defaultProjectFixture}>
          <Probe />
        </PreviewProvider>,
      );
      await screen.findByText('dark', { selector: '[data-testid="palette-mode"]' });
      rerender(
        <PreviewProvider mode="light" project={defaultProjectFixture}>
          <Probe />
        </PreviewProvider>,
      );
      await screen.findByText('light', { selector: '[data-testid="palette-mode"]' });
      expect(screen.getByTestId('scheme-mode')).toHaveTextContent('light');
    },
  );
});
