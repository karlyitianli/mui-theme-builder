import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ArrowsLeftRightIcon } from '@phosphor-icons/react/dist/csr/ArrowsLeftRight';
import { PaletteIcon } from '@phosphor-icons/react/dist/csr/Palette';
import { Box, ClickAwayListener, InputBase, Paper, Popper, Typography } from '@mui/material';

import type { PreviewMode } from '../../state/editor-state.types';
import {
  colorToStorageString,
  formatColor,
  nextColorFormat,
  parseColorToHsva,
  parseColorToStorage,
  rgbaFromHsva,
  type ColorDisplayFormat,
  type HsvaColor,
} from './color-format';
import { hsvToHex } from './color-utils';
import { PaletteBrowser } from './PaletteBrowser';
import { shellBorderForMode } from './shell-border';

// Color picker popover for the Color tab's rows, following Karl's
// screenshot (Nov 25, 2026): a saturation/value square, a hue slider
// with a live preview swatch, and a value field under them. Since task
// 3.8 the field's format cycles HEX, RGBA, HSLA through the small
// switcher at the field's right (the format is a shared display lens,
// see color-format.ts); there is still no opacity slider and no
// eyedropper, but a value carrying alpha (the Default preset's rgba
// text and divider strings) now parses properly, its alpha rides
// along in the draft untouched by drags, and a committed edit stores
// hex when opaque and rgba when alpha is present.
//
// The picker owns a local HSVA draft. Drags on the square or slider
// and edits in the value field move the thumbs, the preview swatch,
// and the field's text live, but nothing reaches the project until a
// drag ends (pointer up) or the field commits (blur or Enter) with a
// value that parses, so one gesture is one undo step. Text that does
// not parse reverts to the draft color without dispatching, and
// closing the popover (Esc or clicking away) discards any uncommitted
// text. The parent renders this only while its row is the open one,
// so the draft initializes from the row's current color on every open.
//
// Under the field, the "MUI palette" toggle opens the palette browser
// (task 3.3, PaletteBrowser.tsx): the official @mui/material/colors
// tokens, searchable by name, shade, and hex. Picking a swatch commits
// through the same path as a finished drag, one undo step, and closes
// the popover.

interface ColorPickerProps {
  anchorEl: HTMLElement;
  colorFormat: ColorDisplayFormat;
  label: string;
  mode: PreviewMode;
  onClose: () => void;
  onCommit: (color: string) => void;
  onCycleColorFormat: () => void;
  value: string;
}

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

const thumbSx = {
  border: '2px solid #ffffff',
  borderRadius: '50%',
  boxShadow: '0 1px 4px rgba(0, 0, 0, 0.35)',
  height: 14,
  pointerEvents: 'none',
  position: 'absolute',
  transform: 'translate(-50%, -50%)',
  width: 14,
} as const;

// A stored value the parser does not know cannot seed the draft; the
// rows only ever hold hex and rgba strings, so the fallback is a
// formality.
function draftFromValue(value: string): HsvaColor {
  return parseColorToHsva(value) ?? { h: 0, s: 0, v: 0, a: 1 };
}

