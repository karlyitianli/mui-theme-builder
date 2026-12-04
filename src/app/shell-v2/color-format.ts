// Display formats for color values in the Color panel and its picker
// (task 3.8): HEX, RGBA, and HSLA, chosen from the picker's segmented
// control. The format is a display lens and a UI preference only: it
// persists in localStorage beside the panel width (panel-width.ts),
// drives how the picker's fields and every picker-backed panel input
// render their stored value, and never rewrites a stored value by
// itself. A committed edit stores hex when the color is opaque and
// rgba when it carries alpha, so the exported theme stays idiomatic
// MUI (MUI's own text and divider defaults are rgba strings) whatever
// lens the edit was typed under.

import { hexToHsv, hsvToHex } from './color-utils';
import type { HsvColor } from './color-utils';

export type ColorDisplayFormat = 'hex' | 'rgba' | 'hsla';

export const COLOR_FORMAT_ORDER: readonly ColorDisplayFormat[] = ['hex', 'rgba', 'hsla'];
export const COLOR_FORMAT_DEFAULT: ColorDisplayFormat = 'hex';
export const COLOR_FORMAT_STORAGE_KEY = 'mui-theme-builder:color-format';

export function readStoredColorFormat(): ColorDisplayFormat {
  try {
    const stored = window.localStorage.getItem(COLOR_FORMAT_STORAGE_KEY);
    return COLOR_FORMAT_ORDER.includes(stored as ColorDisplayFormat)
      ? (stored as ColorDisplayFormat)
      : COLOR_FORMAT_DEFAULT;
  } catch {
    return COLOR_FORMAT_DEFAULT;
  }
}

export function storeColorFormat(format: ColorDisplayFormat): void {
  try {
    window.localStorage.setItem(COLOR_FORMAT_STORAGE_KEY, format);
  } catch {
    // Storage can be unavailable (private browsing, quota); the format
    // then simply lasts for the session.
  }
}

// A parsed CSS color: channels 0 to 255, alpha 0 to 1. The parser
// accepts every form a project value or a typed entry can take: hex
// with 3, 6, or 8 digits, rgb()/rgba(), and hsl()/hsla(), with the
// alpha as a fraction or a percentage. Anything else (named colors,
// CSS variables, malformed text) parses to null and is left alone by
// the lens.
export interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

const HEX_VALUE = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB_VALUE =
  /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)(%?)\s*)?\)$/i;
const HSL_VALUE =
  /^hsla?\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)%\s*,\s*(\d+(?:\.\d+)?)%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)(%?)\s*)?\)$/i;

function clampChannel(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value)));
}

function clampAlpha(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function parseAlpha(text: string | undefined, percent: string | undefined): number {
  if (text === undefined) return 1;
  const value = Number(text);
  return clampAlpha(percent === '%' ? value / 100 : value);
}

export interface HslColor {
  h: number;
  s: number;
  l: number;
}

// The HSL channels of a parsed color (hue in degrees, saturation and
// lightness in percent): the picker's HSLA fields read them.
export function rgbaToHsl(color: RgbaColor): HslColor {
  return rgbToHsl(color);
}

function rgbToHsl({ r, g, b }: RgbaColor): HslColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / delta) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / delta + 2);
    else h = 60 * ((rn - gn) / delta + 4);
  }
  if (h < 0) h += 360;
  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  return { h, s: s * 100, l: l * 100 };
}

