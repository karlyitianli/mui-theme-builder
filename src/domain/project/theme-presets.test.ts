import { createTheme } from '@mui/material/styles';
import { describe, expect, it } from 'vitest';

import { emitThemeTsx } from '../../generator/emit-theme-tsx';
import { createRuntimeTheme } from '../../theme/create-runtime-theme';
import { projectToThemeOptions } from '../../theme/project-to-theme-options';
import { createDefaultProject } from './create-default-project';
import { createMuiDefaultProject } from './create-mui-default-project';
import { migrateThemeProject } from './migrate-theme-project';
import { isPristineProject, STARTUP_PRESET_ID, THEME_PRESETS } from './theme-presets';

// Karl's preset decisions: the Nov 26, 2026 round renamed the
// shadcn-styled preset "Black" and added a "Default" preset carrying
// MUI's actual default theme values; on Dec 3, 2026 Karl made Default
// the startup preset, reversing the startup-on-Black choice; on
// Dec 4, 2026 his walkthrough video put Default first in the preset
// menu, ahead of Black.
describe('theme presets (Nov 26, 2026)', () => {
  it('registers Default first and Black second, starting on Default', () => {
    expect(THEME_PRESETS.map((preset) => preset.name)).toEqual(['Default', 'Black']);
    expect(THEME_PRESETS.map((preset) => preset.id)).toEqual(['mui-default', 'black']);
    expect(STARTUP_PRESET_ID).toBe('mui-default');
  });

  it('derives the preset dots from each preset\u2019s own light palette (task 4.1, finding C7)', () => {
    // Primary, secondary, surface (background paper), divider of the
    // preset's light scheme, resolved through the palette adapter:
    // the dots are identity swatches, not a literal copy that can go
    // stale. (The old Black literals duplicated the secondary in the
    // surface slot; the resolved paper is #ffffff.)
    expect(THEME_PRESETS[0].dots).toEqual([
      '#1976d2',
      '#9c27b0',
      '#fff',
      'rgba(0, 0, 0, 0.12)',
    ]);
    expect(THEME_PRESETS[1].dots).toEqual(['#171717', '#f5f5f5', '#ffffff', '#e5e5e5']);
  });

  it('the Black project stores the Nov 26 density and shadow configuration', () => {
    const project = createDefaultProject();
    // Comfortable (8px) is stored explicitly; shadows are the None
    // configuration (global 0, elevation on the components).
    expect(project.foundations?.spacing).toBe(8);
    expect(project.foundations?.shadows).toEqual({
      global: 0,
      button: 2,
      card: 1,
      input: 0,
      menu: 8,
    });
    // The palette stays sparse apart from the Grey and Action groups
    // (task 3.6), which both presets store explicitly at MUI's
    // defaults: the baseline in the theme mapping supplies the Black
    // values for everything else, but it carries neither group, so
    // storing them is what keeps the panel, the preview, and the
    // export in agreement, as with the stored foundations.
    for (const mode of ['light', 'dark'] as const) {
      const palette = project.colorSchemes[mode].palette;
      expect(palette?.primary).toBeUndefined();
      expect(palette?.background).toBeUndefined();
      expect(palette?.text).toBeUndefined();
      expect(palette?.divider).toBeUndefined();
      expect(palette?.grey?.[500]).toBe('#9e9e9e');
      expect(Object.keys(palette?.grey ?? {})).toHaveLength(10);
      expect(Object.keys(palette?.action ?? {})).toHaveLength(11);
    }
    expect(project.colorSchemes.light.palette?.action?.active).toBe('rgba(0, 0, 0, 0.54)');
    expect(project.colorSchemes.dark.palette?.action?.active).toBe('#fff');
  });

  it('the Default project stores the None shadow set (Dec 7, 2026)', () => {
    // Karl's Dec 7, 2026 decision: MUI defines no global elevation
    // and no preset, so the Default theme stores the None set (global
    // 0, elevation on the components), and the None pill shows
    // selected. The per-component values are stock MUI's defaults.
    expect(createMuiDefaultProject().foundations?.shadows).toEqual({
      global: 0,
      button: 2,
      card: 1,
      input: 0,
      menu: 8,
    });
  });

  it('a fresh Black project agrees on spacing across panel value, options, runtime theme, and export', () => {
    const project = createDefaultProject();
    // The panel reads foundations.spacing; the theme options, the
    // runtime theme the preview renders, and the exported theme.tsx
    // must all carry the same 8px base. Before Nov 26, 2026 the
    // options omitted spacing for a fresh project and MUI's default
    // silently governed the export instead.
    expect(project.foundations?.spacing).toBe(8);
    expect(projectToThemeOptions(project).spacing).toBe(8);
    // The runtime theme is a CSS-variables theme, so its spacing
    // function returns the variable reference whose fallback is the
    // base unit: 8px, the same value.
    expect(createRuntimeTheme(project).spacing(1)).toBe('var(--mui-spacing, 8px)');
    expect(emitThemeTsx(project)).toContain('spacing: 8');
  });

  it('a fresh Black project agrees on radius across stored value, options, runtime theme, and export (task 5.3)', () => {
    const project = createDefaultProject();
    // Karl's Nov 26, 2026 radius decision: Rounded (8px) is the
    // default radius preset, so the Black project stores 8 and the
    // theme options, the runtime theme the preview renders, and the
    // exported theme.tsx all carry borderRadius 8. Projects that
    // never stored a radius still resolve to the historical 6px
    // fallback. The MUI Default preset is untouched by the decision:
    // it keeps MUI's own 4, pinned against the oracle below.
    expect(project.foundations?.shape?.borderRadius).toBe(8);
    expect(projectToThemeOptions(project).shape?.borderRadius).toBe(8);
    expect(createRuntimeTheme(project).shape.borderRadius).toBe(8);
    expect(emitThemeTsx(project)).toContain('borderRadius: 8');
  });

  it('the Black project leaves textTransform unset and resolves exactly as before (task 1.5)', () => {
    const project = createDefaultProject();
    // Black stores no typography, and task 1.5 stores nothing for it:
    // unset already resolved to MUI's uppercase fill-in for the
    // Button and Overline variants, so the resolved theme is
    // unchanged. (Storing a partial Button variant would not be a
    // no-op: the theme mapping merges variants over the baseline
    // shallowly, so it would drop the baseline's Button line height
    // and letter spacing.)
    expect(project.foundations?.typography).toBeUndefined();
    const options = projectToThemeOptions(project);
    const typography = options.typography as
      | Record<string, { textTransform?: string } | undefined>
      | undefined;
    expect(typography?.button?.textTransform).toBeUndefined();
    expect(typography?.overline).toBeUndefined();
    const theme = createRuntimeTheme(project);
    expect(theme.typography.button.textTransform).toBe('uppercase');
    expect(theme.typography.overline.textTransform).toBe('uppercase');
    // The baseline's Button values still govern the rest of the
    // variant, proving the resolution did not drift.
    expect(theme.typography.button.lineHeight).toBe(1.4);
    expect(theme.typography.button.letterSpacing).toBe(0);
  });
});

