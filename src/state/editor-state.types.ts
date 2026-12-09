import type { ThemeProject, ThemePresetId } from '../domain/project';
import type {
  BreakpointSettings,
  ShadowSettings,
  TransitionDurationSettings,
  TransitionEasingSettings,
  ZIndexSettings,
} from '../domain/foundation-defaults';
import type { ButtonSettings } from '../domain/components/button.types';
import type { SelectSettings } from '../domain/components/select.types';
import type { TextFieldSettings } from '../domain/components/text-field.types';
import type { ActionColorKey, ActionOpacityKey, GreyShade } from '../domain/palette.types';
import type { GoogleFontSettings, TypographyVariant } from '../domain/typography.types';
import type { TypographyStyle } from '../domain/value.types';

export type EditorSection =
  | 'palette'
  | 'typography'
  | 'foundation'
  | 'button'
  | 'textField'
  | 'select';

export type PreviewMode = 'light' | 'dark';
// The autosave lifecycle (task 9.3): in-memory while edits are
// unsaved, saving while the IndexedDB write runs, saved or error
// after it. It lives in the provider, not in EditorState, because no
// component renders it yet and a status flip in the editor context
// re-rendered the whole tree twice per save (about 115 ms a flip on
// this VM, measured Dec 9, 2026); the provider keeps it in a ref so
// autosave never costs a render. When a save indicator is built, it
// reads this through its own context, not the editor one.
export type SaveStatus = 'in-memory' | 'saved' | 'saving' | 'error';
export type SemanticPaletteRole =
  | 'primary'
  | 'secondary'
  | 'error'
  | 'warning'
  | 'info'
  | 'success';
export type SemanticColorVariant = 'main' | 'light' | 'dark';
export type SurfacePaletteRole =
  | 'background.default'
  | 'background.paper'
  | 'text.primary'
  | 'text.secondary'
  | 'text.disabled'
  | 'divider';

export interface EditorState {
  activeMode: PreviewMode;
  activePreset: ThemePresetId;
  activeSection: EditorSection;
  future: ThemeProject[];
  past: ThemeProject[];
  project: ThemeProject;
  hydrated: boolean;
  // History coalescing (task 9.3): the action type and wall-clock
  // time of the last commit, so a burst of identical token edits
  // within HISTORY_COALESCE_MS shares one undo step instead of one
  // per edit. Kept on the state (rather than module scope) so the
  // reducer stays a pure function of its inputs plus the clock, the
  // same impurity withUpdatedTimestamp already carries.
  lastCommitAt: number;
  lastCommitAction: string | null;
}

export type EditorAction =
  | { type: 'set-active-mode'; mode: PreviewMode }
  | { type: 'set-active-section'; section: EditorSection }
  | { type: 'rename-project'; name: string }
  | {
      type: 'set-semantic-color';
      mode: PreviewMode;
      role: SemanticPaletteRole;
      color: string;
      variant?: SemanticColorVariant;
    }
  | {
      type: 'clear-semantic-color-variant';
      mode: PreviewMode;
      role: SemanticPaletteRole;
      variant: 'light' | 'dark';
    }
  | { type: 'set-surface-color'; mode: PreviewMode; role: SurfacePaletteRole; color: string }
  | { type: 'set-grey-color'; mode: PreviewMode; shade: GreyShade; color: string }
  | { type: 'set-action-color'; mode: PreviewMode; key: ActionColorKey; color: string }
  | { type: 'set-action-opacity'; mode: PreviewMode; key: ActionOpacityKey; value: number }
  | { type: 'set-base-font-size'; value: number }
  // A font of undefined clears the stored font: the project goes back
  // to no font, and the theme mapping applies the baseline's stack
  // (the Typography panel's System default choice, audit finding T2).
  | { type: 'set-google-font'; font: GoogleFontSettings | undefined }
  | { type: 'set-typography-variant'; variant: TypographyVariant; patch: TypographyStyle }
  | { type: 'set-border-radius'; value: number }
  | { type: 'set-card-border-radius'; value: number }
  | { type: 'set-spacing'; value: number }
  | { type: 'set-shadow-elevation'; target: keyof ShadowSettings; value: number }
  | { type: 'set-shadows'; shadows: Required<ShadowSettings> }
  | { type: 'set-breakpoint'; key: keyof BreakpointSettings; value: number }
  | { type: 'set-transition-duration'; key: keyof TransitionDurationSettings; value: number }
  | { type: 'set-transition-easing'; key: keyof TransitionEasingSettings; value: string }
  | { type: 'set-z-index'; key: keyof ZIndexSettings; value: number }
  | { type: 'set-button-settings'; settings: ButtonSettings }
  | { type: 'set-text-field-settings'; settings: TextFieldSettings }
  | { type: 'set-select-settings'; settings: SelectSettings }
  | { type: 'restore-project'; project?: ThemeProject }
  | { type: 'replace-project'; project: ThemeProject }
  | { type: 'reset-active-section' }
  | { type: 'reset-project' }
  | { type: 'load-preset'; preset: ThemePresetId }
  | { type: 'undo' }
  | { type: 'redo' };
