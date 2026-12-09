import {
  findThemePreset,
  STARTUP_PRESET_ID,
  type ThemeProject,
} from '../domain/project';
import type { PaletteColorSettings } from '../domain/palette.types';
import type { TypographyStyle } from '../domain/value.types';
import { semanticColorMainDefault } from '../theme/palette-adapter';
import type { EditorAction, EditorSection, EditorState } from './editor-state.types';

const HISTORY_LIMIT = 50;

// History coalescing (task 9.3): consecutive commits of the same
// token-edit action within this window share one undo step. A drag
// already commits once (the picker holds its draft until pointer-up),
// but repeated discrete edits, a hex typed twice, palette picks in
// quick succession, stepper taps, land one per dispatch without this.
// Only the token-edit actions coalesce, and only with an identical
// predecessor: a rename, a reset, a preset load, or a different edit
// always pushes its own entry, so undo never skips a state the user
// meant as a step. Undo, redo, restore, replace, and the mode and
// section switches clear the tracker, so a later edit never merges
// across them: without that, an edit made right after an undo could
// coalesce against the undone commit and leave itself with no undo
// step at all.
const HISTORY_COALESCE_MS = 500;

const COALESCIBLE_HISTORY_ACTIONS: ReadonlySet<string> = new Set([
  'set-semantic-color',
  'clear-semantic-color-variant',
  'set-surface-color',
  'set-grey-color',
  'set-action-color',
  'set-action-opacity',
  'set-base-font-size',
  'set-google-font',
  'set-typography-variant',
  'set-border-radius',
  'set-card-border-radius',
  'set-spacing',
  'set-shadow-elevation',
  'set-shadows',
  'set-breakpoint',
  'set-transition-duration',
  'set-transition-easing',
  'set-z-index',
  'set-button-settings',
  'set-text-field-settings',
  'set-select-settings',
]);

export function createInitialEditorState(): EditorState {
  return {
    activeMode: 'light',
    activePreset: STARTUP_PRESET_ID,
    activeSection: 'palette',
    future: [],
    past: [],
    project: findThemePreset(STARTUP_PRESET_ID).createProject(),
    hydrated: false,
    lastCommitAt: 0,
    lastCommitAction: null,
  };
}

function withUpdatedTimestamp(project: ThemeProject): ThemeProject {
  return {
    ...project,
    metadata: {
      ...project.metadata,
      updatedAt: new Date().toISOString(),
    },
  };
}

function commitProject(state: EditorState, project: ThemeProject, actionType: string): EditorState {
  const now = Date.now();
  const coalesce =
    COALESCIBLE_HISTORY_ACTIONS.has(actionType) &&
    state.lastCommitAction === actionType &&
    now - state.lastCommitAt < HISTORY_COALESCE_MS;
  return {
    ...state,
    future: [],
    past: coalesce
      ? state.past
      : [...state.past.slice(-(HISTORY_LIMIT - 1)), state.project],
    project: withUpdatedTimestamp(project),
    lastCommitAt: now,
    lastCommitAction: actionType,
  };
}

