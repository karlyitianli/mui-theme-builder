import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { afterEach, describe, expect, it } from 'vitest';

import { EditorDispatchContext, EditorStateContext } from '../../state/editor-context-value';
import { createInitialEditorState } from '../../state/editor-reducer';
import { DropdownIcon } from '../../theme/dropdown-icon';
import { NewShell } from './NewShell';
import { SearchBox } from './primitives';
import { createShellTheme, SHELL_FONT_FAMILY } from './shell-theme';
import { TokenPanel } from './TokenPanel';

// Karl's insulation rule (Nov 25, 2026), with the color exception
// reversed the same day: the shell theme reads nothing from the
// project at all. Its palette is the fixed shadcn baseline for the
// active mode, its spacing is a fixed 8px base, its typography is
// the shell's Inter stack, its radius is 6px, and its shadows are
// MUI's defaults. These tests pin those fixed values directly,
// including against the customized fixture's palette (primary
// #6750a4 light / #d0bcff dark), which the shell must never show.

afterEach(() => cleanup());

describe('createShellTheme', () => {
  it('keeps the fixed 8px spacing base in both modes', () => {
    // In a CSS-variables theme, spacing resolves through the theme's
    // spacing variable; the assertion pins both the 8px base (the
    // fallback value) and the shell scope of the variable.
    for (const mode of ['light', 'dark'] as const) {
      const theme = createShellTheme(mode);
      expect(theme.spacing(1)).toBe('var(--shell-spacing, 8px)');
      expect(theme.spacing(2)).toContain('var(--shell-spacing');
    }
  });

  it('keeps the fixed shell typography and radius', () => {
    const theme = createShellTheme('light');
    expect(theme.typography.fontFamily).toBe(SHELL_FONT_FAMILY);
    expect(theme.typography.fontSize).toBe(14);
    expect(theme.shape.borderRadius).toBe(6);
  });

  it('keeps MUI default shadows in both modes', () => {
    expect(createShellTheme('light').shadows).toEqual(createTheme().shadows);
    expect(createShellTheme('dark').shadows).toEqual(createTheme().shadows);
  });

  it('takes its palette from the fixed baseline for the mode, never the project', () => {
    const light = createShellTheme('light');
    expect(light.palette.mode).toBe('light');
    expect(light.palette.primary.main).toBe('#171717');
    expect(light.palette.secondary.main).toBe('#f5f5f5');
    expect(light.palette.error.main).toBe('#dc2626');
    expect(light.palette.background.default).toBe('#ffffff');
    expect(light.palette.background.paper).toBe('#ffffff');
    expect(light.palette.text.primary).toBe('#0a0a0a');
    expect(light.palette.text.secondary).toBe('#737373');
    expect(light.palette.divider).toBe('#e5e5e5');
    // The customized fixture's project primary must not leak in.
    expect(light.palette.primary.main).not.toBe('#6750a4');

    const dark = createShellTheme('dark');
    expect(dark.palette.mode).toBe('dark');
    expect(dark.palette.primary.main).toBe('#fafafa');
    expect(dark.palette.secondary.main).toBe('#262626');
    expect(dark.palette.error.main).toBe('#ef4444');
    expect(dark.palette.background.default).toBe('#0a0a0a');
    expect(dark.palette.background.paper).toBe('#0a0a0a');
    expect(dark.palette.text.primary).toBe('#fafafa');
    expect(dark.palette.text.secondary).toBe('#a3a3a3');
    expect(dark.palette.divider).toBe('#262626');
    expect(dark.palette.primary.main).not.toBe('#d0bcff');
  });

  it('scopes the shared component style variables to the shell prefix', () => {
    // The shared component configs reference the project theme's
    // --mui-palette-* variables; in the shell theme's copy every one
    // of those references must point at the shell variables instead,
    // so panel controls can never pick up an edited color.
    for (const mode of ['light', 'dark'] as const) {
      const components = JSON.stringify(createShellTheme(mode).components);
      expect(components).not.toContain('var(--mui-');
      expect(components).toContain('var(--shell-palette-primary-main)');
    }
  });

  it('carries the shell dropdown defaults in both modes (Dec 5, 2026)', () => {
    // Karl's shell conventions: every shell select and autocomplete
    // shows the Phosphor caret (the same single definitions project
    // themes get from project-to-theme-options), and every shell
    // menu opens directly under its anchor, which Popover's default
    // marginThreshold (16) prevents for any menu near a viewport
    // edge until the theme default sets it to 0.
    for (const mode of ['light', 'dark'] as const) {
      const theme = createShellTheme(mode);
      const select = theme.components?.MuiSelect as
        | { defaultProps?: { IconComponent?: unknown } }
        | undefined;
      expect(select?.defaultProps?.IconComponent).toBe(DropdownIcon);
      const autocomplete = theme.components?.MuiAutocomplete as
        | { defaultProps?: { popupIcon?: { type?: unknown } } }
        | undefined;
      // The element object rides through createTheme's merge, so
      // its identity is pinned by the component it renders.
      expect(autocomplete?.defaultProps?.popupIcon?.type).toBe(DropdownIcon);
      const menu = theme.components?.MuiMenu as
        | { defaultProps?: { marginThreshold?: number } }
        | undefined;
      expect(menu?.defaultProps?.marginThreshold).toBe(0);
    }
  });

  it('pins the shell select fields at 32px with the 7px caret insets (Dec 6, 2026)', () => {
    // Karl's Dec 6, 2026 caret rule: the 18px caret sits with 7px
    // above and below in a 32px field (7 + 18 + 7 = 32), and the
    // displayed value's line box is 18px too. The baseline's
    // OutlinedInput minHeight is 36, which used to win over the
    // selects' own height: 30 and left the fields 36px tall with
    // the icon 2px low (MUI's top: calc(50% - 0.5em) reads the
    // inherited 14px font), so the height is pinned in the theme
    // and the icon takes explicit 7px insets; right stays MUI's
    // 7px. The Autocomplete's caret needs no positioning rule:
    // its endAdornment is transform-centered, so in the 32px field
    // the 22px popup button centers at 5px and the icon at 7px.
    for (const mode of ['light', 'dark'] as const) {
      const theme = createShellTheme(mode);
      const outlined = theme.components?.MuiOutlinedInput as {
        styleOverrides?: { root?: Record<string, unknown> };
      };
      expect(outlined?.styleOverrides?.root?.height).toBe(32);
      expect(outlined?.styleOverrides?.root?.minHeight).toBe(32);
      // The deep merge keeps the baseline's root treatment.
      expect(outlined?.styleOverrides?.root?.borderRadius).toBe(6);
      const select = theme.components?.MuiSelect as {
        styleOverrides?: {
          icon?: Record<string, unknown>;
          select?: Record<string, unknown>;
        };
      };
      expect(select?.styleOverrides?.icon).toEqual({ top: 7, bottom: 7 });
      expect(select?.styleOverrides?.select?.lineHeight).toBe('18px');
      // The deep merge keeps the baseline's select padding.
      expect(select?.styleOverrides?.select?.padding).toBe('8px 36px 8px 12px');
      const autocomplete = theme.components?.MuiAutocomplete as {
        styleOverrides?: { input?: Record<string, unknown> };
      };
      expect(autocomplete?.styleOverrides?.input?.lineHeight).toBe('18px');
    }
  });

  it('scopes its CSS variables under the shell prefix', () => {
    // The preview themes own the --mui-* variables on global selectors;
    // the shell prefix is what keeps the two variable sets apart in the
    // browser (see shell-theme.ts).
    const theme = createShellTheme('light');
    expect(theme.vars.palette.primary.main).toBe(
      'var(--shell-palette-primary-main, #171717)',
    );
    expect(theme.vars.palette.background.default).toBe(
      'var(--shell-palette-background-default, #ffffff)',
    );
    expect(theme.vars.spacing).toBe('var(--shell-spacing, 8px)');
    expect(theme.vars.shape.borderRadius).toContain('var(--shell-shape-borderRadius');
  });

  // Karl's Dec 3, 2026 extension of task 1.6: the shell's own
  // contained primary buttons carry the same Dashboard recipe as the
  // Black preset, prescribed in the shell theme itself (never
  // project data, so the insulation rule above is untouched). Since
  // task 1.7 the recipe is derived, and the shell derives it from
  // its own fixed per-mode primary (#171717 light, #fafafa dark)
  // through the shared derivation, landing on the same neutral
  // values the Black preset derives. The shell theme is built
  // per mode, so each mode's theme carries that mode's recipe block
  // as the variant's base style, and the other mode's block is
  // absent: the flip happens when the theme is rebuilt.
  it('prescribes the Dashboard contained primary recipe in both modes (tasks 1.6 and 1.7)', () => {
    const lightButton = createShellTheme('light').components?.MuiButton as {
      variants?: Array<{ props: unknown; style: Record<string, unknown> }>;
    };
    expect(lightButton.variants).toEqual([
      {
        props: { color: 'primary', variant: 'contained' },
        style: {
          color: 'white',
          backgroundColor: 'hsl(0, 0%, 3%)',
          backgroundImage: 'linear-gradient(to bottom, hsl(0, 0%, 25%), hsl(0, 0%, 6%))',
          boxShadow: 'inset 0 1px 0 hsl(0, 0%, 35%), inset 0 -1px 0 1px hsl(0, 0%, 0%)',
          border: '1px solid hsl(0, 0%, 25%)',
          '&:hover': {
            backgroundColor: 'hsl(0, 0%, 25%)',
            backgroundImage: 'none',
            boxShadow: 'none',
          },
          '&:active': { backgroundColor: 'hsl(0, 0%, 6%)' },
        },
      },
    ]);

    const darkButton = createShellTheme('dark').components?.MuiButton as {
      variants?: Array<{ props: unknown; style: Record<string, unknown> }>;
    };
    expect(darkButton.variants).toEqual([
      {
        props: { color: 'primary', variant: 'contained' },
        style: {
          color: 'black',
          backgroundColor: 'hsl(0, 0%, 97%)',
          backgroundImage: 'linear-gradient(to bottom, hsl(0, 0%, 94%), hsl(0, 0%, 97%))',
          boxShadow: 'inset 0 -1px 0 hsl(0, 0%, 80%)',
          border: '1px solid hsl(0, 0%, 97%)',
          '&:hover': {
            backgroundColor: 'hsl(0, 0%, 80%)',
            backgroundImage: 'none',
            boxShadow: 'none',
          },
          '&:active': { backgroundColor: 'hsl(0, 0%, 65%)' },
        },
      },
    ]);

    // Neither mode's theme carries the other mode's block or a
    // scheme selector: the flip is by construction, not by cascade.
    expect(JSON.stringify(lightButton)).not.toContain('hsl(0, 0%, 97%)');
    expect(JSON.stringify(darkButton)).not.toContain('hsl(0, 0%, 3%)');
    expect(JSON.stringify(createShellTheme('light').components)).not.toContain('[data-dark]');
    expect(JSON.stringify(createShellTheme('dark').components)).not.toContain('[data-dark]');
  });
});