describe('the Default preset against a plain createTheme oracle', () => {
  const project = createMuiDefaultProject();
  const theme = createRuntimeTheme(project);

  it('matches MUI palette values for both schemes', () => {
    const roles = ['primary', 'secondary', 'error', 'warning', 'info', 'success'] as const;
    for (const mode of ['light', 'dark'] as const) {
      const oracle = createTheme({ palette: { mode } }).palette;
      const palette = theme.colorSchemes[mode]!.palette;
      for (const role of roles) {
        // Per-value comparison: the CSS-variables runtime palette also
        // carries channel bookkeeping keys the plain oracle lacks.
        expect(palette[role].main).toBe(oracle[role].main);
        expect(palette[role].light).toBe(oracle[role].light);
        expect(palette[role].dark).toBe(oracle[role].dark);
        expect(palette[role].contrastText).toBe(oracle[role].contrastText);
      }
      expect(palette.background.default).toBe(oracle.background.default);
      expect(palette.background.paper).toBe(oracle.background.paper);
      expect(palette.text.primary).toBe(oracle.text.primary);
      expect(palette.text.secondary).toBe(oracle.text.secondary);
      expect(palette.text.disabled).toBe(oracle.text.disabled);
      expect(palette.divider).toBe(oracle.divider);
      // Grey and action (task 3.6): the ramp's stored shades and the
      // full action group match the oracle per mode.
      for (const shade of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const) {
        expect(palette.grey[shade]).toBe(oracle.grey[shade]);
      }
      for (const key of ['active', 'hover', 'hoverOpacity', 'selected', 'selectedOpacity', 'disabled', 'disabledBackground', 'disabledOpacity', 'focus', 'focusOpacity', 'activatedOpacity'] as const) {
        expect(palette.action[key]).toBe(oracle.action[key]);
      }
    }
  });

  it('both presets store the MUI grey and action defaults (task 3.6)', () => {
    for (const createProject of [createDefaultProject, createMuiDefaultProject]) {
      const stored = createProject();
      for (const mode of ['light', 'dark'] as const) {
        const oracle = createTheme({ palette: { mode } }).palette;
        const palette = stored.colorSchemes[mode].palette;
        for (const shade of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const) {
          expect(palette?.grey?.[shade]).toBe(oracle.grey[shade]);
        }
        expect(palette?.action).toEqual({
          active: oracle.action.active,
          hover: oracle.action.hover,
          hoverOpacity: oracle.action.hoverOpacity,
          selected: oracle.action.selected,
          selectedOpacity: oracle.action.selectedOpacity,
          disabled: oracle.action.disabled,
          disabledBackground: oracle.action.disabledBackground,
          disabledOpacity: oracle.action.disabledOpacity,
          focus: oracle.action.focus,
          focusOpacity: oracle.action.focusOpacity,
          activatedOpacity: oracle.action.activatedOpacity,
        });
      }
    }
  });

  it('matches MUI typography: Roboto stack, base size, and variant values', () => {
    const oracle = createTheme().typography;
    // The adapter joins the stack without per-family quotes; compare
    // with the oracle's quotes stripped.
    expect(theme.typography.fontFamily?.replaceAll('"', '')).toBe(
      oracle.fontFamily?.replaceAll('"', ''),
    );
    expect(theme.typography.fontSize).toBe(oracle.fontSize);
    // The builder's model stores variant font sizes in px; the oracle
    // expresses them in rem at the 16px root. Compare the same quantity
    // in px.
    const toPx = (value: string | number | undefined): number => {
      if (value === undefined) throw new Error('expected a font size');
      return typeof value === 'number' ? value : parseFloat(value) * (value.endsWith('rem') ? 16 : 1);
    };
    for (const variant of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'subtitle1', 'subtitle2', 'body1', 'body2', 'caption', 'overline'] as const) {
      expect(toPx(theme.typography[variant].fontSize)).toBe(toPx(oracle[variant].fontSize));
      expect(theme.typography[variant]).toMatchObject({
        fontWeight: oracle[variant].fontWeight,
        lineHeight: oracle[variant].lineHeight,
        letterSpacing: oracle[variant].letterSpacing,
      });
    }
    // The button variant is compared on the same properties as the
    // loop above, and its textTransform now matches the oracle too
    // (the field joined the model with task 1.5; before that the
    // resolved uppercase arrived by MUI's fill-in alone).
    expect(toPx(theme.typography.button.fontSize)).toBe(toPx(oracle.button.fontSize));
    expect(theme.typography.button).toMatchObject({
      fontWeight: oracle.button.fontWeight,
      lineHeight: oracle.button.lineHeight,
      letterSpacing: oracle.button.letterSpacing,
    });
    expect(theme.typography.button.textTransform).toBe(oracle.button.textTransform);
    expect(theme.typography.overline.textTransform).toBe(oracle.overline.textTransform);
    // No other variant carries a textTransform on either side.
    for (const variant of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'subtitle1', 'subtitle2', 'body1', 'body2', 'caption'] as const) {
      expect(theme.typography[variant].textTransform).toBeUndefined();
    }
  });

  it('stores uppercase for Button and Overline only, and the options carry exactly those (task 1.5)', () => {
    const variants = project.foundations?.typography?.variants;
    expect(variants?.button?.textTransform).toBe('uppercase');
    expect(variants?.overline?.textTransform).toBe('uppercase');
    for (const variant of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'subtitle1', 'subtitle2', 'body1', 'body2', 'caption'] as const) {
      expect(variants?.[variant]?.textTransform).toBeUndefined();
    }
    // The emitted options carry the field for exactly those two
    // variants; an unset variant emits no textTransform key at all,
    // so projects that never touch the field emit what they always
    // emitted.
    const options = projectToThemeOptions(project);
    const typography = options.typography as
      | Record<string, { textTransform?: string } | undefined>
      | undefined;
    expect(typography?.button?.textTransform).toBe('uppercase');
    expect(typography?.overline?.textTransform).toBe('uppercase');
    expect(typography?.h1 !== undefined && 'textTransform' in typography.h1).toBe(false);
    expect(typography?.caption !== undefined && 'textTransform' in typography.caption).toBe(
      false,
    );
  });

  it('a stored textTransform agrees across options, runtime theme, and export (task 1.5)', () => {
    const options = projectToThemeOptions(project);
    const typography = options.typography as
      | Record<string, { textTransform?: string } | undefined>
      | undefined;
    expect(typography?.button?.textTransform).toBe('uppercase');
    expect(theme.typography.button.textTransform).toBe('uppercase');
    expect(theme.typography.overline.textTransform).toBe('uppercase');
    expect(emitThemeTsx(project)).toContain("textTransform: 'uppercase'");
  });

  it('matches MUI breakpoints, transitions, and z-index (task 3.5)', () => {
    const oracle = createTheme();
    expect(theme.breakpoints.values).toEqual(oracle.breakpoints.values);
    expect(theme.transitions.duration).toEqual(oracle.transitions.duration);
    expect(theme.transitions.easing).toEqual(oracle.transitions.easing);
    expect(theme.zIndex).toEqual(oracle.zIndex);
    // Both presets store the MUI defaults for the three groups: for
    // Default they are the point, for Black they keep the Other panel,
    // the preview, and the export in agreement.
    for (const createProject of [createDefaultProject, createMuiDefaultProject]) {
      const foundations = createProject().foundations;
      expect(foundations?.breakpoints).toEqual(oracle.breakpoints.values);
      expect(foundations?.transitions?.duration).toEqual(oracle.transitions.duration);
      expect(foundations?.transitions?.easing).toEqual(oracle.transitions.easing);
      expect(foundations?.zIndex).toEqual(oracle.zIndex);
    }
  });

  it('matches MUI spacing, radius, and component default elevations', () => {
    const options = projectToThemeOptions(project);
    expect(options.spacing).toBe(8);
    expect(options.shape?.borderRadius).toBe(4);
    const paper = options.components?.MuiPaper as { defaultProps?: { elevation?: number } };
    const card = options.components?.MuiCard as {
      defaultProps?: { elevation?: number };
      styleOverrides?: { root?: { borderRadius?: number } };
    };
    const button = options.components?.MuiButton as {
      defaultProps?: { disableElevation?: boolean };
    };
    const menu = options.components?.MuiMenu as {
      defaultProps?: { slotProps?: { paper?: { elevation?: number } } };
    };
    // Karl's Dec 7, 2026 decision: MUI defines no global elevation
    // and no preset, so the Default theme stores the None set and
    // Paper defaults to 0 in the builder's model. That is a deliberate
    // deviation from a plain createTheme, whose Paper defaults to 1:
    // a bare Paper renders flat under the exported theme where stock
    // MUI would lift it. The component defaults still match stock
    // exactly (Button 2 via disableElevation off, Card 1, Menu 8).
    expect(paper.defaultProps?.elevation).toBe(0);
    expect(card.defaultProps?.elevation).toBe(1);
    expect(card.styleOverrides?.root?.borderRadius).toBe(4);
    expect(button.defaultProps?.disableElevation).toBe(false);
    expect(menu.defaultProps?.slotProps?.paper?.elevation).toBe(8);
  });
});

