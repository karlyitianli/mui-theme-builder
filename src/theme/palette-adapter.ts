import { createTheme, type Palette, type PaletteOptions } from '@mui/material/styles';

import { resolveAction, resolveGrey } from '../domain/palette-defaults';
import type {
  PaletteColorSettings,
  PaletteSettings,
  SemanticColorRole,
} from '../domain/palette.types';
import { shadcnPalettes } from './shadcn-baseline';

function mergePaletteColor(
  baseline: PaletteOptions['primary'],
  override?: PaletteColorSettings,
): PaletteOptions['primary'] {
  if (override === undefined) return baseline;
  return { ...(baseline ?? {}), ...override };
}

export function paletteSettingsToMui(
  mode: 'light' | 'dark',
  settings?: PaletteSettings,
): PaletteOptions {
  const baseline = shadcnPalettes[mode];
  return {
    ...baseline,
    ...settings,
    mode,
    primary: mergePaletteColor(baseline.primary, settings?.primary),
    secondary: mergePaletteColor(baseline.secondary, settings?.secondary),
    error: mergePaletteColor(baseline.error, settings?.error),
    ...(baseline.warning === undefined && settings?.warning === undefined
      ? {}
      : { warning: mergePaletteColor(baseline.warning, settings?.warning) }),
    ...(baseline.info === undefined && settings?.info === undefined
      ? {}
      : { info: mergePaletteColor(baseline.info, settings?.info) }),
    ...(baseline.success === undefined && settings?.success === undefined
      ? {}
      : { success: mergePaletteColor(baseline.success, settings?.success) }),
    background: { ...baseline.background, ...settings?.background },
    text: { ...baseline.text, ...settings?.text },
    // Grey and action (task 3.6) emit resolved in full: the baseline
    // carries neither group, so a sparse project's stored shades merge
    // over MUI's defaults here, exactly the values its theme resolved
    // to before the groups had model homes. The panel, the preview,
    // and the export therefore agree on every shade and action value.
    grey: resolveGrey(settings?.grey),
    action: resolveAction(mode, settings?.action),
  };
}

// The main of a palette color options object, narrowed past the
// Partial<Color> arm of the PaletteColorOptions union (which carries
// shade keys instead of main). The same guard theme-presets uses for
// its dots, shared from here.
export function paletteColorMain(color: PaletteOptions['primary']): string | undefined {
  return color !== undefined && 'main' in color ? color.main : undefined;
}

// MUI's own built-in palette per mode, created lazily on first use. The
// baseline above carries no warning, info, or success, so for those
// roles the effective main of an unedited project is MUI's default;
// sourcing it from createTheme keeps this from drifting from what the
// theme build will actually use.
let muiDefaultPalettes: Record<'light' | 'dark', Palette> | undefined;

function muiDefaultPalette(mode: 'light' | 'dark'): Palette {
  muiDefaultPalettes ??= {
    light: createTheme().palette,
    dark: createTheme({ palette: { mode: 'dark' } }).palette,
  };
  return muiDefaultPalettes[mode];
}

// The main a semantic role effectively has when the project stores none:
// the baseline main where the baseline defines one, otherwise MUI's
// built-in default for the mode. The editor reducer seeds a stored
// settings object with this when a light or dark variant is pinned on a
// role the project has never stored, since PaletteColorSettings
// requires a main.
export function semanticColorMainDefault(
  mode: 'light' | 'dark',
  role: SemanticColorRole,
): string {
  const baseline = shadcnPalettes[mode][role];
  const baselineMain =
    baseline !== undefined && typeof baseline === 'object' && 'main' in baseline
      ? baseline.main
      : undefined;
  return baselineMain ?? muiDefaultPalette(mode)[role].main;
}
