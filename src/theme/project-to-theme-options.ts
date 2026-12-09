import type { ColorSystemOptions, PaletteOptions, ThemeOptions } from '@mui/material/styles';

import type { ThemeProject } from '../domain/project';
import {
  DEFAULT_BORDER_RADIUS,
  DEFAULT_CARD_BORDER_RADIUS,
  resolveBreakpoints,
  resolveShadows,
  resolveTransitionDuration,
  resolveTransitionEasing,
  resolveZIndex,
} from '../domain/foundation-defaults';
import { externalLabelComponents } from './external-label-components';
import { DropdownIcon } from './dropdown-icon';
import { dropdownIconElement } from './dropdown-icon-element';
import { buttonSettingsToMui } from './component-adapters/button-adapter';
import { selectSettingsToMui } from './component-adapters/select-adapter';
import { textFieldSettingsToMui } from './component-adapters/text-field-adapter';
import { paletteColorMain, paletteSettingsToMui } from './palette-adapter';
import { typographySettingsToMui } from './typography-adapter';
import { mergeThemeComponents } from './merge-theme-components';
import { shadcnComponents, shadcnTypography } from './shadcn-baseline';

export function projectToThemeOptions(project: ThemeProject): ThemeOptions {
  const { foundations } = project;
  // A stock-MUI project (the Default preset, Dec 3, 2026) builds on plain
  // createTheme: the shadcn-styled baseline typography and component
  // overrides, the external-label treatment, and the Phosphor dropdown
  // icon all stay out, so buttons and every other component carry MUI's
  // own defaults. The stored foundations and component settings still
  // apply through the blocks below.
  const stockMui = project.baseline === 'stock-mui';
  // The schemes' resolved palettes, computed once: the button
  // adapter derives the contained primary recipe (task 1.7) from
  // each scheme's resolved primary main, the same values the
  // colorSchemes block below carries, so the recipe variant in the
  // options always matches the palette it ships beside.
  const lightPalette = paletteSettingsToMui('light', project.colorSchemes.light.palette);
  const darkPalette = paletteSettingsToMui('dark', project.colorSchemes.dark.palette);
  // The Data Grid's lines (item 61, Dec 8, 2026): MUI derives
  // palette.TableCell.border from the divider, lightening it 88%
  // toward white in light mode and darkening it 68% toward black
  // in dark mode (createThemeWithVars), so under the Black theme's
  // pale divider (#e5e5e5 / #262626) the grid's lines land at
  // near-white / near-black and all but vanish, while the preview's
  // outlined inputs carry the divider itself as their resting
  // border (the baseline's MuiOutlinedInput override). A
  // shadcn-baseline project therefore points the table border at
  // the divider, so the grid's lines match the input borders in
  // both modes. The value is the scheme's own resolved divider, so
  // it moves with the token; MUI's setColor guard leaves an
  // explicit border alone. A stock-MUI project keeps MUI's
  // derivation untouched: its divider already resolves to the
  // stock table border. The Table demo's row lines take the same
  // value, since MuiTableCell borders read TableCell.border too.
  // (TableCell lives on the color-scheme palette, not on
  // PaletteOptions, so the helper returns that type.)
  const tableCellBorder = (palette: PaletteOptions): ColorSystemOptions['palette'] =>
    stockMui || palette.divider === undefined
      ? {}
      : { TableCell: { border: palette.divider } };
  const buttonComponents = buttonSettingsToMui(project.components?.button, {
    light: paletteColorMain(lightPalette.primary),
    dark: paletteColorMain(darkPalette.primary),
  });
  const textFieldComponents = textFieldSettingsToMui(project.components?.textField);
  const selectComponents = selectSettingsToMui(project.components?.select);

  // Foundation shadows and the card radius (Phase 5 model homes). Paper
  // carries the global elevation, Card its own elevation and the card
  // radius, Button elevation maps to MUI's disableElevation switch (its
  // contained shadow then comes from the theme's shadow scale), the
  // Menu paper's elevation comes from the menu shadow (Karl's Nov 26,
  // 2026 decision: the foundations own the Menu shadow now, so the
  // baseline MuiMenu override keeps only its border, radius, and offset),
  // the Autocomplete dropdown paper follows the same menu elevation so
  // the two dropdowns keep the matched treatment Karl locked on
  // Nov 25, 2026 (the baseline no longer hand-sets either shadow), and
  // an input elevation of 0 pins the outlined input's box shadow to
  // none.
  // Explicit component settings merge after this block, so a Button or
  // TextField setting the user made still wins over the foundation value.
  // The block also carries Karl's dropdown default: Select and
  // Autocomplete use the Phosphor caret-down (dropdown-icon.tsx). The
  // Select adapter's defaultProps merge per key after this block, so the
  // caret survives unless a project's Select settings ever name their own
  // IconComponent (the typed settings model has no such field today).
  const shadows = resolveShadows(foundations?.shadows);
  const cardBorderRadius = foundations?.shape?.cardBorderRadius ?? DEFAULT_CARD_BORDER_RADIUS;
  const foundationComponents: ThemeOptions['components'] = {
    MuiPaper: { defaultProps: { elevation: shadows.global } },
    MuiCard: {
      defaultProps: { elevation: shadows.card },
      styleOverrides: { root: { borderRadius: cardBorderRadius } },
    },
    MuiButton: { defaultProps: { disableElevation: shadows.button === 0 } },
    MuiMenu: {
      defaultProps: { slotProps: { paper: { elevation: shadows.menu } } },
    },
    // The dropdown icon is a shadcn-look choice, not shadow-driven, so a
    // stock-MUI project keeps MUI's own caret.
    ...(stockMui ? {} : { MuiSelect: { defaultProps: { IconComponent: DropdownIcon } } }),
    ...(stockMui
      ? {
          MuiAutocomplete: {
            defaultProps: { slotProps: { paper: { elevation: shadows.menu } } },
          },
        }
      : {
          MuiAutocomplete: {
            defaultProps: {
              popupIcon: dropdownIconElement,
              slotProps: { paper: { elevation: shadows.menu } },
            },
          },
        }),
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          boxShadow:
            shadows.input === 0
              ? 'none'
              : `0 ${shadows.input}px ${shadows.input * 2}px rgba(0, 0, 0, 0.15)`,
        },
      },
    },
  };

  return {
    // An explicit selector lets the preview toggle override the operating
    // system preference. MUI's default media selector would otherwise keep a
    // dark-system user in dark mode even when the editor selects light.
    cssVariables: { colorSchemeSelector: 'data' },
    colorSchemes: {
      light: { palette: { ...lightPalette, ...tableCellBorder(lightPalette) } },
      dark: { palette: { ...darkPalette, ...tableCellBorder(darkPalette) } },
    },
    shape: { borderRadius: foundations?.shape?.borderRadius ?? DEFAULT_BORDER_RADIUS },
    ...(foundations?.spacing === undefined ? {} : { spacing: foundations.spacing }),
    // The Other tab's groups (task 3.5). Both factories and migration
    // store the full groups (MUI's defaults until edited), and the
    // resolvers fill any key a sparse project omits, so the options
    // always carry all three blocks and the panel, the preview, and
    // the export agree. Breakpoints emit values only: the unit and
    // step stay at MUI's defaults, as in the project model.
    breakpoints: { values: resolveBreakpoints(foundations?.breakpoints) },
    transitions: {
      duration: resolveTransitionDuration(foundations?.transitions?.duration),
      easing: resolveTransitionEasing(foundations?.transitions?.easing),
    },
    zIndex: resolveZIndex(foundations?.zIndex),
    ...(stockMui
      ? (foundations?.typography === undefined
          ? {}
          : { typography: typographySettingsToMui(foundations.typography) })
      : {
          typography:
            foundations?.typography === undefined
              ? shadcnTypography
              : { ...shadcnTypography, ...typographySettingsToMui(foundations.typography) },
        }),
    components: mergeThemeComponents(
      ...(stockMui ? [] : [shadcnComponents, externalLabelComponents]),
      foundationComponents,
      buttonComponents,
      selectComponents,
      textFieldComponents,
    ),
  };
}
