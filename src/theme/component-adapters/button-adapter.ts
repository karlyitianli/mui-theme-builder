import type { ThemeOptions } from '@mui/material/styles';

import { deriveContainedPrimaryRecipe } from '../../domain/components/button-recipe';
import type {
  ButtonContainedPrimaryRecipe,
  ButtonContainedPrimarySchemeStyle,
  ButtonContainedPrimaryStateStyle,
  ButtonSettings,
} from '../../domain/components/button.types';
import { paletteColorMain } from '../palette-adapter';
import { shadcnPalettes } from '../shadcn-baseline';

// The key theme.applyStyles('dark', ...) produces for this builder's
// themes. projectToThemeOptions pins cssVariables.colorSchemeSelector
// to 'data', under which MUI's dark scheme selector is '[data-dark] &'
// and applyStyles wraps it as '*:where(...) &' (the '*' works around
// an Emotion selector issue; see applyStyles in @mui/system). Theme
// options are plain data: the exporter prints them verbatim and
// cannot serialize a function, so the recipe's dark-scheme block is
// keyed by the literal selector an applyStyles call would produce.
// If the colorSchemeSelector in project-to-theme-options.ts ever
// changes, this key must change with it.
const DARK_COLOR_SCHEME_SELECTOR = '*:where([data-dark]) &';

function stateStyle(state: ButtonContainedPrimaryStateStyle) {
  return {
    ...(state.backgroundColor === undefined ? {} : { backgroundColor: state.backgroundColor }),
    ...(state.backgroundImage === undefined ? {} : { backgroundImage: state.backgroundImage }),
    ...(state.boxShadow === undefined ? {} : { boxShadow: state.boxShadow }),
  };
}

function schemeStyle(scheme: ButtonContainedPrimarySchemeStyle) {
  return {
    color: scheme.color,
    backgroundColor: scheme.backgroundColor,
    backgroundImage: scheme.backgroundImage,
    boxShadow: scheme.boxShadow,
    border: scheme.border,
    '&:hover': stateStyle(scheme.hover),
    '&:active': stateStyle(scheme.active),
  };
}

// The theme-variant element type for MuiButton, so the variant's
// props literals ('primary', 'contained') narrow to ButtonProps
// unions instead of widening to string.
type MuiButtonVariant = NonNullable<
  NonNullable<NonNullable<ThemeOptions['components']>['MuiButton']>['variants']
>[number];

// The recipe becomes a theme variant on MuiButton (task 1.6). MUI
// resolves theme variants after the component's own styles and after
// styleOverrides, so for contained primary buttons the recipe's
// boxShadow replaces both MUI's elevation shadow and the baseline
// root's flat 'none', while every other variant and color keeps the
// baseline behaviour. The dark scheme's block rides the applyStyles
// selector key above, mirroring how the source customization spreads
// theme.applyStyles('dark', ...) into the same variant style.
function containedPrimaryVariant(recipe: ButtonContainedPrimaryRecipe): MuiButtonVariant {
  return {
    props: { color: 'primary', variant: 'contained' },
    style: {
      ...schemeStyle(recipe.light),
      [DARK_COLOR_SCHEME_SELECTOR]: schemeStyle(recipe.dark),
    },
  };
}

// The same recipe for a theme built per mode rather than per
// colorSchemes (the app shell, shell-theme.ts): the caller derives
// the style for the theme's own mode and it becomes the variant's
// base style, so the flip happens by construction when the theme is
// rebuilt for the other mode, and no scheme selector key is
// involved.
export function containedPrimaryVariantForStyle(
  style: ButtonContainedPrimarySchemeStyle,
): MuiButtonVariant {
  return {
    props: { color: 'primary', variant: 'contained' },
    style: schemeStyle(style),
  };
}

// The per-scheme primary main colors the recipe derives from
// (task 1.7). projectToThemeOptions passes the project's resolved
// mains (its stored palette merged over the baseline, the same
// values the palette block carries); a caller that passes none gets
// the baseline's own mains, which is the primary an unedited project
// resolves to anyway.
export interface ButtonRecipePrimaries {
  light?: string;
  dark?: string;
}

export function buttonSettingsToMui(
  settings?: ButtonSettings,
  primaries?: ButtonRecipePrimaries,
): ThemeOptions['components'] {
  if (!settings) return {};
  const style = settings.style;
  // The recipe is an opt-in marker in the project data (task 1.7):
  // its values are derived here, at theme-build time, from the
  // active schemes' primaries, so the variant in the options (and
  // therefore in the preview and in the exported theme.tsx) always
  // reflects the current primary. A stored value that is present but
  // not the marker is a pre-1.7 project's literal recipe; presence
  // is the opt-in either way (migration rewrites those to the
  // marker on load).
  const recipe: ButtonContainedPrimaryRecipe | undefined =
    settings.containedPrimaryRecipe === undefined
      ? undefined
      : deriveContainedPrimaryRecipe(
          primaries?.light ?? paletteColorMain(shadcnPalettes.light.primary) ?? '#171717',
          primaries?.dark ?? paletteColorMain(shadcnPalettes.dark.primary) ?? '#fafafa',
        );

  return {
    MuiButton: {
      // Omit the key entirely when unset: mergeThemeComponents deep-merges
      // per key, and an explicit undefined here would erase the baseline
      // and foundation blocks' MuiButton defaultProps (size, variant, and
      // the foundation's disableElevation from the shadow settings).
      ...(settings.defaultProps === undefined ? {} : { defaultProps: settings.defaultProps }),
      styleOverrides: {
        root: {
          ...(style?.textTransform === undefined ? {} : { textTransform: style.textTransform }),
          ...(style?.fontWeight === undefined ? {} : { fontWeight: style.fontWeight }),
          ...(style?.paddingBlock === undefined ? {} : { paddingBlock: style.paddingBlock }),
          ...(style?.paddingInline === undefined ? {} : { paddingInline: style.paddingInline }),
          ...(style?.border?.radius === undefined ? {} : { borderRadius: style.border.radius }),
          ...(style?.border?.width === undefined ? {} : { borderWidth: style.border.width }),
          ...(style?.border?.style === undefined ? {} : { borderStyle: style.border.style }),
          ...(style?.border?.color === undefined ? {} : { borderColor: style.border.color }),
        },
      },
      // Same omission rule as defaultProps: a project without the
      // recipe (the Default preset, every older project) must not
      // gain a variants key, so its merged options stay exactly what
      // they were before the recipe existed.
      ...(recipe === undefined ? {} : { variants: [containedPrimaryVariant(recipe)] }),
    },
  };
}
