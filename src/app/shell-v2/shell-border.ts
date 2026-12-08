import type { PreviewMode } from '../../state/editor-state.types';

// The one shared source for the v2 shell's border, scheme-aware
// (Karl, Nov 25, 2026): black at 10 percent reads as a soft edge on
// the light background but vanishes on the dark #0a0a0a one, so dark
// mode uses white at 16 percent instead, a comparable visual weight
// that stays visible next to the preview controls. The theme's
// divider color is not an option (the dark divider, #262626, is
// nearly as invisible as the black border). This lives in its own
// module, like color-utils.ts, because
// primitives.tsx exports components and the react-refresh lint rule
// only allows constant exports alongside them.
export function shellBorderForMode(mode: PreviewMode): string {
  return mode === 'dark'
    ? '1px solid rgba(255, 255, 255, 0.16)'
    : '1px solid rgba(0, 0, 0, 0.1)';
}

// The shell's fixed ink (Karl, Dec 7, 2026): the shell palette's
// text.primary, #0a0a0a in light mode and #fafafa in dark. The
// Components tab container cards are shell (item 48), so their titles
// pin to this instead of the project text tokens; it is the same pair
// the active-border helper above derives from.
export function shellInkForMode(mode: PreviewMode): string {
  return mode === 'dark' ? '#fafafa' : '#0a0a0a';
}

// The shell inputs' active border (Karl, Dec 5, 2026), derived from
// the resting border above: the resting border is the mode's ink at
// a low alpha (black at 10 percent, white at 16), so the active
// state is that same ink at full strength, the shell palette's
// text.primary (#0a0a0a in light mode, #fafafa in dark, the pair the
// picker's ink helper uses, item 34). Hover lightens an input's fill
// (the shell's action.hover wash); active strengthens its edge to
// this border. An input carries it while it holds focus, and a
// color field carries it while its picker is open, so focus and an
// open picker read as one state across the shell's inputs.
export function shellActiveBorderForMode(mode: PreviewMode): string {
  return mode === 'dark' ? '1px solid #fafafa' : '1px solid #0a0a0a';
}

// The color the left panel's resize edge turns while the edge is
// hovered, focused, or dragged (Karl, Nov 25, 2026): a bright blue,
// Material blue 500, so the whole edge reads as the active control.
// The edge used to show a small grip pill in its middle instead; that
// is gone, and this is the one place the blue is defined, so the
// handle in NewShell.tsx names it rather than repeating the literal.
export const SHELL_RESIZE_EDGE_ACTIVE_COLOR = '#2196f3';