// The rename safety net: stored projects never carried a preset name
// (the schema has no preset field), so nothing resolves "Default" to a
// factory on load. What migration must guarantee instead is that a
// project saved in the pre-rename shape keeps its stored values: its
// Medium shadows stay Medium, and it only gains the keys invented
// since (the menu elevation, and the legacy 4px spacing it was always
// displayed with).
describe('preset rename and saved projects', () => {
  it('a project saved before the rename keeps its stored values through migration', () => {
    const preRenameProject = {
      schemaVersion: 1,
      builderVersion: '0.0.0',
      targetMuiVersion: '9.3.1',
      metadata: {
        name: 'Untitled theme',
        createdAt: '2026-11-25T00:00:00.000Z',
        updatedAt: '2026-11-25T00:00:00.000Z',
      },
      colorSchemes: { light: {}, dark: {} },
      foundations: {
        shape: { cardBorderRadius: 12 },
        shadows: { global: 2, button: 2, card: 1, input: 0 },
      },
    };
    const result = migrateThemeProject(preRenameProject);
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.migrated).toBe(true);
    expect(result.project.foundations?.shadows).toEqual({
      global: 2,
      button: 2,
      card: 1,
      input: 0,
      menu: 8,
    });
    expect(result.project.foundations?.spacing).toBe(4);
  });

  it('both preset projects round-trip through migration unchanged', () => {
    for (const createProject of [createDefaultProject, createMuiDefaultProject]) {
      const result = migrateThemeProject(createProject());
      expect(result.success).toBe(true);
      if (!result.success) continue;
      expect(result.migrated).toBe(false);
    }
  });
});

