import { describe, expect, it } from 'vitest';

import {
  deriveContainedPrimaryRecipe,
  deriveContainedPrimarySchemeStyle,
  primaryToHsl,
} from './button-recipe';

// Task 1.7 (Karl's Dec 4, 2026 video): the contained primary recipe
// is derived from the primary token in HSL space, with the original
// recipe's lightness relationships as offsets from the primary's
// lightness and its saturation proportions (20/35 for the lighter
// stops, 30/35 for the mid stops) applied to the primary's own
// saturation. These tests pin the derivation itself; the options and
// export pins live in theme-presets.test.ts.
describe('primaryToHsl', () => {
  it('parses hex primaries, saturated and achromatic', () => {
    expect(primaryToHsl('#ff0000')).toEqual({ hue: 0, saturation: 100, lightness: 50 });
    const neutral = primaryToHsl('#171717');
    expect(neutral.hue).toBe(0);
    expect(neutral.saturation).toBe(0);
    expect(neutral.lightness).toBeCloseTo(9.02, 2);
    expect(primaryToHsl('#fff')).toEqual({ hue: 0, saturation: 0, lightness: 100 });
  });

  it('parses hsl and rgb primaries and ignores alpha', () => {
    expect(primaryToHsl('hsl(220, 35%, 3%)')).toEqual({
      hue: 220,
      saturation: 35,
      lightness: 3,
    });
    expect(primaryToHsl('rgba(255, 0, 0, 0.5)')).toEqual({
      hue: 0,
      saturation: 100,
      lightness: 50,
    });
  });

  it('falls back to a neutral mid grey for values with no parseable hue', () => {
    expect(primaryToHsl('var(--mui-palette-primary-main)')).toEqual({
      hue: 0,
      saturation: 0,
      lightness: 50,
    });
  });
});

describe('deriveContainedPrimaryRecipe (task 1.7)', () => {
  it("reproduces the original recipe's lightnesses as neutral greys for Black's primaries", () => {
    // Black's primaries (#171717 light, #fafafa dark) are achromatic,
    // so the derived recipe is the original treatment with the slate
    // tint removed: identical lightnesses, zero saturation.
    expect(deriveContainedPrimaryRecipe('#171717', '#fafafa')).toEqual({
      light: {
        color: 'white',
        backgroundColor: 'hsl(0, 0%, 3%)',
        backgroundImage: 'linear-gradient(to bottom, hsl(0, 0%, 25%), hsl(0, 0%, 6%))',
        border: '1px solid hsl(0, 0%, 25%)',
        boxShadow: 'inset 0 1px 0 hsl(0, 0%, 35%), inset 0 -1px 0 1px hsl(0, 0%, 0%)',
        hover: {
          backgroundImage: 'none',
          backgroundColor: 'hsl(0, 0%, 25%)',
          boxShadow: 'none',
        },
        active: { backgroundColor: 'hsl(0, 0%, 6%)' },
      },
      dark: {
        color: 'black',
        backgroundColor: 'hsl(0, 0%, 97%)',
        backgroundImage: 'linear-gradient(to bottom, hsl(0, 0%, 94%), hsl(0, 0%, 97%))',
        border: '1px solid hsl(0, 0%, 97%)',
        boxShadow: 'inset 0 -1px 0 hsl(0, 0%, 80%)',
        hover: {
          backgroundImage: 'none',
          backgroundColor: 'hsl(0, 0%, 80%)',
          boxShadow: 'none',
        },
        active: { backgroundColor: 'hsl(0, 0%, 65%)' },
      },
    });
  });

  it('derives the full treatment in the primary hue for a saturated primary (red, the video example)', () => {
    expect(deriveContainedPrimaryRecipe('#ff0000', '#ff0000')).toEqual({
      light: {
        color: 'white',
        backgroundColor: 'hsl(0, 100%, 44%)',
        backgroundImage: 'linear-gradient(to bottom, hsl(0, 57%, 66%), hsl(0, 86%, 47%))',
        border: '1px solid hsl(0, 57%, 66%)',
        boxShadow: 'inset 0 1px 0 hsl(0, 57%, 76%), inset 0 -1px 0 1px hsl(0, 0%, 0%)',
        hover: {
          backgroundImage: 'none',
          backgroundColor: 'hsl(0, 57%, 66%)',
          boxShadow: 'none',
        },
        active: { backgroundColor: 'hsl(0, 86%, 47%)' },
      },
      dark: {
        color: 'black',
        backgroundColor: 'hsl(0, 100%, 49%)',
        backgroundImage: 'linear-gradient(to bottom, hsl(0, 86%, 46%), hsl(0, 100%, 49%))',
        border: '1px solid hsl(0, 100%, 49%)',
        boxShadow: 'inset 0 -1px 0 hsl(0, 86%, 32%)',
        hover: {
          backgroundImage: 'none',
          backgroundColor: 'hsl(0, 57%, 32%)',
          boxShadow: 'none',
        },
        active: { backgroundColor: 'hsl(0, 57%, 17%)' },
      },
    });
  });

  it("keeps a saturated primary's hue across every stop", () => {
    // MUI blue #1976d2 is hsl(210, 79%, 46%): the light scheme's
    // stops stay at hue 210 with the recipe's saturation scales.
    const style = deriveContainedPrimarySchemeStyle('#1976d2', 'light');
    expect(style.backgroundColor).toBe('hsl(210, 79%, 40%)');
    expect(style.backgroundImage).toBe(
      'linear-gradient(to bottom, hsl(210, 45%, 62%), hsl(210, 67%, 43%))',
    );
    expect(style.border).toBe('1px solid hsl(210, 45%, 62%)');
  });

  it('yields neutral greys for an achromatic primary at any lightness', () => {
    const style = deriveContainedPrimarySchemeStyle('#808080', 'light');
    expect(style.backgroundColor).toBe('hsl(0, 0%, 44%)');
    expect(style.backgroundImage).toBe(
      'linear-gradient(to bottom, hsl(0, 0%, 66%), hsl(0, 0%, 47%))',
    );
    expect(JSON.stringify(style)).not.toMatch(/hsl\((?!0, 0%)/);
  });

  it('flips the text convention per scheme: light text on the light scheme button, dark on the dark', () => {
    expect(deriveContainedPrimarySchemeStyle('#171717', 'light').color).toBe('white');
    expect(deriveContainedPrimarySchemeStyle('#fafafa', 'dark').color).toBe('black');
  });

  it('clamps derived lightnesses to the 0 to 100 range', () => {
    const fromWhite = deriveContainedPrimarySchemeStyle('#ffffff', 'light');
    expect(fromWhite.backgroundImage).toBe(
      'linear-gradient(to bottom, hsl(0, 0%, 100%), hsl(0, 0%, 97%))',
    );
    const fromBlack = deriveContainedPrimarySchemeStyle('#000000', 'dark');
    expect(fromBlack.backgroundColor).toBe('hsl(0, 0%, 0%)');
  });

  it("derives each scheme from its own primary, not the other scheme's", () => {
    const recipe = deriveContainedPrimaryRecipe('#ff0000', '#fafafa');
    expect(recipe.light.backgroundColor).toBe('hsl(0, 100%, 44%)');
    expect(recipe.dark.backgroundColor).toBe('hsl(0, 0%, 97%)');
  });
});
