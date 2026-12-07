import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent, MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowCounterClockwise';
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown';
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check';
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';
import { Box, Divider, IconButton, InputBase, Menu, MenuItem, Stack, Typography } from '@mui/material';

import { GREY_SHADES, resolveAction, resolveGrey } from '../../domain/palette-defaults';
import type {
  ActionColorKey,
  ActionOpacityKey,
  GreyShade,
  PaletteSettings,
} from '../../domain/palette.types';
import {
  findThemePreset,
  THEME_PRESETS,
  type ThemePresetId,
} from '../../domain/project';
import { useEditorDispatch, useEditorState } from '../../state/editor-hooks';
import type {
  PreviewMode,
  SemanticColorVariant,
  SemanticPaletteRole,
  SurfacePaletteRole,
} from '../../state/editor-state.types';
import {
  resolveSemanticColors,
  resolveSurfaceColors,
  type ResolvedSemanticColor,
  type ResolvedSurfaceColors,
} from '../../theme/create-runtime-theme';
import { PANEL_STACKED_BREAKPOINT, PANEL_WIDTH_DEFAULT } from './panel-width';
import { PillTab, SearchBox } from './primitives';
import { shellActiveBorderForMode, shellBorderForMode } from './shell-border';
import { ColorPicker } from './ColorPicker';
import {
  formatStoredColor,
  parseColorToStorage,
  readStoredColorFormat,
  storeColorFormat,
  type ColorDisplayFormat,
} from './color-format';
import { MuiPaletteButton } from './MuiPaletteButton';
import { ResetProjectDialog } from './reset-project-dialog';
import { useProjectReset } from './use-project-reset';
import { OtherPanel } from './OtherPanel';
import { RadiusPanel } from './RadiusPanel';
import { ShadowsPanel } from './ShadowsPanel';
import { SpacingPanel } from './SpacingPanel';
import { TypographyPanel } from './TypographyPanel';

// Left panel of the v2 shell, from Figma frame 358:10: preset row on top,
// then the token tab list (Color, Typography, Spacing, Radius, Shadows,
// and Other, added for task 3.5) and the active tab's panel (frames
// 294:152, 294:298, 294:444, 294:590 for the Phase 2 tabs).
//
// The panels read the existing editor state so they show the current
// project's values, with the same fallback values the old shell's
// inspectors use. Tab selection is local UI state only. Phase 5 wired
// the panels: every control dispatches the same editor actions the old
// shell's inspectors use, so edits are undoable like all other edits.
// The preset row was wired earlier, in Phase 4 (see below).

interface ColorRowData {
  label: string;
  value: string;
  // Which reducer action edits this row, mirroring the old shell's
  // PaletteInspector: semantic roles go through set-semantic-color,
  // everything else (text, backgrounds, divider) through
  // set-surface-color. The Grey and Action groups (task 3.6) have their
  // own actions, set-grey-color and set-action-color, keyed by shade
  // and action key instead of a role.
  kind: 'semantic' | 'surface' | 'grey' | 'action';
  role?: SemanticPaletteRole | SurfacePaletteRole;
  // Grey rows only: which shade of the ramp this row edits.
  shade?: GreyShade;
  // Action rows only: which action color this row edits.
  actionKey?: ActionColorKey;
  // Semantic rows only: which variant of the token this row edits.
  variant?: SemanticColorVariant;
  // Semantic light and dark rows only: true while the variant is not
  // stored in the project, so the row shows the value MUI derives from
  // main (with an Auto marker) instead of a pinned value (which gets a
  // reset-to-auto control instead).
  auto?: boolean;
}

interface ColorSectionData {
  title: string;
  rows: ColorRowData[];
}

function buildColorSections(
  palette: PaletteSettings | undefined,
  resolved: Record<SemanticPaletteRole, ResolvedSemanticColor>,
  surfaces: ResolvedSurfaceColors,
): ColorSectionData[] {
  // Every value the rows show comes from the resolved runtime theme
  // (the semantic resolution for the token rows, the surface
  // resolution for text, backgrounds, and divider), never from a
  // panel-side copy of the defaults (audit finding C1): the baseline
  // plus MUI's defaults, via the theme mapping, are the one source,
  // so a baseline change moves the panel, the preview, and the export
  // together. The project's stored values reach the rows through that
  // same resolution, which already layers them over the defaults.

  // Each semantic token gets a Main row plus Light and Dark rows. A
  // variant the project stores shows the stored value as a pinned row;
  // an unstored variant shows the value the runtime theme derives from
  // main, marked auto. Editing an auto row pins the edited value, and a
  // pinned row's reset control unpins it back to the derived value.
  //
  // Every row's label is the token's code path in the exported theme
  // (task 3.7): the semantic rows are the role with .light and .dark
  // suffixes, the text and surface rows are their surface roles, and
  // the grey rows are grey.<shade>, so the panel names a token exactly
  // as the generated theme file does.
  const semanticRows = (role: SemanticPaletteRole): ColorRowData[] => {
    const stored = palette?.[role];
    return [
      {
        label: role,
        value: resolved[role].main,
        kind: 'semantic',
        role,
        variant: 'main',
      },
      {
        label: `${role}.light`,
        value: stored?.light ?? resolved[role].light,
        kind: 'semantic',
        role,
        variant: 'light',
        auto: stored?.light === undefined,
      },
      {
        label: `${role}.dark`,
        value: stored?.dark ?? resolved[role].dark,
        kind: 'semantic',
        role,
        variant: 'dark',
        auto: stored?.dark === undefined,
      },
    ];
  };

  return [
    {
      title: 'Text',
      rows: [
        { label: 'text.primary', value: surfaces.text.primary, kind: 'surface', role: 'text.primary' },
        { label: 'text.secondary', value: surfaces.text.secondary, kind: 'surface', role: 'text.secondary' },
        { label: 'text.disabled', value: surfaces.text.disabled, kind: 'surface', role: 'text.disabled' },
      ],
    },
    {
      title: 'Semantic colors',
      rows: [
        ...semanticRows('primary'),
        ...semanticRows('secondary'),
        ...semanticRows('error'),
        ...semanticRows('warning'),
        ...semanticRows('info'),
        ...semanticRows('success'),
      ],
    },
    {
      title: 'Surfaces',
      rows: [
        { label: 'background.default', value: surfaces.background.default, kind: 'surface', role: 'background.default' },
        { label: 'background.paper', value: surfaces.background.paper, kind: 'surface', role: 'background.paper' },
        { label: 'divider', value: surfaces.divider, kind: 'surface', role: 'divider' },
      ],
    },
    {
      // The grey ramp (task 3.6): the resolved values, MUI's defaults
      // until a shade is edited and stored. The ramp is the same in
      // both schemes, so the rows read identically under Light and
      // Dark; the edits still land per scheme.
      title: 'Grey',
      rows: GREY_SHADES.map((shade) => ({
        label: `grey.${shade}`,
        value: resolveGrey(palette?.grey)[shade],
        kind: 'grey' as const,
        shade,
      })),
    },
  ];
}

