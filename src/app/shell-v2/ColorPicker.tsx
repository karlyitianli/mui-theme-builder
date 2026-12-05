import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { EyedropperIcon } from '@phosphor-icons/react/dist/csr/Eyedropper';
import { PaletteIcon } from '@phosphor-icons/react/dist/csr/Palette';
import {
  Box,
  ClickAwayListener,
  IconButton,
  InputBase,
  Paper,
  Popper,
  Tooltip,
  Typography,
} from '@mui/material';

import type { PreviewMode } from '../../state/editor-state.types';
import {
  COLOR_FORMAT_ORDER,
  colorToStorageString,
  formatColor,
  parseColorToHsva,
  parseColorToStorage,
  rgbaFromHsva,
  rgbaToHsl,
  type ColorDisplayFormat,
  type HsvaColor,
} from './color-format';
import { hsvToHex } from './color-utils';
import { PaletteBrowser } from './PaletteBrowser';
import { shellBorderForMode } from './shell-border';

// Color picker popover for the Color tab's rows, following Karl's
// reference screenshots (Dec 4, 2026): a saturation/value square, a
// hue slider, and an alpha slider on a checkered track, all three
// with large circular thumbs; under them a segmented control for the
// format (HEX, RGBA, HSLA) with an eyedropper button at its right,
// and a fields row that follows the format (HEX plus A, R/G/B/A, or
// H/S/L/A). Karl's reference also shows Recently used and Saved
// swatches sections; both are deliberately absent (Recently used
// excluded by Karl, Saved swatches considered and declined on Dec 4,
// 2026).
//
// The format is the shared display lens of task 3.8 (see
// color-format.ts): the segmented control replaces the small in-field
// switcher the picker carried before, and the state, persistence,
// lens behaviour, and storage rule are unchanged; only the control's
// form and placement moved. The eyedropper invokes the browser
// EyeDropper API where it exists and is hidden where it does not.
//
// The picker owns a local HSVA draft. Drags on the square or the
// sliders and edits in the fields move the thumbs and the fields'
// text live, but nothing reaches the project until a drag ends
// (pointer up) or a field commits (blur or Enter) with values that
// parse, so one gesture is one undo step. Text that does not parse
// reverts to the draft color without dispatching, and closing the
// popover (Esc or clicking away) discards any uncommitted text. The
// parent renders this only while its row is the open one, so the
// draft initializes from the row's current color on every open.
//
// Under the fields, the "MUI palette" toggle opens the palette
// browser (task 3.3, PaletteBrowser.tsx): the official
// @mui/material/colors tokens, searchable by name, shade, and hex.
// Picking a swatch commits through the same path as a finished drag,
// one undo step, and closes the popover.

interface ColorPickerProps {
  anchorEl: HTMLElement;
  colorFormat: ColorDisplayFormat;
  label: string;
  mode: PreviewMode;
  onClose: () => void;
  onCommit: (color: string) => void;
  onSelectColorFormat: (format: ColorDisplayFormat) => void;
  value: string;
}

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

const thumbSx = {
  border: '3px solid #ffffff',
  borderRadius: '50%',
  boxShadow: '0 1px 4px rgba(0, 0, 0, 0.35)',
  height: 24,
  pointerEvents: 'none',
  position: 'absolute',
  transform: 'translate(-50%, -50%)',
  width: 24,
} as const;

// A stored value the parser does not know cannot seed the draft; the
// rows only ever hold hex and rgba strings, so the fallback is a
// formality.
function draftFromValue(value: string): HsvaColor {
  return parseColorToHsva(value) ?? { h: 0, s: 0, v: 0, a: 1 };
}

// The segmented control's text and the eyedropper icon flip with
// the mode (Karl, Dec 4, 2026): #0a0a0a on the light popover,
// #fafafa on the dark one. Item 33 fixed both at #0a0a0a and
// flagged the caveat that the popover's Paper follows the shell
// theme for the scheme being edited, which made the fixed
// near-black invisible on the dark surface; this flip resolves it.
// Within a mode the value is the same selected or not.
function pickerInkForMode(mode: PreviewMode): string {
  return mode === 'dark' ? '#fafafa' : '#0a0a0a';
}

// The fields row follows the active format: one text per channel,
// labelled by its aria word (which the tests and assistive tech read)
// and by the short caption Karl's reference prints above each field.
type PickerFieldKey =
  | 'hex'
  | 'alpha'
  | 'red'
  | 'green'
  | 'blue'
  | 'hue'
  | 'saturation'
  | 'lightness';

