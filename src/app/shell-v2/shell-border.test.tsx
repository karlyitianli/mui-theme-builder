import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SearchBox } from './primitives';
import {
  shellActiveBorderForMode,
  shellBorderForMode,
  shellInkForMode,
} from './shell-border';

// The shell border is scheme-aware (Karl, Nov 25, 2026): the light
// border, black at 10 percent, is invisible on the dark background, so
// dark mode resolves to a white-based border instead.
describe('shellBorderForMode', () => {
  it('keeps the light border exactly as it was', () => {
    expect(shellBorderForMode('light')).toBe('1px solid rgba(0, 0, 0, 0.1)');
  });

  it('resolves to a light-colored border at the chosen opacity in dark mode', () => {
    expect(shellBorderForMode('dark')).toBe('1px solid rgba(255, 255, 255, 0.16)');
    expect(shellBorderForMode('dark')).not.toBe(shellBorderForMode('light'));
  });
});

// The active border (Karl, Dec 5, 2026) is the resting border's ink
// at full strength: the shell palette's text.primary pair, #0a0a0a
// in light mode and #fafafa in dark.
describe('shellActiveBorderForMode', () => {
  it('is the full-strength ink in both modes', () => {
    expect(shellActiveBorderForMode('light')).toBe('1px solid #0a0a0a');
    expect(shellActiveBorderForMode('dark')).toBe('1px solid #fafafa');
  });
});

// The shell ink (Karl, Dec 7, 2026, item 48) is the same pair on its
// own: the Components tab container titles pin to it instead of the
// project text tokens.
describe('shellInkForMode', () => {
  it('is the shell palette text.primary pair', () => {
    expect(shellInkForMode('light')).toBe('#0a0a0a');
    expect(shellInkForMode('dark')).toBe('#fafafa');
  });
});

describe('SearchBox shell border', () => {
  // The shared test setup does not register Testing Library's automatic
  // cleanup, so each test cleans up explicitly (same as the other
  // shell-v2 suites).
  afterEach(() => {
    cleanup();
  });

  it('carries the dark border in dark mode', () => {
    const { container } = render(<SearchBox mode="dark" />);
    expect(container.firstElementChild).toHaveStyle({
      border: '1px solid rgba(255, 255, 255, 0.16)',
    });
  });

  it('carries the light border in light mode', () => {
    const { container } = render(<SearchBox mode="light" />);
    expect(container.firstElementChild).toHaveStyle({
      border: '1px solid rgba(0, 0, 0, 0.1)',
    });
  });
});