interface OpacityRowData {
  opacityKey: ActionOpacityKey;
  label: string;
  value: number;
}

interface ActionSectionData {
  colorRows: ColorRowData[];
  opacityRows: OpacityRowData[];
}

const actionColorKeys: ActionColorKey[] = [
  'active',
  'hover',
  'selected',
  'disabled',
  'disabledBackground',
  'focus',
];

const actionOpacityKeys: ActionOpacityKey[] = [
  'hoverOpacity',
  'selectedOpacity',
  'disabledOpacity',
  'focusOpacity',
  'activatedOpacity',
];

// The Action group (task 3.6) mixes color rows with opacity numbers,
// so it is built separately from the color-only sections above: the
// resolved action values for the scheme, MUI's defaults until edited.
// Its labels are the tokens' code paths too (task 3.7): action.<key>,
// with the key's own camelCase kept as the theme spells it
// (action.disabledBackground, action.hoverOpacity).
function buildActionSection(
  palette: PaletteSettings | undefined,
  mode: PreviewMode,
): ActionSectionData {
  const action = resolveAction(mode, palette?.action);
  return {
    colorRows: actionColorKeys.map((key) => ({
      label: `action.${key}`,
      value: action[key],
      kind: 'action' as const,
      actionKey: key,
    })),
    opacityRows: actionOpacityKeys.map((key) => ({
      opacityKey: key,
      label: `action.${key}`,
      value: action[key],
    })),
  };
}

const tokenTabs = ['Color', 'Typography', 'Spacing', 'Radius', 'Shadows', 'Other'] as const;
type TokenTab = (typeof tokenTabs)[number];

// The preset selector (Phase 4, two presets since Nov 26, 2026): it
// opens a menu listing the presets in registry order (Default first,
// MUI's actual defaults, then Black, the shadcn-styled baseline; see
// theme-presets.ts). Choosing one loads that preset's project through
// the shared reset flow (use-project-reset.ts), including the dirty
// confirm when there are edits to lose. Choosing Black rode the plain
// reset until Dec 3, 2026, when the startup preset moved to Default and
// the reset stopped tracking it, so both items now name their preset.
// The row shows the session's active preset from the editor state,
// with that preset's swatch dots.
//
// The menu itself was restyled after tweakcn's theme menu (Karl,
// Dec 4, 2026): a search field on top filtering the presets by name,
// a muted "Themes" section label, and one row per preset carrying
// the same four dots the preset row shows, with the selected row
// getting the menu's selected treatment and a Phosphor check at its
// right. The menu paper is exactly as wide as the side panel (the
// width TokenPanel receives), so it tracks panel drags. Karl
// excluded tweakcn's theme count, its save affordance, and its
// dark-mode and shuffle icons; the flow is unchanged, so choosing a
// row still goes through requestPreset and its confirm.
//
// Anchoring (Karl, Dec 5, 2026): Menu already opens directly under
// its anchor at the anchor's left edge (its default anchorOrigin is
// bottom-left), but Popover's default marginThreshold (16) clamps
// the paper that far from the viewport's edges, and the panel sits
// flush with the window's left edge, so the paper landed 16px in
// from the panel's edge and stuck out past its right. The menu
// passes marginThreshold 0, so the paper's left edge sits on the
// panel's left edge and its panel-width right edge lands flush too.
function PresetRow({ mode, width }: { mode: PreviewMode; width: number }) {
  const { activePreset } = useEditorState();
  const { cancelReset, confirmOpen, confirmPresetName, confirmReset, requestPreset } =
    useProjectReset();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [query, setQuery] = useState('');
  const preset = findThemePreset(activePreset);

  const close = () => {
    setAnchorEl(null);
    setQuery('');
  };

  // Both items go through requestPreset: the Black item used to ride the
  // plain reset, which tracked the startup preset, and since Dec 3, 2026
  // that preset is Default, so choosing Black must name itself.
  const choose = (id: ThemePresetId) => {
    close();
    requestPreset(id);
  };

  const normalizedQuery = query.trim().toLowerCase();
  const visiblePresets =
    normalizedQuery === ''
      ? THEME_PRESETS
      : THEME_PRESETS.filter((entry) => entry.name.toLowerCase().includes(normalizedQuery));

  const dots = (colors: string[]) => (
    <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center', flexShrink: 0 }}>
      {colors.map((color, index) => (
        <Box
          key={index}
          sx={{
            bgcolor: color,
            border: shellBorderForMode(mode),
            borderRadius: '50%',
            height: 12,
            width: 12,
          }}
        />
      ))}
    </Stack>
  );

  return (
    <>
      <Box
        aria-haspopup="menu"
        aria-label={`Theme preset: ${preset.name}`}
        onClick={(event) => setAnchorEl(event.currentTarget)}
        role="button"
        sx={{
          alignItems: 'center',
          borderBottom: 1,
          borderColor: 'divider',
          cursor: 'pointer',
          display: 'flex',
          flexShrink: 0,
          height: 56,
          px: 1.5,
        }}
      >
        {dots(preset.dots)}
        <Typography sx={{ fontSize: 14, lineHeight: '20px', ml: 1 }}>{preset.name}</Typography>
        <CaretDownIcon size={16} style={{ marginLeft: 'auto' }} />
      </Box>
      <Menu
        anchorEl={anchorEl}
        marginThreshold={0}
        onClose={close}
        open={anchorEl !== null}
        slotProps={{ paper: { sx: { width } } }}
      >
        {/* The search field is a menu child, not an item: clicks and
            keys stay inside it (the keydown stop keeps the menu
            list's typeahead from stealing typed letters). */}
        <Box
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
          sx={{ px: 1, pb: 1 }}
        >
          <Box
            sx={{
              alignItems: 'center',
              border: shellBorderForMode(mode),
              borderRadius: '6px',
              display: 'flex',
              gap: 1,
              height: 32,
              px: 1.5,
              // The shell inputs' shared states (Karl, Dec 5, 2026):
              // the color fields' hover wash, and the active border
              // while the search input holds focus (shell-border.ts).
              '&:hover': { bgcolor: 'action.hover' },
              '&:focus-within': { border: shellActiveBorderForMode(mode) },
            }}
          >
            <MagnifyingGlassIcon color="var(--shell-palette-text-secondary)" size={14} />
            <InputBase
              inputProps={{ 'aria-label': 'Search themes' }}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search themes..."
              sx={{ flex: 1, fontSize: 14, lineHeight: '20px' }}
              value={query}
            />
          </Box>
        </Box>
        <Typography
          color="text.secondary"
          sx={{ fontSize: 12, fontWeight: 600, lineHeight: '15px', px: 2, pb: 0.5 }}
        >
          Themes
        </Typography>
        {visiblePresets.map((entry) => (
          <MenuItem
            key={entry.id}
            onClick={() => choose(entry.id)}
            selected={entry.id === activePreset}
          >
            {dots(entry.dots)}
            <Typography sx={{ fontSize: 14, lineHeight: '20px', ml: 1 }}>
              {entry.name}
            </Typography>
            {entry.id === activePreset && (
              <CheckIcon size={16} style={{ marginLeft: 'auto' }} />
            )}
          </MenuItem>
        ))}
      </Menu>
      <ResetProjectDialog
        onCancel={cancelReset}
        onConfirm={confirmReset}
        open={confirmOpen}
        presetName={confirmPresetName}
      />
    </>
  );
}

