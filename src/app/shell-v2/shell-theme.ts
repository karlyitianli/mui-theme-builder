import { createTheme, type Theme, type ThemeOptions } from '@mui/material/styles';

import { deriveContainedPrimarySchemeStyle } from '../../domain/components/button-recipe';
import type { PreviewMode } from '../../state/editor-state.types';
import { containedPrimaryVariantForStyle } from '../../theme/component-adapters/button-adapter';
import { DropdownIcon } from '../../theme/dropdown-icon';
import { dropdownIconElement } from '../../theme/dropdown-icon-element';
import { externalLabelComponents } from '../../theme/external-label-components';
import { mergeThemeComponents } from '../../theme/merge-theme-components';
import { paletteColorMain, paletteSettingsToMui } from '../../theme/palette-adapter';
import { shadcnComponents, shadcnPalettes, shadcnTypography } from '../../theme/shadcn-baseline';

// The v2 shell's own theme, built per Karl's insulation rule
// (Nov 25, 2026): editing tokens in the panels must not restyle the
// builder's chrome. Only the preview components and their containing
// cards render under the edited theme; the chrome renders under this
// theme instead.
//
// Nothing in this theme reads the project at all. Karl first allowed
// the edited palette as the one exception, then reversed that the
// same day: even color must not apply to the shell. The palette is
// therefore the fixed shadcn baseline for the active mode (the
// palette adapter with no project settings), so the chrome still
// flips between its own fixed light and dark looks with the
// Light/Dark toggle, but editing any project color changes nothing
// anywhere in the shell. Everything else is fixed too: spacing is a
// fixed 8px base unit, typography is the shell's Inter stack over
// the shadcn type settings, the shape radius is the chrome's 6px,
// and shadows are MUI's defaults. Since Dec 7, 2026 (item 48) the
// Components tab's containing cards are chrome under this rule as
// well: only the demo area inside each card renders under the
// edited theme, never the card itself.
//
// The theme carries its CSS variables under the `shell` prefix
// (cssVarPrefix). That is what makes the insulation hold in the
// browser, not just in the theme object: the preview themes define
// `--mui-*` variables on global selectors (their providers set the
// scheme attribute on <html>), so a chrome theme on the default `mui`
// prefix would have its spacing, radius, and shadow variables
// overridden by whichever preview theme mounted last. Under the
// `shell` prefix the preview themes cannot touch the chrome's
// variables, and the chrome cannot leak into the cards. For the same
// reason, the shared component style strings (which reference
// `var(--mui-palette-*)` for the project theme's own variables) are
// rewritten to the shell prefix in this theme only, so panel
// controls follow the shell palette, never the edited one.
export const SHELL_FONT_FAMILY = [
  'Inter',
  'ui-sans-serif',
  'system-ui',
  '-apple-system',
  'BlinkMacSystemFont',
  '"Segoe UI"',
  'sans-serif',
].join(', ');

// The shared component configs style themselves with the project
// theme's CSS variables (`var(--mui-palette-*)`), which is correct
// under the project theme but would leak the edited palette into the
// chrome here. Rewrite those references to the shell prefix in the
// shell theme's copy only; the shared objects, the project theme,
// and the exported theme.tsx keep the original strings.
function scopeComponentsToShellPrefix(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.replaceAll('var(--mui-', 'var(--shell-');
  }
  if (Array.isArray(value)) {
    return value.map(scopeComponentsToShellPrefix);
  }
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        scopeComponentsToShellPrefix(child),
      ]),
    );
  }
  return value;
}