function hslToRgb({ h, s, l }: HslColor, a: number): RgbaColor {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.min(100, Math.max(0, s)) / 100;
  const lig = Math.min(100, Math.max(0, l)) / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let rgb: [number, number, number];
  if (hue < 60) rgb = [c, x, 0];
  else if (hue < 120) rgb = [x, c, 0];
  else if (hue < 180) rgb = [0, c, x];
  else if (hue < 240) rgb = [0, x, c];
  else if (hue < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return {
    r: clampChannel((rgb[0] + m) * 255),
    g: clampChannel((rgb[1] + m) * 255),
    b: clampChannel((rgb[2] + m) * 255),
    a,
  };
}

export function parseColor(value: string): RgbaColor | null {
  const text = value.trim();
  const hexMatch = HEX_VALUE.exec(text);
  if (hexMatch) {
    const digits = hexMatch[1].toLowerCase();
    if (digits.length === 3) {
      return {
        r: parseInt(digits[0] + digits[0], 16),
        g: parseInt(digits[1] + digits[1], 16),
        b: parseInt(digits[2] + digits[2], 16),
        a: 1,
      };
    }
    return {
      r: parseInt(digits.slice(0, 2), 16),
      g: parseInt(digits.slice(2, 4), 16),
      b: parseInt(digits.slice(4, 6), 16),
      a: digits.length === 8 ? parseInt(digits.slice(6, 8), 16) / 255 : 1,
    };
  }
  const rgbMatch = RGB_VALUE.exec(text);
  if (rgbMatch) {
    return {
      r: clampChannel(Number(rgbMatch[1])),
      g: clampChannel(Number(rgbMatch[2])),
      b: clampChannel(Number(rgbMatch[3])),
      a: parseAlpha(rgbMatch[4], rgbMatch[5]),
    };
  }
  const hslMatch = HSL_VALUE.exec(text);
  if (hslMatch) {
    return hslToRgb(
      { h: Number(hslMatch[1]), s: Number(hslMatch[2]), l: Number(hslMatch[3]) },
      parseAlpha(hslMatch[4], hslMatch[5]),
    );
  }
  return null;
}

function channelHex(channel: number): string {
  return clampChannel(channel).toString(16).padStart(2, '0');
}

// Alpha as the builder writes it: two decimals at most, trailing zeros
// dropped (0.87, 0.5, 0.04), matching MUI's own rgba strings.
function formatAlpha(a: number): string {
  const rounded = Math.round(clampAlpha(a) * 100) / 100;
  return String(rounded);
}

// The alpha a stored value effectively carries, at the two-decimal
// precision the storage form keeps: an 8-digit hex's 222/255 lands on
// MUI's own 0.87, and anything that rounds to 1 is opaque.
function effectiveAlpha(a: number): number {
  return Math.round(clampAlpha(a) * 100) / 100;
}

export function formatColor(color: RgbaColor, format: ColorDisplayFormat): string {
  const alpha = effectiveAlpha(color.a);
  if (format === 'hex') {
    const base = `#${channelHex(color.r)}${channelHex(color.g)}${channelHex(color.b)}`;
    return alpha >= 1 ? base : `${base}${channelHex(alpha * 255)}`;
  }
  if (format === 'rgba') {
    return `rgba(${clampChannel(color.r)}, ${clampChannel(color.g)}, ${clampChannel(color.b)}, ${formatAlpha(color.a)})`;
  }
  const { h, s, l } = rgbToHsl(color);
  const hue = Math.round(h) % 360;
  return `hsla(${hue}, ${Math.round(s)}%, ${Math.round(l)}%, ${formatAlpha(color.a)})`;
}

// How a stored value renders under the lens. A stored hex renders
// as-is in HEX mode (its own digit count and case are the value's);
// every other combination converts through the parser, and a value
// the parser does not know (a named color, say) renders untouched in
// every mode.
export function formatStoredColor(value: string, format: ColorDisplayFormat): string {
  if (format === 'hex' && HEX_VALUE.test(value.trim())) return value;
  const parsed = parseColor(value);
  return parsed === null ? value : formatColor(parsed, format);
}

// The storage form a committed edit takes: hex when the color is
// opaque, rgba when it carries alpha, so exports stay idiomatic MUI
// whatever format the edit was typed or picked under.
export function colorToStorageString(color: RgbaColor): string {
  if (effectiveAlpha(color.a) >= 1) {
    return `#${channelHex(color.r)}${channelHex(color.g)}${channelHex(color.b)}`;
  }
  return `rgba(${clampChannel(color.r)}, ${clampChannel(color.g)}, ${clampChannel(color.b)}, ${formatAlpha(color.a)})`;
}

// Parse a typed or picked value straight to its storage form; null
// when the text is not a color the builder can store.
export function parseColorToStorage(text: string): string | null {
  const parsed = parseColor(text);
  return parsed === null ? null : colorToStorageString(parsed);
}

// Bridges between the parser and the picker's HSV draft (color-utils):
// the draft works on the opaque hue/saturation/value triple, with the
// alpha riding alongside it.
export interface HsvaColor extends HsvColor {
  a: number;
}

export function parseColorToHsva(value: string): HsvaColor | null {
  const parsed = parseColor(value);
  if (parsed === null) return null;
  const hsv = hexToHsv(
    `#${channelHex(parsed.r)}${channelHex(parsed.g)}${channelHex(parsed.b)}`,
  );
  return { ...hsv, a: parsed.a };
}

export function rgbaFromHsva(hsva: HsvaColor): RgbaColor {
  const hex = hsvToHex(hsva);
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
    a: hsva.a,
  };
}