function TokenTabList({
  activeTab,
  onSelect,
}: {
  activeTab: TokenTab;
  onSelect: (tab: TokenTab) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeftFade, setShowLeftFade] = useState(false);
  const [showRightFade, setShowRightFade] = useState(false);

  // Each fade shows only while tabs are hidden on its side of the row:
  // the left fade appears once the row has scrolled away from the start,
  // the right fade disappears once the row reaches the end. Recomputed
  // on scroll and whenever the row's box changes size.
  const updateFades = useCallback(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    setShowLeftFade(scroller.scrollLeft > 0);
    setShowRightFade(scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth);
  }, []);

  useEffect(() => {
    updateFades();
    const scroller = scrollRef.current;
    if (!scroller || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateFades);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [updateFades]);

  // Clicking a tab clipped at either edge scrolls the row just enough to
  // bring it fully into view, the same on both sides; a fully visible tab
  // does not move the row. The delta comes from the tab's and the
  // scroller's own bounding rects and is applied to the scroller only,
  // never through scrollIntoView, so the panel and the page stay put.
  // Activation happens exactly as before, scrolled or not.
  const handleSelect = (tab: TokenTab, event: ReactMouseEvent<HTMLElement>) => {
    const scroller = scrollRef.current;
    if (scroller) {
      const tabRect = event.currentTarget.getBoundingClientRect();
      const scrollerRect = scroller.getBoundingClientRect();
      let delta = 0;
      if (tabRect.left < scrollerRect.left) {
        delta = tabRect.left - scrollerRect.left;
      } else if (tabRect.right > scrollerRect.right) {
        delta = tabRect.right - scrollerRect.right;
      }
      if (delta !== 0) {
        scroller.scrollBy({ behavior: 'smooth', left: delta });
      }
    }
    onSelect(tab);
  };

  return (
    <Box sx={{ flexShrink: 0, height: 52, overflow: 'hidden', position: 'relative' }}>
      {/* The tab row overflows the panel at its narrower widths; it
          scrolls horizontally (scrollbar hidden) so every tab stays
          reachable, and a gradient fade sits above each edge that
          still has tabs hidden behind it. */}
      <Box
        data-testid="token-tab-scroller"
        onScroll={updateFades}
        ref={scrollRef}
        sx={{
          height: '100%',
          overflowX: 'auto',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
        }}
      >
        <Stack direction="row" spacing={0.75} sx={{ px: 1, py: 1.5, width: 'max-content' }}>
          {tokenTabs.map((tab) => (
            <PillTab
              active={tab === activeTab}
              key={tab}
              label={tab}
              onClick={(event) => handleSelect(tab, event)}
            />
          ))}
        </Stack>
      </Box>
      {showLeftFade && (
        <Box
          data-testid="token-tab-fade-left"
          sx={{
            background:
              'linear-gradient(to left, transparent, var(--shell-palette-background-paper))',
            bottom: 12,
            left: 0,
            pointerEvents: 'none',
            position: 'absolute',
            top: 12,
            width: 84,
          }}
        />
      )}
      {showRightFade && (
        <Box
          data-testid="token-tab-fade-right"
          sx={{
            background:
              'linear-gradient(to right, transparent, var(--shell-palette-background-paper))',
            bottom: 12,
            pointerEvents: 'none',
            position: 'absolute',
            right: 0,
            top: 12,
            width: 84,
          }}
        />
      )}
    </Box>
  );
}