function resetSection(project: ThemeProject, section: EditorSection, mode: 'light' | 'dark') {
  if (section === 'palette') {
    return {
      ...project,
      colorSchemes: {
        ...project.colorSchemes,
        [mode]: {},
      },
    };
  }

  if (section === 'typography' || section === 'foundation') {
    const foundations = { ...project.foundations };
    if (section === 'typography') delete foundations.typography;
    if (section === 'foundation') {
      delete foundations.shape;
      delete foundations.spacing;
      delete foundations.interactions;
      delete foundations.shadows;
      delete foundations.breakpoints;
      delete foundations.transitions;
      delete foundations.zIndex;
    }

    return {
      ...project,
      foundations: Object.keys(foundations).length > 0 ? foundations : undefined,
    };
  }

  const components = { ...project.components };
  delete components[section];
  return {
    ...project,
    components: Object.keys(components).length > 0 ? components : undefined,
  };
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'set-active-mode':
      return { ...state, activeMode: action.mode, lastCommitAt: 0, lastCommitAction: null };
    case 'set-active-section':
      return { ...state, activeSection: action.section, lastCommitAt: 0, lastCommitAction: null };
    case 'rename-project': {
      const name = action.name.trim();
      if (!name || name === state.project.metadata.name) return state;
      return commitProject(state, {
        ...state.project,
        metadata: { ...state.project.metadata, name },
      }, 'rename-project');
    }
    case 'set-semantic-color': {
      const scheme = state.project.colorSchemes[action.mode];
      const variant = action.variant ?? 'main';
      const current = scheme.palette?.[action.role];
      if (current?.[variant] === action.color) return state;
      // PaletteColorSettings requires a main, so pinning a variant on a
      // role the project has never stored seeds main with the role's
      // current effective main (the baseline or MUI default the theme
      // build would have used), leaving the visible main unchanged.
      const nextSettings: PaletteColorSettings = {
        ...(current ?? { main: semanticColorMainDefault(action.mode, action.role) }),
      };
      nextSettings[variant] = action.color;
      return commitProject(state, {
        ...state.project,
        colorSchemes: {
          ...state.project.colorSchemes,
          [action.mode]: {
            ...scheme,
            palette: {
              ...scheme.palette,
              [action.role]: nextSettings,
            },
          },
        },
      }, 'set-semantic-color');
    }
    case 'clear-semantic-color-variant': {
      const scheme = state.project.colorSchemes[action.mode];
      const current = scheme.palette?.[action.role];
      if (current === undefined || current[action.variant] === undefined) return state;
      const nextSettings: PaletteColorSettings = { ...current };
      delete nextSettings[action.variant];
      return commitProject(state, {
        ...state.project,
        colorSchemes: {
          ...state.project.colorSchemes,
          [action.mode]: {
            ...scheme,
            palette: {
              ...scheme.palette,
              [action.role]: nextSettings,
            },
          },
        },
      }, 'clear-semantic-color-variant');
    }
    case 'set-surface-color': {
      const scheme = state.project.colorSchemes[action.mode];
      const current =
        action.role === 'divider'
          ? scheme.palette?.divider
          : action.role === 'background.default'
            ? scheme.palette?.background?.default
            : action.role === 'background.paper'
              ? scheme.palette?.background?.paper
              : action.role === 'text.primary'
                ? scheme.palette?.text?.primary
                : action.role === 'text.secondary'
                  ? scheme.palette?.text?.secondary
                  : scheme.palette?.text?.disabled;
      if (current === action.color) return state;
      let palette = { ...scheme.palette };
      if (action.role === 'divider') {
        palette = { ...palette, divider: action.color };
      } else if (action.role.startsWith('background.')) {
        const token = action.role === 'background.default' ? 'default' : 'paper';
        palette = { ...palette, background: { ...palette.background, [token]: action.color } };
      } else {
        const token = action.role.slice(5) as 'primary' | 'secondary' | 'disabled';
        palette = { ...palette, text: { ...palette.text, [token]: action.color } };
      }
      return commitProject(state, {
        ...state.project,
        colorSchemes: {
          ...state.project.colorSchemes,
          [action.mode]: { ...scheme, palette },
        },
      }, 'set-surface-color');
    }
    case 'set-grey-color': {
      const scheme = state.project.colorSchemes[action.mode];
      if (scheme.palette?.grey?.[action.shade] === action.color) return state;
      return commitProject(state, {
        ...state.project,
        colorSchemes: {
          ...state.project.colorSchemes,
          [action.mode]: {
            ...scheme,
            palette: {
              ...scheme.palette,
              grey: { ...scheme.palette?.grey, [action.shade]: action.color },
            },
          },
        },
      }, 'set-grey-color');
    }
    case 'set-action-color': {
      const scheme = state.project.colorSchemes[action.mode];
      if (scheme.palette?.action?.[action.key] === action.color) return state;
      return commitProject(state, {
        ...state.project,
        colorSchemes: {
          ...state.project.colorSchemes,
          [action.mode]: {
            ...scheme,
            palette: {
              ...scheme.palette,
              action: { ...scheme.palette?.action, [action.key]: action.color },
            },
          },
        },
      }, 'set-action-color');
    }
    case 'set-action-opacity': {
      const scheme = state.project.colorSchemes[action.mode];
      if (scheme.palette?.action?.[action.key] === action.value) return state;
      return commitProject(state, {
        ...state.project,
        colorSchemes: {
          ...state.project.colorSchemes,
          [action.mode]: {
            ...scheme,
            palette: {
              ...scheme.palette,
              action: { ...scheme.palette?.action, [action.key]: action.value },
            },
          },
        },
      }, 'set-action-opacity');
    }
    case 'set-base-font-size':
      if (state.project.foundations?.typography?.fontSize === action.value) return state;
      return commitProject(state, {
        ...state.project,
        foundations: {
          ...state.project.foundations,
          typography: { ...state.project.foundations?.typography, fontSize: action.value },
        },
      }, 'set-base-font-size');
    case 'set-google-font':
      return commitProject(state, {
        ...state.project,
        foundations: {
          ...state.project.foundations,
          typography: {
            ...state.project.foundations?.typography,
            font: action.font,
          },
        },
      }, 'set-google-font');
    case 'set-typography-variant': {
      const typography = state.project.foundations?.typography;
      const nextVariant: TypographyStyle = {
        ...typography?.variants?.[action.variant],
        ...action.patch,
      };
      // A patch that names textTransform with no value is the panel's
      // Auto choice: the key leaves the stored variant entirely (the
      // delete pattern the semantic color clear uses), so the emitted
      // options omit it and MUI's own defaults apply, exactly as if
      // the field had never been set.
      if ('textTransform' in action.patch && action.patch.textTransform === undefined) {
        delete nextVariant.textTransform;
      }
      return commitProject(state, {
        ...state.project,
        foundations: {
          ...state.project.foundations,
          typography: {
            ...typography,
            variants: {
              ...typography?.variants,
              [action.variant]: nextVariant,
            },
          },
        },
      }, 'set-typography-variant');
    }
    case 'set-border-radius':
      if (state.project.foundations?.shape?.borderRadius === action.value) return state;
      return commitProject(state, {
        ...state.project,
        foundations: {
          ...state.project.foundations,
          shape: { ...state.project.foundations?.shape, borderRadius: action.value },
        },
      }, 'set-border-radius');
    case 'set-card-border-radius':
      if (state.project.foundations?.shape?.cardBorderRadius === action.value) return state;
      return commitProject(state, {
        ...state.project,
        foundations: {
          ...state.project.foundations,
          shape: { ...state.project.foundations?.shape, cardBorderRadius: action.value },
        },
      }, 'set-card-border-radius');
    case 'set-shadow-elevation': {
      if (state.project.foundations?.shadows?.[action.target] === action.value) return state;
      return commitProject(state, {
        ...state.project,
        foundations: {
          ...state.project.foundations,
          shadows: { ...state.project.foundations?.shadows, [action.target]: action.value },
        },
      }, 'set-shadow-elevation');
    }
    case 'set-shadows':
      return commitProject(state, {
        ...state.project,
        foundations: { ...state.project.foundations, shadows: { ...action.shadows } },
      }, 'set-shadows');
    case 'set-breakpoint': {
      if (state.project.foundations?.breakpoints?.[action.key] === action.value) return state;
      return commitProject(state, {
        ...state.project,
        foundations: {
          ...state.project.foundations,
          breakpoints: { ...state.project.foundations?.breakpoints, [action.key]: action.value },
        },
      }, 'set-breakpoint');
    }
    case 'set-transition-duration': {
      const transitions = state.project.foundations?.transitions;
      if (transitions?.duration?.[action.key] === action.value) return state;
      return commitProject(state, {
        ...state.project,
        foundations: {
          ...state.project.foundations,
          transitions: {
            ...transitions,
            duration: { ...transitions?.duration, [action.key]: action.value },
          },
        },
      }, 'set-transition-duration');
    }
    case 'set-transition-easing': {
      const transitions = state.project.foundations?.transitions;
      if (transitions?.easing?.[action.key] === action.value) return state;
      return commitProject(state, {
        ...state.project,
        foundations: {
          ...state.project.foundations,
          transitions: {
            ...transitions,
            easing: { ...transitions?.easing, [action.key]: action.value },
          },
        },
      }, 'set-transition-easing');
    }
    case 'set-z-index': {
      if (state.project.foundations?.zIndex?.[action.key] === action.value) return state;
      return commitProject(state, {
        ...state.project,
        foundations: {
          ...state.project.foundations,
          zIndex: { ...state.project.foundations?.zIndex, [action.key]: action.value },
        },
      }, 'set-z-index');
    }
    case 'set-spacing':
      if (state.project.foundations?.spacing === action.value) return state;
      return commitProject(state, {
        ...state.project,
        foundations: { ...state.project.foundations, spacing: action.value },
      }, 'set-spacing');
    case 'set-button-settings':
      return commitProject(state, {
        ...state.project,
        components: { ...state.project.components, button: action.settings },
      }, 'set-button-settings');
    case 'set-text-field-settings':
      return commitProject(state, {
        ...state.project,
        components: { ...state.project.components, textField: action.settings },
      }, 'set-text-field-settings');
    case 'set-select-settings':
      return commitProject(state, {
        ...state.project,
        components: { ...state.project.components, select: action.settings },
      }, 'set-select-settings');
    case 'restore-project':
      return {
        ...state,
        project: action.project ?? state.project,
        past: [],
        future: [],
        hydrated: true,
        lastCommitAt: 0,
        lastCommitAction: null,
      };
    case 'replace-project':
      return {
        ...state,
        project: action.project,
        past: [...state.past.slice(-(HISTORY_LIMIT - 1)), state.project],
        future: [],
        hydrated: true,
        lastCommitAt: 0,
        lastCommitAction: null,
      };
    case 'reset-active-section':
      return commitProject(
        state,
        resetSection(state.project, state.activeSection, state.activeMode),
        'reset-active-section',
      );
    case 'reset-project':
      // Reset restores the active preset's factory defaults in place
      // (Karl's Dec 4, 2026 video): the active preset does not change,
      // so resetting on Black restores Black rather than jumping to
      // the startup preset. One commit, so a reset is a single
      // undoable history step, like a preset switch.
      return commitProject(state, findThemePreset(state.activePreset).createProject(), 'reset-project');
    case 'load-preset': {
      const preset = findThemePreset(action.preset);
      return {
        ...commitProject(state, preset.createProject(), 'load-preset'),
        activePreset: preset.id,
      };
    }
    case 'undo': {
      const previous = state.past.at(-1);
      if (!previous) return state;
      return {
        ...state,
        past: state.past.slice(0, -1),
        project: previous,
        future: [state.project, ...state.future].slice(0, HISTORY_LIMIT),
        lastCommitAt: 0,
        lastCommitAction: null,
      };
    }
    case 'redo': {
      const [next, ...remaining] = state.future;
      if (!next) return state;
      return {
        ...state,
        past: [...state.past.slice(-(HISTORY_LIMIT - 1)), state.project],
        project: next,
        future: remaining,
        lastCommitAt: 0,
        lastCommitAction: null,
      };
    }
  }
}