type PickerFieldTexts = Record<PickerFieldKey, string>;

const FIELD_WORDS: Record<PickerFieldKey, string> = {
  hex: 'hex',
  alpha: 'alpha',
  red: 'red',
  green: 'green',
  blue: 'blue',
  hue: 'hue',
  saturation: 'saturation',
  lightness: 'lightness',
};

const FIELD_SPECS: Record<
  ColorDisplayFormat,
  { caption: string; flex: number; key: PickerFieldKey }[]
> = {
  hex: [
    { caption: 'HEX', flex: 3, key: 'hex' },
    { caption: 'A', flex: 1, key: 'alpha' },
  ],
  rgba: [
    { caption: 'R', flex: 1, key: 'red' },
    { caption: 'G', flex: 1, key: 'green' },
    { caption: 'B', flex: 1, key: 'blue' },
    { caption: 'A', flex: 1, key: 'alpha' },
  ],
  hsla: [
    { caption: 'H', flex: 1, key: 'hue' },
    { caption: 'S', flex: 1, key: 'saturation' },
    { caption: 'L', flex: 1, key: 'lightness' },
    { caption: 'A', flex: 1, key: 'alpha' },
  ],
};

// Alpha as the fields write it: two decimals at most, trailing zeros
// dropped (1, 0.87, 0.5), matching the storage form's precision.
function alphaFieldText(a: number): string {
  return String(Math.round(Math.min(1, Math.max(0, a)) * 100) / 100);
}

function fieldTextsFor(hsva: HsvaColor): PickerFieldTexts {
  const rgba = rgbaFromHsva(hsva);
  const hsl = rgbaToHsl(rgba);
  return {
    hex: hsvToHex(hsva),
    alpha: alphaFieldText(hsva.a),
    red: String(rgba.r),
    green: String(rgba.g),
    blue: String(rgba.b),
    hue: String(Math.round(hsl.h) % 360),
    saturation: String(Math.round(hsl.s)),
    lightness: String(Math.round(hsl.l)),
  };
}

// The alpha field takes a fraction (0 to 1) or a percentage.
function parseAlphaField(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const percent = trimmed.endsWith('%');
  const parsed = Number(percent ? trimmed.slice(0, -1) : trimmed);
  if (!Number.isFinite(parsed)) return null;
  return Math.min(1, Math.max(0, percent ? parsed / 100 : parsed));
}

// A numeric channel field: any finite number, rounded and clamped to
// its range (degrees wrap later, in the color parser itself).
function parseChannelField(text: string, max: number): number | null {
  const trimmed = text.trim().replace(/%$/, '');
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return null;
  return Math.min(max, Math.max(0, Math.round(parsed)));
}

// The whole field set of the active format as one color, or null when
// any field does not parse: the set is the unit of validity, so a
// half-typed channel never moves the draft on its own.
function parseFieldSet(
  format: ColorDisplayFormat,
  texts: PickerFieldTexts,
): HsvaColor | null {
  const a = parseAlphaField(texts.alpha);
  if (a === null) return null;
  if (format === 'hex') {
    const base = parseColorToHsva(texts.hex.trim());
    return base === null ? null : { ...base, a };
  }
  if (format === 'rgba') {
    const r = parseChannelField(texts.red, 255);
    const g = parseChannelField(texts.green, 255);
    const b = parseChannelField(texts.blue, 255);
    if (r === null || g === null || b === null) return null;
    return parseColorToHsva(`rgba(${r}, ${g}, ${b}, ${a})`);
  }
  const h = parseChannelField(texts.hue, 360);
  const s = parseChannelField(texts.saturation, 100);
  const l = parseChannelField(texts.lightness, 100);
  if (h === null || s === null || l === null) return null;
  return parseColorToHsva(`hsla(${h}, ${s}%, ${l}%, ${a})`);
}

interface EyeDropperResult {
  sRGBHex: string;
}

interface EyeDropperInstance {
  open: () => Promise<EyeDropperResult>;
}

type EyeDropperConstructor = new () => EyeDropperInstance;

// The EyeDropper API is Chromium-only and absent from the DOM lib
// types, so it is read off window through a local structural type;
// where it does not exist, the eyedropper button does not render.
function eyeDropperConstructor(): EyeDropperConstructor | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { EyeDropper?: EyeDropperConstructor }).EyeDropper;
}