function ModeSegmented({
  activeMode,
  onModeChange,
}: {
  activeMode: PreviewMode;
  onModeChange?: () => void;
}) {
  const dispatch = useEditorDispatch();
  const segment = (mode: PreviewMode, label: string) => (
    <Box
      aria-pressed={activeMode === mode}
      onClick={() => {
        dispatch({ type: 'set-active-mode', mode });
        onModeChange?.();
      }}
      role="button"
      sx={{
        alignItems: 'center',
        bgcolor: activeMode === mode ? 'background.paper' : 'transparent',
        borderRadius: '6px',
        boxShadow: activeMode === mode ? '0 1px 2px rgba(0, 0, 0, 0.08)' : 'none',
        color: activeMode === mode ? 'text.primary' : 'text.secondary',
        cursor: 'pointer',
        display: 'flex',
        fontSize: 14,
        height: 25,
        justifyContent: 'center',
        lineHeight: '20px',
      }}
    >
      {label}
    </Box>
  );

  return (
    <Box
      sx={{
        bgcolor: 'secondary.main',
        borderRadius: '8px',
        display: 'grid',
        gap: 0.5,
        gridTemplateColumns: '1fr 1fr',
        p: 0.5,
      }}
    >
      {segment('light', 'Light')}
      {segment('dark', 'Dark')}
    </Box>
  );
}

// A color row, in two layouts switched by the panel's width (Karl,
// Dec 4, 2026): inline, swatch and code-path label on the left, the
// value field on the right, and the MUI palette button at the row's
// right edge (task 3.8, MuiPaletteButton.tsx), which opens the
// palette menu for this row and never the picker; and stacked, the
// Action color rows' two-line shape (see ActionColorRow). The field
// is a real text input (task 3.7), nominally 228px wide (3x the old
// display box) and flexing with the row, so it spans the space the
// label leaves at the panel's wider widths and shrinks instead of
// overflowing at the 240px minimum;
// hovering it shows the shell palette's action.hover gray, so the
// field reads as clickable without taking any color from the project
// theme (the panel is shell chrome). The field renders the stored
// value under the shared format lens (color-format.ts): HEX, RGBA, or
// HSLA, chosen in the picker's segmented control and persisted as a
// UI preference, a display conversion only that never rewrites the
// stored value.
// Clicking the field opens the ColorPicker popover for this row (see
// ColorPicker.tsx); the picker owns the draft and commits through the
// same actions the old shell's PaletteInspector uses, semantic roles
// through set-semantic-color and everything else (text, backgrounds,
// divider) through set-surface-color, so a committed pick is one
// undoable edit like every other edit. Typing in the field commits
// through the same action (see commitTypedText). Which row's picker
// is open lives in TokenPanel, so only one picker is ever open and
// clicking another row's field moves it there.
//
// Semantic light and dark rows are variant rows: while the variant is
// unpinned the row shows MUI's derived value with an Auto marker, and
// committing the picker pins the edited value; a pinned variant row
// trades the marker for a reset control that unpins it (one undoable
// clear-semantic-color-variant edit).
interface ColorRowProps extends ColorRowData {
  colorFormat: ColorDisplayFormat;
  onClosePicker: () => void;
  onSelectColorFormat: (format: ColorDisplayFormat) => void;
  onOpenPicker: (anchor: HTMLElement) => void;
  pickerAnchor: HTMLElement | null;
  pickerOpen: boolean;
  // Below the panel breakpoint the row stacks (swatch and label on
  // one line, field and palette button on the next); see TokenPanel.
  stacked: boolean;
}