export function createShellTheme(mode: PreviewMode): Theme {
  const scopedComponents = scopeComponentsToShellPrefix(
    mergeThemeComponents(shadcnComponents, externalLabelComponents),
  ) as ThemeOptions['components'];
  return createTheme({
    cssVariables: { cssVarPrefix: 'shell' },
    palette: paletteSettingsToMui(mode),
    spacing: 8,
    typography: {
      ...shadcnTypography,
      fontFamily: SHELL_FONT_FAMILY,
    },
    shape: {
      borderRadius: 6,
    },
    // The chrome's Menu paper keeps the exact soft shadow it had
    // before Nov 26, 2026, declared here: the shared baseline no
    // longer hand-sets that shadow, because in project themes the
    // foundations menu elevation owns the Menu shadow now. Without
    // this line the chrome's dropdowns would fall back to MUI's
    // elevation-8 shadow and token work would have restyled the shell.
    //
    // The dropdown defaults below are Karl's shell conventions
    // (Dec 5, 2026). Project themes get the Phosphor caret from
    // project-to-theme-options' foundation block; the shell theme is
    // built from the baseline blocks instead, which carry no icon
    // defaults, so shell selects fell back to MUI's filled triangle
    // until the same single definitions were set here: MuiSelect
    // takes the DropdownIcon component and MuiAutocomplete the
    // dropdownIconElement, so every shell select and autocomplete
    // shows the caret. And every shell menu opens directly under
    // its anchor: Popover's default marginThreshold (16) clamps a
    // paper that would land within 16px of a viewport edge, and the
    // panel sits at the window's left edge, so the Font family
    // menu landed 8px right of its field (measured: field x=8,
    // paper clamped to x=16) until the threshold was set to 0 here.
    // Item 37 set the same value on the preset menu itself; this
    // default generalizes it to every menu the shell opens.
    //
    // The MuiButton variant below is Karl's Dec 3, 2026 extension of
    // task 1.6: the shell's own contained primary buttons (the top
    // bar's Export button, the export drawer's Download button)
    // carry the same Dashboard recipe as the Black preset. This is a
    // deliberate change to the shell's own prescribed button style,
    // not project leakage: since task 1.7 the recipe is derived, and
    // here it derives from the shell's own fixed per-mode primary
    // (the baseline palette this theme already carries, #171717 in
    // light mode and #fafafa in dark), through the same derivation
    // the project themes use; the theme still reads nothing from the
    // project, and the insulation rule stands. The shell theme is
    // built per mode, so the recipe's flip is the mode's own derived
    // block as the base style (the dark block when this theme is the
    // dark one), with no scheme selector involved.
    components: mergeThemeComponents(scopedComponents, {
      MuiMenu: {
        defaultProps: { marginThreshold: 0 },
        styleOverrides: {
          paper: {
            boxShadow: '0 8px 24px rgb(0 0 0 / 0.12)',
          },
        },
      },
      // Shell select and autocomplete fields are 32px tall (Dec 6,
      // 2026): the baseline's OutlinedInput minHeight is 36, which
      // used to win over the selects' own height: 30 and left the
      // fields 36px tall, so the height is pinned here and the
      // per-component heights are gone. Only the shell's own
      // OutlinedInputs live under this theme (the three Typography
      // selects and the Templates picker's TextField); every other
      // shell input is an InputBase, and the preview demos render
      // under the project theme, so nothing else moves.
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            height: 32,
            minHeight: 32,
          },
        },
      },
      MuiSelect: {
        defaultProps: { IconComponent: DropdownIcon },
        styleOverrides: {
          // Karl's Dec 6, 2026 caret rule: the 18px caret sits with
          // 7px above and below in the 32px field (7 + 18 + 7 = 32),
          // replacing MUI's top: calc(50% - 0.5em), which reads the
          // inherited 14px font and landed the icon 2px low
          // (measured before the change: top 11px, bottom 7px, in
          // the 36px field). Right stays MUI's 7px. The bottom: 7
          // is documentary as much as positional: for a replaced
          // element with a fixed 18px height, CSS ignores bottom
          // when top and height are set, so top: 7px does the
          // positioning and the 7px bottom gap follows from the
          // arithmetic. The displayed value's line box is 18px
          // too, so the text sits at 7px top and bottom in the
          // 32px field, the same arithmetic as the icon; the
          // root's flex centering does the positioning, the line
          // height sets the box. The baseline's select padding
          // survives the deep merge (pinned in shell-theme.test).
          icon: { top: 7, bottom: 7 },
          select: { lineHeight: '18px' },
        },
      },
      MuiAutocomplete: {
        defaultProps: { popupIcon: dropdownIconElement },
        styleOverrides: {
          // Same 18px line box for the Templates picker's input
          // text. Its caret needs no positioning rule: the
          // endAdornment is transform-centered, so in the 32px
          // field the 22px popup button (18px icon, 2px padding)
          // centers at 5px and the icon at 7px top and bottom
          // (measured before the change: 9px at the 36px height).
          input: { lineHeight: '18px' },
        },
      },
      MuiButton: {
        variants: [
          containedPrimaryVariantForStyle(
            deriveContainedPrimarySchemeStyle(
              paletteColorMain(shadcnPalettes[mode].primary) ?? '',
              mode,
            ),
          ),
        ],
      },
    }),
  });
}