describe('chrome palette references', () => {
  it('tints the search icon from the shell palette, not the preview palette', () => {
    const { container } = render(
      <ThemeProvider theme={createShellTheme('dark')}>
        <SearchBox mode="dark" />
      </ThemeProvider>,
    );
    const icon = container.querySelector('svg');
    expect(icon?.outerHTML).toContain('--shell-palette-text-secondary');
    expect(container.innerHTML).not.toContain('--mui-palette');
  });

  it('fades the tab row toward the shell paper color, not the preview paper color', () => {
    // jsdom has no layout, so the scroller metrics are stubbed and a
    // scroll event fired, the same pattern as token-tab-list.test.tsx.
    const state = createInitialEditorState();
    render(
      <EditorStateContext value={state}>
        <EditorDispatchContext value={() => undefined}>
          <TokenPanel />
        </EditorDispatchContext>
      </EditorStateContext>,
    );
    const scroller = screen.getByTestId('token-tab-scroller');
    Object.defineProperties(scroller, {
      clientWidth: { configurable: true, value: 320 },
      scrollLeft: { configurable: true, value: 0, writable: true },
      scrollWidth: { configurable: true, value: 560 },
    });
    fireEvent.scroll(scroller);
    expect(screen.getByTestId('token-tab-fade-right')).toBeInTheDocument();
    const css = Array.from(document.querySelectorAll('style'))
      .map((tag) => tag.textContent ?? '')
      .join('\n');
    expect(css).toContain(
      'linear-gradient(to right, transparent, var(--shell-palette-background-paper))',
    );
    expect(css).not.toContain('var(--mui-palette-background-paper)');
  });
});

describe('NewShell wiring', () => {
  it('renders the panel and preview under the shell theme from editor state', { timeout: 20000 }, () => {
    const state = createInitialEditorState();
    render(
      <EditorStateContext value={state}>
        <EditorDispatchContext value={() => undefined}>
          <NewShell />
        </EditorDispatchContext>
      </EditorStateContext>,
    );
    // Token panel (Color tab is the default) and the preview area.
    // The Color panel's first token label is its code path (task 3.7).
    expect(screen.getByText('primary')).toBeInTheDocument();
    expect(screen.getByText('Inputs')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Button' })).toHaveLength(3);
  });
});