function ColorRow({
  actionKey,
  auto,
  colorFormat,
  kind,
  label,
  onClosePicker,
  onSelectColorFormat,
  onOpenPicker,
  pickerAnchor,
  pickerOpen,
  role,
  shade,
  stacked,
  value,
  variant,
}: ColorRowProps) {
  const { activeMode } = useEditorState();
  const dispatch = useEditorDispatch();

  // The picker's open state and its anchor live in TokenPanel, but
  // the anchor element lives in this row: if the row leaves the
  // layout while its picker is open (its section collapses, above
  // all), the popover would be left anchored to a detached node and
  // Popper would place it at a garbage position when the row comes
  // back. Closing on unmount makes that impossible whatever path
  // removes the row; the refs keep the cleanup from firing when the
  // picker simply moves to another row (this row stays mounted then,
  // only its pickerOpen flag changes).
  const pickerOpenRef = useRef(pickerOpen);
  const onClosePickerRef = useRef(onClosePicker);
  useEffect(() => {
    pickerOpenRef.current = pickerOpen;
    onClosePickerRef.current = onClosePicker;
  });
  useEffect(() => {
    return () => {
      if (pickerOpenRef.current) onClosePickerRef.current();
    };
  }, []);

  const commit = (color: string) => {
    if (kind === 'semantic') {
      dispatch({
        type: 'set-semantic-color',
        mode: activeMode,
        role: role as SemanticPaletteRole,
        variant: variant ?? 'main',
        color,
      });
    } else if (kind === 'grey' && shade !== undefined) {
      dispatch({ type: 'set-grey-color', mode: activeMode, shade, color });
    } else if (kind === 'action' && actionKey !== undefined) {
      dispatch({ type: 'set-action-color', mode: activeMode, key: actionKey, color });
    } else {
      dispatch({ type: 'set-surface-color', mode: activeMode, role: role as SurfacePaletteRole, color });
    }
  };

  const clearVariant = () => {
    if (variant !== 'light' && variant !== 'dark') return;
    dispatch({
      type: 'clear-semantic-color-variant',
      mode: activeMode,
      role: role as SemanticPaletteRole,
      variant,
    });
  };

  // The field shows the stored value under the format lens; the lens
  // is display only, so the field's text and the stored value differ
  // whenever the lens converts (the Default preset's rgba text under
  // HEX shows as an 8-digit hex, its stored string untouched).
  const displayValue = formatStoredColor(value, colorFormat);

  // Typing in the value field commits like the picker's field: a value
  // that parses in any of the three formats (hex is accepted in every
  // mode) dispatches through the row's usual action as one undo step,
  // stored the way the picker stores it (hex when opaque, rgba when
  // alpha is present, hex lowercased); anything else is not a color
  // the picker could represent either, so the field reverts to the
  // displayed value. The same color written another way (a different
  // case, or the same color in another format) also just re-renders,
  // without spending an undo step. A commit closes the row's picker
  // if it is open, since the typed value supersedes the picker's
  // draft. The field is keyed by the stored value and the format (the
  // OpacityRow pattern), so a commit from the picker, an undo, a
  // scheme switch, or a format change re-seeds it with the value the
  // row now shows.
  const commitTypedText = (input: HTMLInputElement | HTMLTextAreaElement) => {
    const text = input.value.trim();
    if (text === displayValue) return;
    const stored = parseColorToStorage(text);
    if (stored === null || stored === value) {
      input.value = displayValue;
      return;
    }
    commit(stored);
    onClosePicker();
  };

  // A palette menu pick commits the swatch's hex through the row's
  // usual action, one undo step, exactly like a picker commit (and it
  // closes the row's picker if one is somehow open, the menu having
  // superseded it).
  const commitPalettePick = (hex: string) => {
    commit(hex);
    onClosePicker();
  };

  const pinnedVariant =
    kind === 'semantic' && (variant === 'light' || variant === 'dark') && !auto;

  // The row's pieces, shared by its two layouts (inline at the
  // panel's wider widths, stacked below the breakpoint; see
  // TokenPanel). Only the arrangement and the field's sizing differ:
  // inline caps the field at its 228px nominal width and right-aligns
  // it, stacked lets the field and the palette button span the full
  // row width between them.
  const swatch = (
    <Box
      sx={{
        bgcolor: value,
        border: shellBorderForMode(activeMode),
        borderRadius: '6px',
        flexShrink: 0,
        height: 24,
        width: 24,
      }}
    />
  );
  const labelText = (
    <Typography
      sx={{
        fontSize: 14,
        lineHeight: '20px',
        ml: 1.5,
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
      title={label}
    >
      {label}
    </Typography>
  );
  const autoMarker = auto ? (
    <Typography
      sx={{
        color: 'text.secondary',
        flexShrink: 0,
        fontSize: 12,
        lineHeight: '20px',
        ml: 1,
      }}
    >
      Auto
    </Typography>
  ) : null;
  const resetButton = pinnedVariant ? (
    <IconButton
      aria-label={`Reset ${label} to auto`}
      onClick={clearVariant}
      size="small"
      sx={{ color: 'text.secondary', flexShrink: 0, ml: 'auto', p: 0.5 }}
      title={`Reset ${label} to auto`}
    >
      <ArrowCounterClockwiseIcon size={16} />
    </IconButton>
  ) : null;
  const field = (
    <Box
      onClick={(event) => onOpenPicker(event.currentTarget)}
      sx={{
        alignItems: 'center',
        // The shell inputs' active state (Karl, Dec 5, 2026): the
        // field carries the active border (shell-border.ts) while
        // its picker is open, and while the input inside holds
        // focus, so the two read as one state.
        border: pickerOpen
          ? shellActiveBorderForMode(activeMode)
          : shellBorderForMode(activeMode),
        borderRadius: '6px',
        display: 'flex',
        height: 32,
        px: 1,
        '&:hover': { bgcolor: 'action.hover' },
        '&:focus-within': { border: shellActiveBorderForMode(activeMode) },
        ...(stacked
          ? { flex: 1, minWidth: 0 }
          : {
              flex: '1 1 auto',
              maxWidth: 228,
              minWidth: 0,
              ml: pinnedVariant ? 0.5 : 'auto',
              width: 228,
            }),
      }}
    >
      <InputBase
        key={`${value}|${colorFormat}`}
        defaultValue={displayValue}
        fullWidth
        inputProps={{ 'aria-label': `${label} value` }}
        onBlur={(event) => commitTypedText(event.target)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commitTypedText(event.currentTarget);
        }}
        sx={{
          fontSize: 14,
          lineHeight: '20px',
          '& input': { p: 0 },
        }}
      />
    </Box>
  );
  const paletteButton = (
    <MuiPaletteButton label={label} mode={activeMode} onPick={commitPalettePick} />
  );
  const picker = pickerOpen && pickerAnchor && (
    <ColorPicker
      anchorEl={pickerAnchor}
      colorFormat={colorFormat}
      label={label}
      mode={activeMode}
      onClose={onClosePicker}
      onCommit={commit}
      onSelectColorFormat={onSelectColorFormat}
      value={value}
    />
  );

  if (stacked) {
    return (
      // Stacked grouping (Karl, Dec 5, 2026): 4px between the set's
      // two lines, against the section's 12px between sets, so a set
      // reads as one unit. The inline layout has no such gap.
      <Stack spacing={0.5}>
        <Box sx={{ alignItems: 'center', display: 'flex' }}>
          {swatch}
          {labelText}
          {autoMarker}
          {resetButton}
        </Box>
        <Box sx={{ alignItems: 'center', display: 'flex' }}>
          {field}
          {paletteButton}
        </Box>
        {picker}
      </Stack>
    );
  }

  return (
    <Box sx={{ alignItems: 'center', display: 'flex', height: 32 }}>
      {swatch}
      {labelText}
      {autoMarker}
      {resetButton}
      {field}
      {paletteButton}
      {picker}
    </Box>
  );
}

// Sections collapse and expand locally (view state only, never in the
// project or the reducer); all three start expanded. Rows are keyed by
// kind, role, and variant, not by value, so a row (and the value field
// a picker is anchored to) survives the commits the picker makes.
interface ColorSectionProps extends ColorSectionData {
  colorFormat: ColorDisplayFormat;
  onClosePicker: () => void;
  onSelectColorFormat: (format: ColorDisplayFormat) => void;
  onOpenPicker: (rowKey: string, anchor: HTMLElement) => void;
  pickerAnchor: HTMLElement | null;
  pickerRowKey: string | null;
  stacked: boolean;
}

function ColorSection({
  colorFormat,
  onClosePicker,
  onSelectColorFormat,
  onOpenPicker,
  pickerAnchor,
  pickerRowKey,
  rows,
  stacked,
  title,
}: ColorSectionProps) {
  const [expanded, setExpanded] = useState(true);
  // Collapsing unmounts the rows, the open picker's anchor among
  // them, so a collapse closes the picker in the same gesture (the
  // row's own unmount cleanup in ColorRow is the backstop).
  const toggleExpanded = () => {
    if (expanded) onClosePicker();
    setExpanded((previous) => !previous);
  };
  return (
    <Stack spacing={1.5}>
      <Box
        aria-expanded={expanded}
        onClick={toggleExpanded}
        role="button"
        sx={{ alignItems: 'center', cursor: 'pointer', display: 'flex' }}
      >
        <Typography sx={{ fontSize: 14, fontWeight: 600, lineHeight: '20px' }}>
          {title}
        </Typography>
        <CaretDownIcon
          size={16}
          style={{
            marginLeft: 'auto',
            transform: expanded ? undefined : 'rotate(-90deg)',
          }}
        />
      </Box>
      {expanded &&
        rows.map((row) => {
          const rowKey = `${row.kind}-${row.role ?? ''}-${row.variant ?? ''}-${row.shade ?? ''}-${row.actionKey ?? ''}`;
          return (
            <ColorRow
              key={rowKey}
              {...row}
              colorFormat={colorFormat}
              onClosePicker={onClosePicker}
              onSelectColorFormat={onSelectColorFormat}
              onOpenPicker={(anchor) => onOpenPicker(rowKey, anchor)}
              pickerAnchor={pickerRowKey === rowKey ? pickerAnchor : null}
              pickerOpen={pickerRowKey === rowKey}
              stacked={stacked}
            />
          );
        })}
    </Stack>
  );
}

// An Action opacity row. It follows the Other tab's
// numeric-field pattern (commit on blur or Enter, invalid entries
// ignored and reverted), except opacities are decimals, so the value
// is clamped to 0 to 1 rather than rounded to an integer. Its two
// layouts follow the panel's width like the color rows' (Karl,
// Dec 5, 2026): stacked below the breakpoint (label line, then the
// field spanning the row), and inline at or above it, where the
// field takes the color rows' full input span as a 264px maximum
// (the 228px field, the 4px margin, and the 32px palette button):
// it starts at 264px, right-aligned by an auto margin, so its
// left edge sits on the color rows' input left edge, and it
// shrinks below 264px when the panel narrows instead of forcing
// the label to truncate (Karl, Dec 6, 2026: a maximum with flex,
// not the fixed 264px this row briefly carried). The label
// truncates like the color rows' labels, which the wide field
// still needs at the tightest widths: at the breakpoint the
// longest label and the field together exceed the row, and the
// label ellipsizes instead of overflowing.
function OpacityRow({
  label,
  opacityKey,
  stacked,
  value,
}: OpacityRowData & { stacked: boolean }) {
  const { activeMode } = useEditorState();
  const dispatch = useEditorDispatch();

  const commit = (event: FocusEvent<HTMLInputElement>) => {
    const parsed = Number(event.target.value);
    if (Number.isFinite(parsed) && event.target.value.trim() !== '') {
      dispatch({
        type: 'set-action-opacity',
        mode: activeMode,
        key: opacityKey,
        value: Math.min(1, Math.max(0, parsed)),
      });
    } else {
      // Not a number: ignore the entry and show the stored value again.
      event.target.value = String(value);
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') event.currentTarget.blur();
  };

  const labelText = (
    <Typography
      sx={{
        fontSize: 14,
        lineHeight: '20px',
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
      title={label}
    >
      {label}
    </Typography>
  );
  const field = (
    <Box
      sx={{
        alignItems: 'center',
        border: shellBorderForMode(activeMode),
        borderRadius: '6px',
        display: 'flex',
        height: 32,
        minWidth: 0,
        // The color fields' 8px inset (Karl, Dec 6, 2026): the value
        // reads left-aligned like the color inputs, not flush
        // against the border.
        px: 1,
        // The shell inputs' shared states (Karl, Dec 5, 2026): the
        // color fields' hover wash, and the active border while the
        // input inside holds focus (shell-border.ts).
        '&:hover': { bgcolor: 'action.hover' },
        '&:focus-within': { border: shellActiveBorderForMode(activeMode) },
        ...(stacked
          ? { flex: 1 }
          // A 264px maximum with flex (Karl, Dec 6, 2026): the
          // field starts at 264px, the color rows' full input
          // span, right-aligned by an auto margin, so its left
          // edge sits on the color rows' input left edge; it
          // shrinks below 264px when the panel narrows instead
          // of forcing the label to truncate. The width is the
          // flex base and the maximum caps the grow, the color
          // field's own shape (its 228px width and cap). The
          // auto margin is the color rows' own treatment; it
          // replaces item 42's fixed 8px margin, which cannot
          // coexist with a right-aligned left edge under
          // variable-length labels. The gap is now the same
          // leftover-space gap the color rows have, and the label
          // truncates before it can run into the field.
          : { flex: '1 1 auto', width: 264, maxWidth: 264, ml: 'auto' }),
      }}
    >
      <InputBase
        key={value}
        defaultValue={String(value)}
        // Left-aligned like the color inputs (Karl, Dec 6, 2026):
        // the value was centered, and fullWidth keeps the input
        // spanning the box so the text sits at its left edge.
        fullWidth
        inputProps={{ 'aria-label': `${label} value` }}
        onBlur={commit}
        onKeyDown={onKeyDown}
        sx={{
          fontSize: 14,
          lineHeight: '20px',
          '& input': { p: 0 },
        }}
      />
    </Box>
  );

  if (stacked) {
    return (
      // The stacked grouping matches the color rows': 4px within
      // the set, the section's 12px between sets (Karl, Dec 5, 2026).
      <Stack spacing={0.5}>
        <Box sx={{ alignItems: 'center', display: 'flex' }}>{labelText}</Box>
        <Box sx={{ alignItems: 'center', display: 'flex' }}>{field}</Box>
      </Stack>
    );
  }

  return (
    <Box sx={{ alignItems: 'center', display: 'flex', height: 32 }}>
      {labelText}
      {field}
    </Box>
  );
}

// An Action color row: in its stacked layout, swatch and label on
// one line, the color string in a full-width bordered field under
// it, the Other tab's easing-row shape, with the row's MUI palette
// button (task 3.8) at the field's right; at the panel's wider
// widths it takes the ColorRow inline arrangement instead (one line,
// the field capped at its 228px nominal width), without gaining a
// picker. The text field is deliberate, not a fallback: MUI's action
// defaults are alpha-bearing rgba strings (rgba(0, 0, 0, 0.04) and
// kin), and this row's contract (task 3.6) is the verbatim string, so
// converting them through the picker would change the resolved theme.
// A text field commits any CSS color string (hex included) on blur or
// Enter as one undoable edit, and an empty entry reverts; the field
// keeps that verbatim-string behaviour under the format lens too,
// since the exact string (an alpha's trailing zero, a three-digit
// hex) is the stored value here. A palette pick is the one-commit
// exception: it stores the swatch's hex through the same action.
function ActionColorRow({
  actionKey,
  label,
  stacked,
  value,
}: ColorRowData & { stacked: boolean }) {
  const { activeMode } = useEditorState();
  const dispatch = useEditorDispatch();

  const commit = (event: FocusEvent<HTMLInputElement>) => {
    const next = event.target.value.trim();
    if (next !== '' && actionKey !== undefined) {
      dispatch({ type: 'set-action-color', mode: activeMode, key: actionKey, color: next });
    } else {
      event.target.value = value;
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') event.currentTarget.blur();
  };
  const pickFromPalette = (hex: string) => {
    if (actionKey === undefined) return;
    dispatch({ type: 'set-action-color', mode: activeMode, key: actionKey, color: hex });
  };

  const swatch = (
    <Box
      sx={{
        bgcolor: value,
        border: shellBorderForMode(activeMode),
        borderRadius: '6px',
        flexShrink: 0,
        height: 24,
        width: 24,
      }}
    />
  );
  // The label truncates exactly as ColorRow's does (Karl, Dec 5,
  // 2026): min-width 0 with hidden overflow and an ellipsis, the
  // full code path on the title. Without it the longest label
  // (action.disabledBackground) could not shrink and ran under the
  // field instead of truncating.
  const labelText = (
    <Typography
      sx={{
        fontSize: 14,
        lineHeight: '20px',
        ml: 1.5,
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
      title={label}
    >
      {label}
    </Typography>
  );
  const field = (
    <Box
      sx={{
        alignItems: 'center',
        bgcolor: 'background.paper',
        border: shellBorderForMode(activeMode),
        borderRadius: '6px',
        display: 'flex',
        height: 32,
        minWidth: 0,
        px: 1,
        '&:hover': { bgcolor: 'action.hover' },
        '&:focus-within': { border: shellActiveBorderForMode(activeMode) },
        ...(stacked
          ? { flex: 1 }
          : { flex: '1 1 auto', maxWidth: 228, ml: 'auto', width: 228 }),
      }}
    >
      <InputBase
        key={value}
        defaultValue={value}
        fullWidth
        inputProps={{ 'aria-label': `${label} value` }}
        onBlur={commit}
        onKeyDown={onKeyDown}
        sx={{ fontSize: 13, fontWeight: 500, lineHeight: '20px', '& input': { p: 0 } }}
      />
    </Box>
  );
  const paletteButton = (
    <MuiPaletteButton label={label} mode={activeMode} onPick={pickFromPalette} />
  );

  if (!stacked) {
    return (
      <Box sx={{ alignItems: 'center', display: 'flex', height: 32 }}>
        {swatch}
        {labelText}
        {field}
        {paletteButton}
      </Box>
    );
  }

  return (
    // The stacked grouping matches ColorRow's: 4px within the set,
    // the section's 12px between sets (Karl, Dec 5, 2026).
    <Stack spacing={0.5}>
      <Box sx={{ alignItems: 'center', display: 'flex' }}>
        {swatch}
        {labelText}
      </Box>
      <Box sx={{ alignItems: 'center', display: 'flex' }}>
        {field}
        {paletteButton}
      </Box>
    </Stack>
  );
}

// A collapsible Color section header in the sections' shared shape:
// the title, a caret that rotates away while collapsed, and the rows
// under it. Collapse is local view state, like every Color section.
function SectionShell({
  children,
  expanded,
  onToggle,
  title,
}: {
  children: ReactNode;
  expanded: boolean;
  onToggle: () => void;
  title: string;
}) {
  return (
    <Stack spacing={1.5}>
      <Box
        aria-expanded={expanded}
        onClick={onToggle}
        role="button"
        sx={{ alignItems: 'center', cursor: 'pointer', display: 'flex' }}
      >
        <Typography sx={{ fontSize: 14, fontWeight: 600, lineHeight: '20px' }}>
          {title}
        </Typography>
        <CaretDownIcon
          size={16}
          style={{
            marginLeft: 'auto',
            transform: expanded ? undefined : 'rotate(-90deg)',
          }}
        />
      </Box>
      {expanded && children}
    </Stack>
  );
}

// The Action section: the action color rows through ActionColorRow.
// The opacity rows are their own section since Dec 4, 2026 (below).
function ActionSection({
  colorRows,
  stacked,
}: {
  colorRows: ColorRowData[];
  stacked: boolean;
}) {
  const [expanded, setExpanded] = useState(true);
  return (
    <SectionShell
      expanded={expanded}
      onToggle={() => setExpanded((previous) => !previous)}
      title="Action"
    >
      {colorRows.map((row) => (
        <ActionColorRow key={row.actionKey} {...row} stacked={stacked} />
      ))}
    </SectionShell>
  );
}

// The Action opacity section: the action group's opacity numbers,
// split out of the Action section (Karl, Dec 4, 2026) so each section
// holds one kind of row. The rows still write palette.action keys
// through set-action-opacity; only their home in the panel moved.
function ActionOpacitySection({
  opacityRows,
  stacked,
}: {
  opacityRows: OpacityRowData[];
  stacked: boolean;
}) {
  const [expanded, setExpanded] = useState(true);
  return (
    <SectionShell
      expanded={expanded}
      onToggle={() => setExpanded((previous) => !previous)}
      title="Action opacity"
    >
      {opacityRows.map((row) => (
        <OpacityRow key={row.opacityKey} {...row} stacked={stacked} />
      ))}
    </SectionShell>
  );
}

export function TokenPanel({ width = PANEL_WIDTH_DEFAULT }: { width?: number }) {
  const { activeMode, project } = useEditorState();
  const [activeTab, setActiveTab] = useState<TokenTab>('Color');
  const [query, setQuery] = useState('');
  const [pickerRowKey, setPickerRowKey] = useState<string | null>(null);
  const [pickerAnchor, setPickerAnchor] = useState<HTMLElement | null>(null);
  // The color format lens (task 3.8): a UI preference like the panel
  // width, persisted in localStorage, chosen from the picker's
  // segmented control and shared by every picker-backed row's field.
  const [colorFormat, setColorFormat] = useState<ColorDisplayFormat>(readStoredColorFormat);
  const palette = project.colorSchemes[activeMode].palette;

  const selectColorFormat = (format: ColorDisplayFormat) => {
    setColorFormat(format);
    storeColorFormat(format);
  };

  const openPicker = (rowKey: string, anchor: HTMLElement) => {
    setPickerRowKey(rowKey);
    setPickerAnchor(anchor);
  };

  const closePicker = () => {
    setPickerRowKey(null);
    setPickerAnchor(null);
  };

  // The picker shows one row's color in one scheme, so the interactions
  // that change what the rows show (switching tab or scheme, filtering
  // with a search) close it instead of leaving it anchored to a row
  // that moved or now shows another color.
  const handleSelectTab = (tab: TokenTab) => {
    setActiveTab(tab);
    closePicker();
  };

  const handleQuery = (value: string) => {
    setQuery(value);
    closePicker();
  };

  // The derived light and dark values the auto rows show, resolved from
  // the same runtime theme the preview renders with, so they track main
  // edits exactly. Rebuilt when the project or the scheme changes.
  const resolvedSemantic = useMemo(
    () => resolveSemanticColors(project, activeMode),
    [project, activeMode],
  );
  const resolvedSurfaces = useMemo(
    () => resolveSurfaceColors(project, activeMode),
    [project, activeMode],
  );

  // The panel search filters the Color tab's rows by token name and hex
  // value (the design spec); sections left with no matching row drop out
  // while a query is active. Other tabs ignore the query.
  const normalizedQuery = query.trim().toLowerCase();
  const sections = buildColorSections(palette, resolvedSemantic, resolvedSurfaces)
    .map((section) => ({
      ...section,
      rows:
        normalizedQuery === ''
          ? section.rows
          : section.rows.filter(
              (row) =>
                row.label.toLowerCase().includes(normalizedQuery) ||
                row.value.toLowerCase().includes(normalizedQuery),
            ),
    }))
    .filter((section) => section.rows.length > 0);

  // The Action sections filter by the same rule (name or value, with
  // opacity values matched as their decimal text), and each drops out
  // when none of its own rows matches.
  const actionData = buildActionSection(palette, activeMode);
  const filteredAction: ActionSectionData =
    normalizedQuery === ''
      ? actionData
      : {
          colorRows: actionData.colorRows.filter(
            (row) =>
              row.label.toLowerCase().includes(normalizedQuery) ||
              row.value.toLowerCase().includes(normalizedQuery),
          ),
          opacityRows: actionData.opacityRows.filter(
            (row) =>
              row.label.toLowerCase().includes(normalizedQuery) ||
              String(row.value).includes(normalizedQuery),
          ),
        };
  const actionColorsVisible = filteredAction.colorRows.length > 0;
  const actionOpacityVisible = filteredAction.opacityRows.length > 0;

  // The Color rows' layout follows the panel's width: inline at or
  // above the breakpoint, stacked below it (panel-width.ts). The
  // width is the prop NewShell's drag state feeds in, so a drag
  // flips the layout live at the crossing.
  const stacked = width < PANEL_STACKED_BREAKPOINT;

  return (
    <Box
      sx={{
        borderRight: 1,
        borderColor: 'divider',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        height: '100%',
        overflow: 'hidden',
        width,
      }}
    >
      <PresetRow mode={activeMode} width={width} />
      <TokenTabList activeTab={activeTab} onSelect={handleSelectTab} />
      <Box sx={{ flex: 1, overflowY: 'auto', px: 1, pb: 2 }}>
        <SearchBox mode={activeMode} onChange={handleQuery} value={query} />
        {activeTab === 'Color' && (
          <>
            <Box sx={{ mt: 1.5 }}>
              <ModeSegmented activeMode={activeMode} onModeChange={closePicker} />
            </Box>
            <Stack divider={<Divider />} spacing={1.5} sx={{ mt: 1.5 }}>
              {sections.map((section) => (
                <ColorSection
                  key={section.title}
                  {...section}
                  colorFormat={colorFormat}
                  onClosePicker={closePicker}
                  onSelectColorFormat={selectColorFormat}
                  onOpenPicker={openPicker}
                  pickerAnchor={pickerAnchor}
                  pickerRowKey={pickerRowKey}
                  stacked={stacked}
                />
              ))}
              {actionColorsVisible && (
                <ActionSection colorRows={filteredAction.colorRows} stacked={stacked} />
              )}
              {actionOpacityVisible && (
                <ActionOpacitySection opacityRows={filteredAction.opacityRows} stacked={stacked} />
              )}
            </Stack>
          </>
        )}
        {activeTab === 'Typography' && (
          <Box sx={{ mt: 1.5 }}>
            <TypographyPanel wide={!stacked} />
          </Box>
        )}
        {activeTab === 'Spacing' && (
          <Box sx={{ mt: 1.5 }}>
            <SpacingPanel wide={!stacked} />
          </Box>
        )}
        {activeTab === 'Radius' && (
          <Box sx={{ mt: 1.5 }}>
            <RadiusPanel wide={!stacked} />
          </Box>
        )}
        {activeTab === 'Shadows' && (
          <Box sx={{ mt: 1.5 }}>
            <ShadowsPanel wide={!stacked} />
          </Box>
        )}
        {activeTab === 'Other' && (
          <Box sx={{ mt: 1.5 }}>
            <OtherPanel wide={!stacked} />
          </Box>
        )}
      </Box>
    </Box>
  );
}
