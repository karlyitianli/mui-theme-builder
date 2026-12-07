import { useRef, useState, type MouseEvent } from 'react';
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';
import { Box, InputBase, Typography } from '@mui/material';

import type { PreviewMode } from '../../state/editor-state.types';
import { shellActiveBorderForMode, shellBorderForMode } from './shell-border';

// Shared chrome pieces for the v2 shell, matching Figma frame 358:10:
// pill tabs (Inter 14/20, 12px horizontal and 4px vertical padding, 6px gap,
// active differs from inactive only in background and text color) and the
// 32px search box with a 1px shell border (shell-border.ts) and 6px radius.

interface PillTabProps {
  active?: boolean;
  label: string;
  // Handlers receive the click event so callers can inspect the clicked
  // element (the token tab row uses its rect to scroll it into view).
  onClick?: (event: MouseEvent<HTMLElement>) => void;
}

export function PillTab({ active = false, label, onClick }: PillTabProps) {
  return (
    <Box
      onClick={onClick}
      sx={{
        bgcolor: active ? 'secondary.main' : 'transparent',
        borderRadius: 999,
        color: active ? 'text.primary' : 'text.secondary',
        cursor: onClick ? 'pointer' : undefined,
        flexShrink: 0,
        fontSize: 14,
        lineHeight: '20px',
        px: 1.5,
        py: 0.5,
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </Box>
  );
}

interface SearchBoxProps {
  mode: PreviewMode;
  onChange?: (value: string) => void;
  value?: string;
}

// Without an onChange the box is the static Phase 1 placeholder. With one
// it is a real controlled search input (Phase 3 preview filtering).
// The box carries the shell inputs' shared states (Karl, Dec 5, 2026):
// the color fields' action.hover wash on hover, and the active border
// (shell-border.ts) while the input inside holds focus.
export function SearchBox({ mode, onChange, value }: SearchBoxProps) {
  return (
    <Box
      sx={{
        alignItems: 'center',
        border: shellBorderForMode(mode),
        borderRadius: '6px',
        display: 'flex',
        gap: 1,
        height: 32,
        px: 1.5,
        '&:hover': { bgcolor: 'action.hover' },
        '&:focus-within': { border: shellActiveBorderForMode(mode) },
      }}
    >
      <MagnifyingGlassIcon color="var(--shell-palette-text-secondary)" size={14} />
      {onChange ? (
        <InputBase
          inputProps={{ 'aria-label': 'Search' }}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Search"
          sx={{ flex: 1, fontSize: 14, lineHeight: '20px' }}
          value={value ?? ''}
        />
      ) : (
        <Typography color="text.secondary" sx={{ fontSize: 14, lineHeight: '20px' }}>
          Search
        </Typography>
      )}
    </Box>
  );
}

// Shared pieces for the Phase 2 token panels, matching the v2 frames for
// the Typography, Spacing, Radius, and Shadows tabs (nodes 294:152,
// 294:298, 294:444, 294:590): 12px semibold secondary section labels, the
// 98x30 numeric value field with a 1px shell border (shell-border.ts)
// and 6px radius (a minus/value/plus stepper until Dec 5, 2026, when
// Karl had the buttons removed for a typed input), and the 28px preset
// pills (paper background with the shell border when inactive, #171717
// with white text when active). Like SearchBox above, these take the
// mode as a prop so their borders follow the scheme-aware shared border
// instead of a fixed light-mode gray.

export function SectionLabel({ children }: { children: string }) {
  return (
    <Typography
      color="text.secondary"
      sx={{ fontSize: 12, fontWeight: 600, lineHeight: '15px' }}
    >
      {children}
    </Typography>
  );
}

interface StepperProps {
  mode: PreviewMode;
  // The field's current display text, exactly as the panel formats it
  // ("8px", "8 px", "1.50"): the input shows it verbatim and an
  // invalid entry reverts to it.
  value: string;
  // The panel's wide arrangement (at or above the Color rows'
  // breakpoint): the box drops its fixed 98px width and fills
  // its row's wrapper at width 100 percent; the wrapper carries
  // the flex and the 264px maximum, the Color rows' full input
  // span (Karl, Dec 5, 2026; corrected to the measured 264px on
  // Dec 6, 2026: the 228px field, the 4px margin, and the 32px
  // palette button; a flexing minimum until Dec 6, 2026, then
  // briefly a fixed 264px, now a maximum with flex so the box
  // shrinks instead of forcing its label to truncate). Below the
  // breakpoint the box keeps the fixed width the frames draw.
  wide?: boolean;
  // The field's name, carried onto the input as its aria-label.
  label?: string;
  // 'integer' rounds the parsed entry before it commits (radius,
  // elevation, spacing, and base font size are whole-number fields);
  // 'decimal' commits it as typed (font size, line height, letter
  // spacing). Defaults to 'decimal'.
  kind?: 'decimal' | 'integer';
  // When given, the value is an editable numeric text field that
  // commits the parsed number through this callback (the panel clamps
  // it to the field's range); without it the value renders as static
  // text, exactly as the Phase 2 panels rendered it.
  onCommit?: (value: number) => void;
}

// A typed entry is a number with the field's own px suffix allowed
// ("8", "8px", "8 px", "-0.5"): the panels display values with the
// suffix, so an entry that keeps it still parses. Anything else
// (letters, a second dot, a bare sign, an empty field) does not parse
// and never commits.
const entryPattern = /^([+-]?(?:\d+\.?\d*|\.\d+))\s*(?:px)?$/i;

function parseEntry(text: string): number | null {
  const match = entryPattern.exec(text.trim());
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

export function Stepper({ kind = 'decimal', label, mode, onCommit, value, wide = false }: StepperProps) {
  // The draft is the text being typed; null means the field shows the
  // stored display value. Committing follows the Other tab's numeric
  // fields (task 3.5): parse on blur or Enter, ignore an entry that
  // does not parse so the field reverts, and revert on Escape without
  // committing. Enter commits directly (the color fields' pattern,
  // task 3.7) rather than relying on the blur it triggers, and the
  // committed-text ref keeps that blur from committing a second time.
  // Karl removed the stepper's plus/minus buttons on Dec 5, 2026 in
  // favour of this typed input, and matched its text to the color
  // token inputs the same day: left-aligned at the regular weight
  // (no fontWeight override, the color inputs' effective 400) with
  // the color fields' 8px inset (px: 1 on the box below).
  const [draft, setDraft] = useState<string | null>(null);
  const committedTextRef = useRef<string | null>(null);
  const cancelledRef = useRef(false);

  const tryCommit = (text: string | null) => {
    if (text === null || committedTextRef.current === text) return;
    const parsed = parseEntry(text);
    if (parsed === null) return;
    committedTextRef.current = text;
    onCommit?.(kind === 'integer' ? Math.round(parsed) : parsed);
  };

  const handleBlur = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      setDraft(null);
      return;
    }
    tryCommit(draft);
    setDraft(null);
  };

  return (
    <Box
      sx={{
        alignItems: 'center',
        bgcolor: 'background.paper',
        border: shellBorderForMode(mode),
        borderRadius: '6px',
        display: 'flex',
        height: 30,
        overflow: 'hidden',
        px: 1,
        // The shell inputs' shared states (Karl, Dec 5, 2026): the
        // color fields' hover wash, and the active border while the
        // input inside holds focus (shell-border.ts).
        '&:hover': { bgcolor: 'action.hover' },
        '&:focus-within': { border: shellActiveBorderForMode(mode) },
        ...(wide
          ? { width: '100%' }
          : { flexShrink: 0, width: 98 }),
      }}
    >
      {onCommit ? (
        <InputBase
          inputProps={{ 'aria-label': label ?? 'Value' }}
          onBlur={handleBlur}
          onChange={(event) => setDraft(event.target.value)}
          onFocus={() => {
            committedTextRef.current = null;
            setDraft((current) => current ?? value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              tryCommit(draft);
              event.currentTarget.blur();
            } else if (event.key === 'Escape') {
              cancelledRef.current = true;
              setDraft(null);
              event.currentTarget.blur();
            }
          }}
          sx={{
            flex: 1,
            fontSize: 13,
            lineHeight: '20px',
            '& input': { p: 0 },
          }}
          value={draft ?? value}
        />
      ) : (
        <Typography
          sx={{
            flex: 1,
            fontSize: 13,
            lineHeight: '20px',
          }}
        >
          {value}
        </Typography>
      )}
    </Box>
  );
}

interface StepperRowProps {
  kind?: 'decimal' | 'integer';
  label: string;
  mode: PreviewMode;
  value: string;
  onCommit?: (value: number) => void;
  // The panel's wide arrangement: the field's wrapper flexes with
  // the row at a 264px maximum (Karl, Dec 6, 2026), right-aligned
  // by an auto margin, so the Stepper's left edge sits on the
  // color rows' input left edge; the wrapper shrinks below the
  // maximum when the panel narrows instead of forcing the label
  // to truncate. The wrapper is the plain auto margin in the
  // narrow layout, as before.
  wide?: boolean;
}

// Label on the left in the 12px semibold secondary section style, field
// pinned to the right edge, as in the frames' global value rows.
export function StepperRow({ kind, label, mode, onCommit, value, wide = false }: StepperRowProps) {
  return (
    <Box sx={{ alignItems: 'center', display: 'flex', height: 30 }}>
      <SectionLabel>{label}</SectionLabel>
      <Box sx={wide ? { flex: '1 1 auto', maxWidth: 264, ml: 'auto' } : { ml: 'auto' }}>
        <Stepper kind={kind} label={label} mode={mode} onCommit={onCommit} value={value} wide={wide} />
      </Box>
    </Box>
  );
}

// Same row with the label in the 14px regular style the frames use for the
// per-component override rows (Button, Card, Input).
export function ComponentStepperRow({ kind, label, mode, onCommit, value, wide = false }: StepperRowProps) {
  return (
    <Box sx={{ alignItems: 'center', display: 'flex', height: 30 }}>
      <Typography sx={{ fontSize: 14, lineHeight: '20px' }}>{label}</Typography>
      <Box sx={wide ? { flex: '1 1 auto', maxWidth: 264, ml: 'auto' } : { ml: 'auto' }}>
        <Stepper kind={kind} label={label} mode={mode} onCommit={onCommit} value={value} wide={wide} />
      </Box>
    </Box>
  );
}

interface PresetPillsProps {
  activeIndex: number;
  gap?: number;
  mode: PreviewMode;
  options: string[];
  // When given, the pills become buttons that report their index
  // (Phase 5 wiring); without it they render as the static Phase 2 pills.
  onSelect?: (index: number) => void;
}

export function PresetPills({ activeIndex, gap = 12, mode, onSelect, options }: PresetPillsProps) {
  return (
    <Box sx={{ display: 'flex', gap: `${gap}px` }}>
      {options.map((option, index) => {
        const active = index === activeIndex;
        return (
          <Box
            component={onSelect ? 'button' : 'div'}
            key={option}
            onClick={onSelect ? () => onSelect(index) : undefined}
            type={onSelect ? 'button' : undefined}
            sx={{
              alignItems: 'center',
              bgcolor: active ? 'primary.main' : 'background.paper',
              border: active ? '1px solid transparent' : shellBorderForMode(mode),
              borderRadius: 999,
              color: active ? 'primary.contrastText' : 'text.primary',
              cursor: onSelect ? 'pointer' : undefined,
              display: 'flex',
              fontFamily: 'inherit',
              fontSize: 13,
              fontWeight: 500,
              height: 28,
              justifyContent: 'center',
              lineHeight: '16px',
              px: 1.5,
              whiteSpace: 'nowrap',
            }}
          >
            {option}
          </Box>
        );
      })}
    </Box>
  );
}