export function ColorPicker({
  anchorEl,
  colorFormat,
  label,
  mode,
  onClose,
  onCommit,
  onCycleColorFormat,
  value,
}: ColorPickerProps) {
  const [hsva, setHsva] = useState<HsvaColor>(() => draftFromValue(value));
  const [valueText, setValueText] = useState(
    () => formatColor(rgbaFromHsva(draftFromValue(value)), colorFormat),
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const hsvaRef = useRef(hsva);
  const lastCommittedRef = useRef(parseColorToStorage(value) ?? value);
  const dragTargetRef = useRef<'hue' | 'square' | null>(null);
  const textValid = parseColorToStorage(valueText) !== null;
  const draftHex = hsvToHex(hsva);
  const formatLabel = colorFormat.toUpperCase();

  // Popper has no built-in Esc handling, so listen for it directly.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const applyHsva = (next: HsvaColor) => {
    hsvaRef.current = next;
    setHsva(next);
    setValueText(formatColor(rgbaFromHsva(next), colorFormat));
  };

  // Dispatch at most once per distinct stored color, so a commit
  // repeated by a blur right after Enter (or a drag that ends where it
  // started) does not add an empty undo step. The comparison is in
  // storage form, so a draft that returns to the row's color under a
  // different spelling (the Default preset's #fff paper, say) is the
  // no-op it should be.
  const commitValue = (storage: string) => {
    if (storage === lastCommittedRef.current) return;
    lastCommittedRef.current = storage;
    onCommit(storage);
  };

  const capturePointer = (event: ReactPointerEvent<HTMLElement>) => {
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointers (tests) and some browsers reject capture; the
      // drag still works from the element's own pointer events.
    }
  };

  const squareHsva = (event: ReactPointerEvent<HTMLElement>): HsvaColor => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      ...hsvaRef.current,
      s: rect.width > 0 ? clamp01((event.clientX - rect.left) / rect.width) : hsvaRef.current.s,
      v:
        rect.height > 0
          ? 1 - clamp01((event.clientY - rect.top) / rect.height)
          : hsvaRef.current.v,
    };
  };

  const hueHsva = (event: ReactPointerEvent<HTMLElement>): HsvaColor => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      ...hsvaRef.current,
      h: rect.width > 0 ? clamp01((event.clientX - rect.left) / rect.width) * 360 : hsvaRef.current.h,
    };
  };

  const handleSquarePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    dragTargetRef.current = 'square';
    capturePointer(event);
    applyHsva(squareHsva(event));
  };

  const handleSquarePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (dragTargetRef.current === 'square') applyHsva(squareHsva(event));
  };

  const handleSquarePointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    if (dragTargetRef.current !== 'square') return;
    dragTargetRef.current = null;
    const next = squareHsva(event);
    applyHsva(next);
    commitValue(colorToStorageString(rgbaFromHsva(next)));
  };

  const handleHuePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    dragTargetRef.current = 'hue';
    capturePointer(event);
    applyHsva(hueHsva(event));
  };

  const handleHuePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (dragTargetRef.current === 'hue') applyHsva(hueHsva(event));
  };

  const handleHuePointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    if (dragTargetRef.current !== 'hue') return;
    dragTargetRef.current = null;
    const next = hueHsva(event);
    applyHsva(next);
    commitValue(colorToStorageString(rgbaFromHsva(next)));
  };

  const handleValueChange = (text: string) => {
    setValueText(text);
    // A complete color in any of the three formats moves the thumbs
    // to the typed color right away; the commit itself still waits
    // for blur or Enter.
    const parsed = parseColorToHsva(text);
    if (parsed !== null) {
      hsvaRef.current = parsed;
      setHsva(parsed);
    }
  };

  const commitValueText = () => {
    const storage = parseColorToStorage(valueText);
    if (storage === null) {
      setValueText(formatColor(rgbaFromHsva(hsvaRef.current), colorFormat));
      return;
    }
    const parsed = parseColorToHsva(valueText);
    if (parsed !== null) {
      hsvaRef.current = parsed;
      setHsva(parsed);
      setValueText(formatColor(rgbaFromHsva(parsed), colorFormat));
    }
    commitValue(storage);
  };

  const handleValueBlur = () => {
    // Starting a drag blurs the field (the pointer press lands on the
    // square or slider first); that blur belongs to the drag, whose own
    // pointer-up commit is the one step for the gesture.
    if (dragTargetRef.current !== null) return;
    commitValueText();
  };

  // The format switcher: the lens lives in the panel (it also drives
  // the panel inputs), so the click re-renders this field under the
  // next format locally and hands the cycle to the parent to persist
  // and share. The draft color itself does not move.
  const handleCycleFormat = () => {
    const next = nextColorFormat(colorFormat);
    setValueText(formatColor(rgbaFromHsva(hsvaRef.current), next));
    onCycleColorFormat();
  };

  // A palette pick is a finished gesture like a drag end: it moves the
  // draft to the picked token, commits it as the gesture's one undo
  // step, and closes the popover on the committed color.
  const handlePalettePick = (hex: string) => {
    const parsed = parseColorToHsva(hex);
    if (parsed !== null) {
      hsvaRef.current = parsed;
      setHsva(parsed);
      setValueText(formatColor(rgbaFromHsva(parsed), colorFormat));
    }
    commitValue(hex);
    onClose();
  };

  const handleClickAway = (event: Event) => {
    // The anchor hex box toggles the picker through its own click, so
    // presses on it are not click-aways.
    if (event.target instanceof Node && anchorEl.contains(event.target)) return;
    onClose();
  };

  return (
    <Popper
      anchorEl={anchorEl}
      modifiers={[{ name: 'offset', options: { offset: [0, 8] } }]}
      open
      placement="bottom-start"
      sx={{ zIndex: 1300 }}
    >
      <ClickAwayListener onClickAway={handleClickAway}>
        <Paper elevation={8} sx={{ borderRadius: '8px', p: 1.5, width: paletteOpen ? 288 : 264 }}>
          <Box
            data-testid="color-picker-square"
            onPointerCancel={() => {
              dragTargetRef.current = null;
            }}
            onPointerDown={handleSquarePointerDown}
            onPointerMove={handleSquarePointerMove}
            onPointerUp={handleSquarePointerUp}
            sx={{
              backgroundColor: `hsl(${hsva.h}, 100%, 50%)`,
              backgroundImage:
                'linear-gradient(to top, #000000, rgba(0, 0, 0, 0)), linear-gradient(to right, #ffffff, rgba(255, 255, 255, 0))',
              borderRadius: '4px',
              cursor: 'crosshair',
              height: 160,
              position: 'relative',
              touchAction: 'none',
            }}
          >
            <Box
              sx={{
                ...thumbSx,
                bgcolor: draftHex,
                left: `${hsva.s * 100}%`,
                top: `${(1 - hsva.v) * 100}%`,
              }}
            />
          </Box>
          <Box sx={{ alignItems: 'center', display: 'flex', gap: 1.5, mt: 1.5 }}>
            <Box
              sx={{
                bgcolor: draftHex,
                border: shellBorderForMode(mode),
                borderRadius: '50%',
                flexShrink: 0,
                height: 28,
                width: 28,
              }}
            />
            <Box
              data-testid="color-picker-hue"
              onPointerCancel={() => {
                dragTargetRef.current = null;
              }}
              onPointerDown={handleHuePointerDown}
              onPointerMove={handleHuePointerMove}
              onPointerUp={handleHuePointerUp}
              sx={{
                background:
                  'linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
                borderRadius: 999,
                cursor: 'pointer',
                flex: 1,
                height: 12,
                position: 'relative',
                touchAction: 'none',
              }}
            >
              <Box
                sx={{
                  ...thumbSx,
                  bgcolor: draftHex,
                  left: `${(hsva.h / 360) * 100}%`,
                  top: '50%',
                }}
              />
            </Box>
          </Box>
          <Box
            sx={{
              alignItems: 'center',
              border: shellBorderForMode(mode),
              borderRadius: '6px',
              display: 'flex',
              height: 36,
              mt: 1.5,
              pl: 1,
              pr: 0.5,
            }}
          >
            <InputBase
              autoFocus
              error={!textValid}
              fullWidth
              inputProps={{
                'aria-label': `${label} hex value`,
                style: { textAlign: 'center' },
              }}
              onBlur={handleValueBlur}
              onChange={(event) => handleValueChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  commitValueText();
                  event.currentTarget.blur();
                }
              }}
              sx={{ fontSize: 14, lineHeight: '20px' }}
              value={valueText}
            />
            <Box
              aria-label={`Switch color format, currently ${formatLabel}`}
              component="button"
              onClick={handleCycleFormat}
              sx={{
                alignItems: 'center',
                background: 'none',
                border: 'none',
                borderRadius: '4px',
                color: 'text.secondary',
                cursor: 'pointer',
                display: 'flex',
                flexShrink: 0,
                fontSize: 11,
                gap: 0.5,
                letterSpacing: '0.08em',
                ml: 0.5,
                px: 0.75,
                py: 0.5,
                '&:hover': { bgcolor: 'action.hover' },
              }}
              type="button"
            >
              <ArrowsLeftRightIcon size={12} />
              {formatLabel}
            </Box>
          </Box>
          <Box
            aria-expanded={paletteOpen}
            onClick={() => setPaletteOpen((previous) => !previous)}
            role="button"
            sx={{
              alignItems: 'center',
              border: shellBorderForMode(mode),
              borderRadius: '6px',
              cursor: 'pointer',
              display: 'flex',
              height: 36,
              justifyContent: 'center',
              mt: 1.5,
              px: 1,
            }}
          >
            <PaletteIcon size={16} />
            <Typography sx={{ fontSize: 14, lineHeight: '20px', ml: 1 }}>MUI palette</Typography>
          </Box>
          {paletteOpen && (
            <PaletteBrowser label={label} mode={mode} onPick={handlePalettePick} />
          )}
        </Paper>
      </ClickAwayListener>
    </Popper>
  );
}