// Task 1.6 (Dec 3, 2026): Black's contained primary button recipe,
// ported from the MUI Dashboard template's "Get the discount" button
// (mui/material-ui v9.6.0, shared-theme/customizations/inputs.tsx,
// the MuiButton contained primary variant; gray scale resolved from
// themePrimitives.ts in the same folder). Black only: the recipe is
// an opt-in marker the Black factory stores and the Default factory
// omits, so Default's options must contain none of it. (Re-pinned
// Dec 3, 2026 after Karl's baseline flag: the Default preset now
// builds on the stock-mui path in projectToThemeOptions, and the
// exclusion still holds there because the recipe is absent from its
// project data; the adapter emits the variant only when the marker
// is present.)
//
// Task 1.7 (Dec 4, 2026): the variant's values are derived from the
// project's per-scheme primaries at theme-build time, not stored.
// Black's primaries are achromatic (#171717 light, #fafafa dark), so
// the pins below are the derivation's neutral output: the original
// recipe's lightnesses with its slate tint (hue 220, saturation 20
// to 35) replaced by the primaries' own zero saturation. Preview and
// export both build from projectToThemeOptions, so pinning the
// options pins both.
describe('Black contained primary button recipe (tasks 1.6 and 1.7)', () => {
  it('Black options carry the derived recipe as a MuiButton contained primary variant, both schemes', () => {
    const options = projectToThemeOptions(createDefaultProject());
    const button = options.components?.MuiButton as {
      variants?: Array<{ props: unknown; style: Record<string, unknown> }>;
    };
    expect(button.variants).toEqual([
      {
        props: { color: 'primary', variant: 'contained' },
        style: {
          // Light scheme: white text on the dark gradient derived
          // from #171717 (3% base, 25% to 6% gradient, 25% border,
          // 35% top inset, black bottom inset), no drop shadow.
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
          // Dark scheme, under the selector key applyStyles('dark')
          // produces for this builder's colorSchemeSelector: the
          // mirror flip, dark text on the light gradient derived
          // from #fafafa (97% base, 94% to 97% gradient, 97% border,
          // 80% bottom inset).
          '*:where([data-dark]) &': {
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
      },
    ]);
  });

  it('Default options contain none of the recipe', () => {
    const options = projectToThemeOptions(createMuiDefaultProject());
    const button = options.components?.MuiButton as Record<string, unknown>;
    expect('variants' in button).toBe(false);
    expect(JSON.stringify(options.components)).not.toContain('hsl(220');
  });

  it('the Black export carries the derived recipe and the Default export does not', () => {
    const blackExport = emitThemeTsx(createDefaultProject());
    expect(blackExport).toContain("backgroundColor: 'hsl(0, 0%, 3%)'");
    expect(blackExport).toContain("backgroundColor: 'hsl(0, 0%, 97%)'");
    expect(blackExport).toContain("'*:where([data-dark]) &'");
    expect(emitThemeTsx(createMuiDefaultProject())).not.toContain('hsl(220');
  });

  it("editing Black's primary restyles the button in the options and the export, with no other edit (task 1.7)", () => {
    // Karl's Dec 4, 2026 video complaint: set primary to red and the
    // button stayed dark grey. The stored project below differs
    // from the Black factory only in the light primary.
    const black = createDefaultProject();
    const redPrimary = {
      ...black,
      colorSchemes: {
        ...black.colorSchemes,
        light: {
          palette: { ...black.colorSchemes.light.palette, primary: { main: '#ff0000' } },
        },
      },
    };
    const options = projectToThemeOptions(redPrimary);
    const button = options.components?.MuiButton as {
      variants?: Array<{ props: unknown; style: Record<string, unknown> }>;
    };
    const style = button.variants?.[0]?.style;
    expect(style?.backgroundColor).toBe('hsl(0, 100%, 44%)');
    expect(style?.backgroundImage).toBe(
      'linear-gradient(to bottom, hsl(0, 57%, 66%), hsl(0, 86%, 47%))',
    );
    // The dark scheme still derives from its own (unedited) primary.
    expect(style?.['*:where([data-dark]) &']).toMatchObject({
      backgroundColor: 'hsl(0, 0%, 97%)',
    });
    expect(emitThemeTsx(redPrimary)).toContain("backgroundColor: 'hsl(0, 100%, 44%)'");
  });
});
// The Default preset resolves to plain createTheme: Karl's Dec 3, 2026
// choice ("truly", buttons included). The oracle is MUI's own
// createTheme called with no options.
describe('the Default preset resolves to stock MUI', () => {
  it('carries the stock-mui baseline with none of the builder baseline around it', () => {
    const project = createMuiDefaultProject();
    expect(project.baseline).toBe('stock-mui');

    const runtime = createRuntimeTheme(project);
    const oracle = createTheme();

    // The baseline's ripple kill switch and button style overrides are
    // gone, so buttons are MUI's own, uppercase typography included.
    expect(runtime.components?.MuiButtonBase).toBeUndefined();
    expect(runtime.components?.MuiButton?.styleOverrides?.root).toBeUndefined();
    expect(runtime.typography.button.textTransform).toBe(oracle.typography.button.textTransform);
    expect(runtime.typography.button.fontWeight).toBe(oracle.typography.button.fontWeight);
    expect(runtime.typography.button.letterSpacing).toBe(oracle.typography.button.letterSpacing);
    expect(runtime.shape.borderRadius).toBe(oracle.shape.borderRadius);
    // Radius (Dec 6, 2026): stock MUI defines exactly one radius
    // value, shape.borderRadius 4, and no per-component radius at
    // all, so the oracle's components carry no radius-bearing
    // overrides and the Default project's resolved radius matches
    // the oracle exactly. One pre-existing deviation in the emitted
    // options, not the resolved values: the builder's model always
    // applies the card radius explicitly, so the runtime theme
    // carries a MuiCard root borderRadius 4 (pinned in the spacing
    // and radius test above) that stock MUI would not emit; it
    // resolves to the same 4px, so the stored values stay as they are.
    expect(oracle.shape.borderRadius).toBe(4);
    expect(oracle.components?.MuiCard).toBeUndefined();
    expect(oracle.components?.MuiButton?.styleOverrides?.root).toBeUndefined();
    expect(oracle.components?.MuiInputBase?.styleOverrides?.root).toBeUndefined();
    expect(runtime.components?.MuiCard?.styleOverrides?.root).toMatchObject({ borderRadius: 4 });
  });
});

// The pristine check behind the top bar Reset's disabled state (Batch
// A of Karl's Dec 4, 2026 video): a project counts as pristine exactly
// when it still matches the active preset's factory defaults.
describe('isPristineProject (Dec 4, 2026)', () => {
  it('a fresh factory project is pristine for its own preset, and only that one', () => {
    expect(isPristineProject(createDefaultProject(), 'black')).toBe(true);
    expect(isPristineProject(createMuiDefaultProject(), 'mui-default')).toBe(true);
    expect(isPristineProject(createDefaultProject(), 'mui-default')).toBe(false);
    expect(isPristineProject(createMuiDefaultProject(), 'black')).toBe(false);
  });

  it('the metadata timestamps never break pristineness', () => {
    // Two factory instances are stamped at different moments, and every
    // commit bumps updatedAt; neither fact is theme content.
    const project = createMuiDefaultProject(new Date('2026-01-01T00:00:00.000Z'));
    const bumped = {
      ...project,
      metadata: { ...project.metadata, updatedAt: '2026-12-04T00:00:00.000Z' },
    };
    expect(isPristineProject(bumped, 'mui-default')).toBe(true);
  });

  it('any stored edit breaks pristineness, in either scheme or any token group', () => {
    const black = createDefaultProject();
    const blackEdited = {
      ...black,
      foundations: { ...black.foundations, spacing: 12 },
    };
    expect(isPristineProject(blackEdited, 'black')).toBe(false);

    const muiDefault = createMuiDefaultProject();
    const darkEdited = {
      ...muiDefault,
      colorSchemes: {
        ...muiDefault.colorSchemes,
        dark: {
          palette: {
            ...muiDefault.colorSchemes.dark.palette,
            primary: { main: '#ff0000', light: '#e3f2fd', dark: '#42a5f5', contrastText: '#fff' },
          },
        },
      },
    };
    expect(isPristineProject(darkEdited, 'mui-default')).toBe(false);
  });

  it("Black's button recipe is part of the comparison", () => {
    const black = createDefaultProject();
    expect(black.components?.button?.containedPrimaryRecipe).toBeDefined();
    const recipeDropped = { ...black, components: {} };
    expect(isPristineProject(recipeDropped, 'black')).toBe(false);
  });

  it('a renamed project is not pristine: the name is factory content too', () => {
    const project = createMuiDefaultProject();
    const renamed = {
      ...project,
      metadata: { ...project.metadata, name: 'My theme' },
    };
    expect(isPristineProject(renamed, 'mui-default')).toBe(false);
  });
});