export function ColorPicker({
  anchorEl,
  colorFormat,
  label,
  mode,
  onClose,
  onCommit,
  onSelectColorFormat,
  value,
}: ColorPickerProps) {
  const [hsva, setHsva] = useState<HsvaColor>(() => draftFromValue(value));
  const [fieldTexts, setFieldTexts] = useState<PickerFieldTexts>(() =>
    fieldTextsFor(draftFromValue(value)),
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const hsvaRef = useRef(hsva);
  const lastCommittedRef = useRef(parseColorToStorage(value) ?? value);
  const dragTargetRef = useRef<'alpha' | 'hue' | 'square' | null>(null);
  const fieldsValid = parseFieldSet(colorFormat, fieldTexts) !== null;
  const pickerInk = pickerInkForMode(mode);
  const draftHex = hsvToHex(hsva);
  const draftRgba = formatColor(rgbaFromHsva(hsva), 'rgba');
  const EyeDropperCtor = eyeDropperConstructor();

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
    setFieldTexts(fieldTextsFor(next));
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

  const alphaHsva = (event: ReactPointerEvent<HTMLElement>): HsvaColor => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      ...hsvaRef.current,
      a: rect.width > 0 ? clamp01((event.clientX - rect.left) / rect.width) : hsvaRef.current.a,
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

  const handleAlphaPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    dragTargetRef.current = 'alpha';
    capturePointer(event);
    applyHsva(alphaHsva(event));
  };

  const handleAlphaPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (dragTargetRef.current === 'alpha') applyHsva(alphaHsva(event));
  };

  const handleAlphaPointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    if (dragTargetRef.current !== 'alpha') return;
    dragTargetRef.current = null;
    const next = alphaHsva(event);
    applyHsva(next);
    commitValue(colorToStorageString(rgbaFromHsva(next)));
  };

  const handleFieldChange = (key: PickerFieldKey, text: string) => {
    const next = { ...fieldTexts, [key]: text };
    setFieldTexts(next);
    // A complete, parseable field set moves the thumbs to the typed
    // color right away; the commit itself still waits for blur or
    // Enter.
    const parsed = parseFieldSet(colorFormat, next);
    if (parsed !== null) {
      hsvaRef.current = parsed;
      setHsva(parsed);
    }
  };

  const commitFields = () => {
    const parsed = parseFieldSet(colorFormat, fieldTexts);
    if (parsed === null) {
      setFieldTexts(fieldTextsFor(hsvaRef.current));
      return;
    }
    hsvaRef.current = parsed;
    setHsva(parsed);
    setFieldTexts(fieldTextsFor(parsed));
    commitValue(colorToStorageString(rgbaFromHsva(parsed)));
  };

  const handleFieldBlur = () => {
    // Starting a drag blurs the field (the pointer press lands on the
    // square or a slider first); that blur belongs to the drag, whose
    // own pointer-up commit is the one step for the gesture.
    if (dragTargetRef.current !== null) return;
    commitFields();
  };

  // The segmented control: the lens lives in the panel (it also
  // drives the panel inputs), so the click re-reads the fields under
  // the chosen format locally and hands the choice to the parent to
  // persist and share. The draft color itself does not move.
  const handleSelectFormat = (format: ColorDisplayFormat) => {
    if (format === colorFormat) return;
    setFieldTexts(fieldTextsFor(hsvaRef.current));
    onSelectColorFormat(format);
  };

  // An eyedropper pick is a finished gesture like a drag end: it
  // moves the draft to the picked color and commits it as the
  // gesture's one undo step. Cancelling the browser's picker rejects
  // the promise and changes nothing.
  const handleEyeDropper = async () => {
    if (!EyeDropperCtor) return;
    try {
      const result = await new EyeDropperCtor().open();
      const parsed = parseColorToHsva(result.sRGBHex);
      if (parsed === null) return;
      hsvaRef.current = parsed;
      setHsva(parsed);
      setFieldTexts(fieldTextsFor(parsed));
      commitValue(colorToStorageString(rgbaFromHsva(parsed)));
    } catch {
      // The user cancelled the pick; nothing changes.
    }
  };

  // A palette pick is a finished gesture like a drag end: it moves the
  // draft to the picked token, commits it as the gesture's one undo
  // step, and closes the popover on the committed color.
  const handlePalettePick = (hex: string) => {
    const parsed = parseColorToHsva(hex);
    if (parsed !== null) {
      hsvaRef.current = parsed;
      setHsva(parsed);
      setFieldTexts(fieldTextsFor(parsed));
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

  const { r, g, b } = rgbaFromHsva(hsva);

  return (
    <Popper
      anchorEl={anchorEl}
      modifiers={[{ name: 'offset', options: { offset: [0, 8] } }]}
      open
      placement="bottom-start"
      sx={{ zIndex: 1300 }}
    >
      <ClickAwayListener onClickAway={handleClickAway}>
        <Paper elevation={8} sx={{ borderRadius: '8px', p: 1.5, width: 288 }}>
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
                left: `${hsva.s * 100}%`,
                top: `${(1 - hsva.v) * 100}%`,
              }}
            />
          </Box>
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
              height: 14,
              mt: 1.5,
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
          <Box
            data-testid="color-picker-alpha"
            onPointerCancel={() => {
              dragTargetRef.current = null;
            }}
            onPointerDown={handleAlphaPointerDown}
            onPointerMove={handleAlphaPointerMove}
            onPointerUp={handleAlphaPointerUp}
            sx={{
              backgroundImage: `linear-gradient(to right, rgba(${r}, ${g}, ${b}, 0), rgba(${r}, ${g}, ${b}, 1)), conic-gradient(#cfcfcf 0 25%, #ffffff 0 50%, #cfcfcf 0 75%, #ffffff 0)`,
              backgroundSize: 'auto, 12px 12px',
              borderRadius: 999,
              cursor: 'pointer',
              height: 14,
              mt: 1.5,
              position: 'relative',
              touchAction: 'none',
            }}
          >
            <Box
              sx={{
                ...thumbSx,
                bgcolor: draftRgba,
                left: `${hsva.a * 100}%`,
                top: '50%',
              }}
            />
          </Box>
          <Box sx={{ alignItems: 'center', display: 'flex', gap: 1, mt: 1.5 }}>
            {/* The segmented control (Karl, Dec 5, 2026): the segment
                dividers are the group's own outline border, taken from
                the same shellBorderForMode value as the frame, so the
                two can never drift apart; the text is the mode's ink
                (pickerInkForMode) at the regular weight, selected or
                not. */}
            <Box
              sx={{
                border: shellBorderForMode(mode),
                borderRadius: '6px',
                display: 'flex',
                flex: 1,
                overflow: 'hidden',
              }}
            >
              {COLOR_FORMAT_ORDER.map((format, index) => {
                const active = format === colorFormat;
                return (
                  <Box
                    aria-pressed={active}
                    component="button"
                    key={format}
                    onClick={() => handleSelectFormat(format)}
                    sx={{
                      background: 'none',
                      bgcolor: active ? 'action.selected' : 'transparent',
                      border: 'none',
                      borderLeft: index === 0 ? 'none' : shellBorderForMode(mode),
                      color: pickerInk,
                      cursor: 'pointer',
                      flex: 1,
                      fontSize: 12,
                      fontWeight: 400,
                      letterSpacing: '0.06em',
                      py: 0.75,
                      '&:hover': { bgcolor: active ? 'action.selected' : 'action.hover' },
                    }}
                    type="button"
                  >
                    {format.toUpperCase()}
                  </Box>
                );
              })}
            </Box>
            {EyeDropperCtor && (
              <Tooltip placement="top" title="Pick color from screen">
                <IconButton
                  aria-label="Pick color from screen"
                  onClick={handleEyeDropper}
                  size="small"
                  sx={{
                    border: shellBorderForMode(mode),
                    borderRadius: '6px',
                    color: pickerInk,
                    flexShrink: 0,
                  }}
                >
                  <EyedropperIcon size={16} />
                </IconButton>
              </Tooltip>
            )}
          </Box>
          <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
            {FIELD_SPECS[colorFormat].map((spec, index) => (
              <Box key={spec.key} sx={{ flex: spec.flex, minWidth: 0 }}>
                <Typography
                  sx={{ color: 'text.secondary', fontSize: 11, lineHeight: '14px', mb: 0.5 }}
                >
                  {spec.caption}
                </Typography>
                <Box
                  sx={{
                    alignItems: 'center',
                    border: shellBorderForMode(mode),
                    borderRadius: '6px',
                    display: 'flex',
                    height: 36,
                    px: 1,
                  }}
                >
                  <InputBase
                    autoFocus={index === 0}
                    error={!fieldsValid}
                    fullWidth
                    inputProps={{
                      'aria-label': `${label} ${FIELD_WORDS[spec.key]} value`,
                    }}
                    onBlur={handleFieldBlur}
                    onChange={(event) => handleFieldChange(spec.key, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        commitFields();
                        event.currentTarget.blur();
                      }
                    }}
                    sx={{ fontSize: 14, lineHeight: '20px' }}
                    value={fieldTexts[spec.key]}
                  />
                </Box>
              </Box>
            ))}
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
