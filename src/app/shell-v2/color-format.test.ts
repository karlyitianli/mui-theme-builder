import { afterEach, describe, expect, it } from 'vitest';

import {
  COLOR_FORMAT_DEFAULT,
  COLOR_FORMAT_STORAGE_KEY,
  colorToStorageString,
  formatColor,
  formatStoredColor,
  nextColorFormat,
  parseColor,
  parseColorToStorage,
  readStoredColorFormat,
  storeColorFormat,
} from './color-format';

// The color format lens (task 3.8): parsing, display conversion, and
// the storage rule are pure, so they are pinned here at the unit
// level; the panel and picker behaviour built on them is pinned in
// color-format.test.tsx.

describe('parseColor', () => {
  it('parses hex in 3, 6, and 8 digits', () => {
    expect(parseColor('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor('#171717')).toEqual({ r: 23, g: 23, b: 23, a: 1 });
    expect(parseColor('#000000de')).toEqual({ r: 0, g: 0, b: 0, a: 222 / 255 });
    expect(parseColor('#ABCDEF')).toEqual({ r: 171, g: 205, b: 239, a: 1 });
  });

  it('parses rgb and rgba, with fraction or percentage alpha', () => {
    expect(parseColor('rgb(33, 150, 243)')).toEqual({ r: 33, g: 150, b: 243, a: 1 });
    expect(parseColor('rgba(0, 0, 0, 0.87)')).toEqual({ r: 0, g: 0, b: 0, a: 0.87 });
    expect(parseColor('rgba(0,0,0,50%)')).toEqual({ r: 0, g: 0, b: 0, a: 0.5 });
  });

  it('parses hsl and hsla', () => {
    expect(parseColor('hsl(240, 100%, 50%)')).toEqual({ r: 0, g: 0, b: 255, a: 1 });
    expect(parseColor('hsla(0, 100%, 50%, 0.5)')).toEqual({ r: 255, g: 0, b: 0, a: 0.5 });
    expect(parseColor('hsl(120, 100%, 25%)')).toEqual({ r: 0, g: 128, b: 0, a: 1 });
  });

  it('rejects text that is not a color it can store', () => {
    expect(parseColor('#12')).toBeNull();
    expect(parseColor('#12345')).toBeNull();
    expect(parseColor('red')).toBeNull();
    expect(parseColor('var(--mui-palette-primary-main)')).toBeNull();
    expect(parseColor('')).toBeNull();
  });
});

describe('formatColor', () => {
  it('renders an opaque color in all three formats', () => {
    const color = { r: 23, g: 23, b: 23, a: 1 };
    expect(formatColor(color, 'hex')).toBe('#171717');
    expect(formatColor(color, 'rgba')).toBe('rgba(23, 23, 23, 1)');
    expect(formatColor(color, 'hsla')).toBe('hsla(0, 0%, 9%, 1)');
    expect(formatColor({ r: 33, g: 150, b: 243, a: 1 }, 'hsla')).toBe('hsla(207, 90%, 54%, 1)');
  });

  it('renders an alpha color as 8-digit hex, rgba, and hsla', () => {
    const color = { r: 0, g: 0, b: 0, a: 222 / 255 };
    expect(formatColor(color, 'hex')).toBe('#000000de');
    expect(formatColor(color, 'rgba')).toBe('rgba(0, 0, 0, 0.87)');
    expect(formatColor(color, 'hsla')).toBe('hsla(0, 0%, 0%, 0.87)');
  });
});

describe('formatStoredColor', () => {
  it('renders a stored hex as-is in HEX mode, digit count and all', () => {
    expect(formatStoredColor('#fff', 'hex')).toBe('#fff');
    expect(formatStoredColor('#171717', 'hex')).toBe('#171717');
    expect(formatStoredColor('#000000de', 'hex')).toBe('#000000de');
  });

  it('converts a stored rgba under every mode', () => {
    expect(formatStoredColor('rgba(0, 0, 0, 0.87)', 'hex')).toBe('#000000de');
    expect(formatStoredColor('rgba(0, 0, 0, 0.12)', 'hex')).toBe('#0000001f');
    expect(formatStoredColor('rgba(0, 0, 0, 0.87)', 'rgba')).toBe('rgba(0, 0, 0, 0.87)');
    expect(formatStoredColor('rgba(0, 0, 0, 0.87)', 'hsla')).toBe('hsla(0, 0%, 0%, 0.87)');
    expect(formatStoredColor('#171717', 'rgba')).toBe('rgba(23, 23, 23, 1)');
  });

  it('leaves a value the parser does not know untouched in every mode', () => {
    expect(formatStoredColor('red', 'hex')).toBe('red');
    expect(formatStoredColor('red', 'rgba')).toBe('red');
    expect(formatStoredColor('red', 'hsla')).toBe('red');
  });
});

describe('the storage rule', () => {
  it('stores opaque colors as lowercase hex, from any format', () => {
    expect(parseColorToStorage('#ABCDEF')).toBe('#abcdef');
    expect(parseColorToStorage('rgba(18, 52, 86, 1)')).toBe('#123456');
    expect(parseColorToStorage('hsla(240, 100%, 50%, 1)')).toBe('#0000ff');
    expect(parseColorToStorage('#0000ffff')).toBe('#0000ff');
  });

  it('stores alpha colors as rgba, from any format', () => {
    expect(parseColorToStorage('#000000de')).toBe('rgba(0, 0, 0, 0.87)');
    expect(parseColorToStorage('rgba(0, 0, 0, 0.10)')).toBe('rgba(0, 0, 0, 0.1)');
    expect(parseColorToStorage('hsla(240, 100%, 50%, 0.5)')).toBe('rgba(0, 0, 255, 0.5)');
    expect(colorToStorageString({ r: 0, g: 0, b: 0, a: 0.5 })).toBe('rgba(0, 0, 0, 0.5)');
  });

  it('rejects unparseable text', () => {
    expect(parseColorToStorage('#12')).toBeNull();
    expect(parseColorToStorage('blue')).toBeNull();
  });
});

describe('the format cycle and its persistence', () => {
  afterEach(() => {
    window.localStorage.removeItem(COLOR_FORMAT_STORAGE_KEY);
  });

  it('cycles HEX to RGBA to HSLA and back', () => {
    expect(nextColorFormat('hex')).toBe('rgba');
    expect(nextColorFormat('rgba')).toBe('hsla');
    expect(nextColorFormat('hsla')).toBe('hex');
  });

  it('defaults to HEX when nothing is stored', () => {
    expect(readStoredColorFormat()).toBe(COLOR_FORMAT_DEFAULT);
    expect(readStoredColorFormat()).toBe('hex');
  });

  it('round-trips a stored format', () => {
    storeColorFormat('hsla');
    expect(window.localStorage.getItem(COLOR_FORMAT_STORAGE_KEY)).toBe('hsla');
    expect(readStoredColorFormat()).toBe('hsla');
  });

  it('falls back to HEX for a corrupt stored value', () => {
    window.localStorage.setItem(COLOR_FORMAT_STORAGE_KEY, 'cmyk');
    expect(readStoredColorFormat()).toBe('hex');
  });
});
