import type { ButtonSettings } from '../components/button.types';
import type { SelectSettings } from '../components/select.types';
import type { TextFieldSettings } from '../components/text-field.types';
import type {
  BreakpointSettings,
  ShadowSettings,
  TransitionSettings,
  ZIndexSettings,
} from '../foundation-defaults';
import type { PaletteSettings } from '../palette.types';
import type { TypographySettings } from '../typography.types';
import type { CssLengthValue } from '../value.types';
import type { CURRENT_SCHEMA_VERSION } from './project-version';

export interface ThemeProjectV1 {
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  builderVersion: string;
  targetMuiVersion: string;
  metadata: {
    name: string;
    createdAt: string;
    updatedAt: string;
  };
  colorSchemes: {
    light: { palette?: PaletteSettings };
    dark: { palette?: PaletteSettings };
  };
  foundations?: {
    shape?: { borderRadius?: CssLengthValue; cardBorderRadius?: CssLengthValue };
    spacing?: number;
    typography?: TypographySettings;
    shadows?: ShadowSettings;
    breakpoints?: BreakpointSettings;
    transitions?: TransitionSettings;
    zIndex?: ZIndexSettings;
    interactions?: {
      disableRipple?: boolean;
    };
  };
  components?: {
    button?: ButtonSettings;
    textField?: TextFieldSettings;
    select?: SelectSettings;
  };
  // Which styling baseline the theme builds on. undefined (every project
  // saved before the field existed) means the shadcn-styled baseline. A
  // 'stock-mui' project resolves to plain createTheme plus its stored
  // values only: no baseline typography, component overrides, external
  // labels, or dropdown-icon defaults (Karl's Dec 3, 2026 choice for the
  // Default preset).
  baseline?: 'shadcn' | 'stock-mui';
}

export type ThemeProject = ThemeProjectV1;
