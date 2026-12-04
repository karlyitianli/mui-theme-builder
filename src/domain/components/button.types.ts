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

// A complete contained primary button recipe, stored per color
// scheme. The button adapter emits it as a theme variant for
// MuiButton (props color 'primary', variant 'contained'), so it
// reaches the preview and the exported theme.tsx identically. Only
// presets that opt in store it (today: Black, task 1.6, whose values
// port the MUI Dashboard template's "Get the discount" button); a
// project without it keeps MUI's own contained primary styling plus
// the shared baseline.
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
  containedPrimaryRecipe?: ButtonContainedPrimaryRecipe;
}
