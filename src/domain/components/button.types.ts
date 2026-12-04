import type { BorderStyle, ColorValue, CssLengthValue, FontWeight } from '../value.types';

// One interaction state of the contained primary recipe below: the
// properties a state overrides on top of the scheme's resting style.
export interface ButtonContainedPrimaryStateStyle {
  backgroundColor?: ColorValue;
  backgroundImage?: string;
  boxShadow?: string;
}

// The contained primary recipe's full styling for one color scheme:
// the resting style plus its hover and active states.
export interface ButtonContainedPrimarySchemeStyle {
  color: ColorValue;
  backgroundColor: ColorValue;
  backgroundImage: string;
  border: string;
  boxShadow: string;
  hover: ButtonContainedPrimaryStateStyle;
  active: ButtonContainedPrimaryStateStyle;
}

// A complete contained primary button recipe, per color scheme: the
// derived styling the button adapter emits as a theme variant for
// MuiButton (props color 'primary', variant 'contained'), so it
// reaches the preview and the exported theme.tsx identically. Since
// task 1.7 the recipe is never stored as values: it is derived from
// the active scheme's primary color at theme-build time (see
// button-recipe.ts), so this interface describes the derivation's
// output, not project data.
export interface ButtonContainedPrimaryRecipe {
  light: ButtonContainedPrimarySchemeStyle;
  dark: ButtonContainedPrimarySchemeStyle;
}

export interface ButtonSettings {
  defaultProps?: {
    disableElevation?: boolean;
    size?: 'small' | 'medium' | 'large';
    variant?: 'contained' | 'outlined' | 'text';
  };
  style?: {
    border?: BorderStyle;
    fontWeight?: FontWeight;
    paddingBlock?: CssLengthValue;
    paddingInline?: CssLengthValue;
    textTransform?: 'none' | 'capitalize' | 'uppercase' | 'lowercase';
  };
  // The contained primary recipe opt-in (task 1.6, made derived in
  // task 1.7): presence of the marker is the whole stored fact. The
  // button adapter derives the variant's values from the project's
  // per-scheme primary colors at theme-build time, so editing the
  // primary restyles the button with no other edit, and the exported
  // theme.tsx carries the computed literals for the current primary.
  // Only presets that opt in store it (today: Black); a project
  // without it keeps MUI's own contained primary styling plus the
  // shared baseline. Projects saved before task 1.7 stored the
  // recipe's literal values under this key instead; migration
  // rewrites those to the marker on load (see migrate-theme-project).
  containedPrimaryRecipe?: true;
}
