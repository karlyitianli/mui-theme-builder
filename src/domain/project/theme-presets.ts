import { paletteSettingsToMui } from '../../theme/palette-adapter';
import { createDefaultProject } from './create-default-project';
import { createMuiDefaultProject } from './create-mui-default-project';
import type { ThemeProject } from './theme-project.types';

export type ThemePresetId = 'black' | 'mui-default';

export interface ThemePreset {
  id: ThemePresetId;
  name: string;
  // The four swatch dots the preset row shows for this preset (primary,
  // secondary, surface, divider of its light scheme). They are the
  // preset's identity swatches, shown in both modes, and they are
  // derived from the preset's own factory project through the palette
  // adapter, not a literal copy of its values (audit finding C7): if a
  // preset's palette ever changes, its dots move with it.
  dots: string[];
  createProject: (now?: Date) => ThemeProject;
}

function presetDots(createProject: (now?: Date) => ThemeProject): string[] {
  const palette = paletteSettingsToMui('light', createProject().colorSchemes.light.palette);
  const mainOf = (color: typeof palette.primary): string =>
    color !== undefined && 'main' in color ? (color.main ?? '') : '';
  return [
    mainOf(palette.primary),
    mainOf(palette.secondary),
    palette.background?.paper ?? '',
    palette.divider ?? '',
  ];
}

// The builder's theme presets (Karl's Nov 26, 2026 preset decision).
// "Black" is the shadcn-styled baseline that used to be named "Default"
// (primary #171717, sparse project over the baseline in the theme
// mapping); it was renamed so the name "Default" can mean what it says.
// "Default" stores MUI's actual default theme values explicitly (see
// create-mui-default-project.ts).
//
// A preset is a project factory, nothing more: the project schema
// carries no preset field, and stored projects (IndexedDB, import and
// export) never name the preset they started from. That is also why the
// rename cannot restyle saved work: there is no name to resolve. The
// editor state tracks the active preset for the session only, as a
// display label for the preset row.
//
// The array order is the preset menu's order (the preset row renders
// this list as-is): Default first, Black second (Karl's Dec 4, 2026
// video). Future presets append after those two, keeping their
// relative order.
export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'mui-default',
    name: 'Default',
    dots: presetDots(createMuiDefaultProject),
    createProject: createMuiDefaultProject,
  },
  {
    id: 'black',
    name: 'Black',
    dots: presetDots(createDefaultProject),
    createProject: createDefaultProject,
  },
];

// New projects start on Default, MUI's stock theme (Karl's choice,
// Dec 3, 2026, reversing the Nov 26, 2026 startup-on-Black decision).
export const STARTUP_PRESET_ID: ThemePresetId = 'mui-default';

export function findThemePreset(id: ThemePresetId): ThemePreset {
  return THEME_PRESETS.find((preset) => preset.id === id) ?? THEME_PRESETS[0];
}

// Deep equality over plain project data. An object key whose value is
// undefined counts as absent: an edit can leave an explicit undefined
// behind (clearing the stored font writes font: undefined), and a
// stored undefined is the same fact as a missing key everywhere the
// project is read.
function projectDataEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => projectDataEqual(item, b[index]))
    );
  }
  const aRecord = a as Record<string, unknown>;
  const bRecord = b as Record<string, unknown>;
  const aKeys = Object.keys(aRecord).filter((key) => aRecord[key] !== undefined);
  const bKeys = Object.keys(bRecord).filter((key) => bRecord[key] !== undefined);
  return (
    aKeys.length === bKeys.length &&
    aKeys.every((key) => key in bRecord && projectDataEqual(aRecord[key], bRecord[key]))
  );
}

// Whether a project still matches a preset's factory defaults exactly:
// both color schemes, every token group, the component settings
// (Black's button recipe included). The top bar's Reset is disabled
// while this holds (Karl's Dec 4, 2026 video), so the check is a
// comparison against a fresh factory instance, not a dirty flag: a
// reset, a preset switch, and undoing every edit all land back on a
// factory-equal project and re-disable the button on their own.
//
// The metadata timestamps are excluded from the comparison. The
// factories stamp createdAt and updatedAt at creation and every commit
// bumps updatedAt, so they can never match a fresh factory instance;
// they are bookkeeping, not theme content. The project name stays in:
// a renamed project differs from the factory project a reset would
// restore, so it keeps Reset enabled.
export function isPristineProject(project: ThemeProject, presetId: ThemePresetId): boolean {
  const content = (candidate: ThemeProject) => ({
    ...candidate,
    metadata: { name: candidate.metadata.name },
  });
  return projectDataEqual(content(project), content(findThemePreset(presetId).createProject()));
}
