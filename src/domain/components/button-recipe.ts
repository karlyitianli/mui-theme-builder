import { decomposeColor } from '@mui/material/styles';

import type {
  ButtonContainedPrimaryRecipe,
  ButtonContainedPrimarySchemeStyle,
} from './button.types';

// The contained primary button recipe (task 1.6, Karl's Dec 3, 2026
// decision), ported from the MUI Dashboard template's "Get the
// discount" button (mui/material-ui v9.6.0,
// docs/data/material/getting-started/templates/shared-theme/
// customizations/inputs.tsx, the MuiButton contained primary
// variant): a dark gradient with inset edge lighting and a 1px border
// in the light scheme, no drop shadow; the dark scheme flips to dark
// text on the mirror light gradient. The source defines no disabled
// or focus style for this variant, so the recipe carries none.
//
// Task 1.7 (Karl's Dec 4, 2026 video): the recipe's values are no
// longer the template's hard-coded hsl(220, ...) literals. They are
// derived from the primary token, per Karl's approved rule: the top
// gradient stop lightened from primary, the bottom stop darkened,
// the border in the lighter (top) tone, the inset shadows tinted
// from the same hues, mirrored in dark mode, with hover flattening
// to the top tone and active to the bottom tone. The derivation works
// in HSL space from the primary's own hue and saturation, with the
// lightness relationships of the original recipe expressed as
// offsets from the primary's lightness:
//
//   Light scheme (dark button, white text):
//     background        primary lightness - 6, full saturation
//     gradient top      + 16, saturation x 20/35 (also the border
//                       and the hover background)
//     gradient bottom   - 3,  saturation x 30/35 (also the active
//                       background)
//     top inset         + 26, saturation x 20/35
//     bottom inset      the primary's hue at 0% saturation and 0%
//                       lightness: the original's fixed black edge
//   Dark scheme (light button, black text):
//     background        - 1, full saturation (also the gradient's
//                       bottom stop and the border)
//     gradient top      - 4,  saturation x 30/35
//     bottom inset      - 18, saturation x 30/35
//     hover background  - 18, saturation x 20/35
//     active background - 33, saturation x 20/35
//
// The saturation scales are the original recipe's own proportions:
// its base stops sit at 35% saturation where its lighter stops sit
// at 20% and its mid stops at 30%. Anchored on Black's primaries
// (#171717 light, #fafafa dark, both achromatic), the derivation
// reproduces the original's lightnesses exactly (3/25/6/35 light,
// 97/94/80/65 dark) as neutral greys; the original's blue tint came
// from its slate primary, not from the treatment. A saturated
// primary yields the same treatment in its own hue.

interface HslComponents {
  hue: number;
  saturation: number;
  lightness: number;
}

function rgbToHsl(red: number, green: number, blue: number): HslComponents {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  if (max === min) {
    return { hue: 0, saturation: 0, lightness: lightness * 100 };
  }
  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hue: number;
  if (max === r) {
    hue = (g - b) / delta + (g < b ? 6 : 0);
  } else if (max === g) {
    hue = (b - r) / delta + 2;
  } else {
    hue = (r - g) / delta + 4;
  }
  return { hue: hue * 60, saturation: saturation * 100, lightness: lightness * 100 };
}

// The primary's HSL components. Hex, rgb(a), and hsl(a) values parse
// through MUI's decomposeColor; an alpha channel is ignored (the
// recipe derives from the opaque color). Anything else (a named
// color, a var() reference, a wide-gamut color() value) falls back
// to a neutral mid grey: such a value cannot anchor a hue, and the
// builder's own paths only ever store hex primaries.
export function primaryToHsl(color: string): HslComponents {
  try {
    const decomposed = decomposeColor(color);
    if (decomposed.type === 'hsl' || decomposed.type === 'hsla') {
      const [hue, saturation, lightness] = decomposed.values;
      return { hue, saturation, lightness };
    }
    if (decomposed.type === 'rgb' || decomposed.type === 'rgba') {
      const [red, green, blue] = decomposed.values;
      return rgbToHsl(red, green, blue);
    }
  } catch {
    // decomposeColor throws on formats it does not support; the
    // fallback below covers those.
  }
  return { hue: 0, saturation: 0, lightness: 50 };
}

const LIGHTER_SATURATION = 20 / 35;
const MID_SATURATION = 30 / 35;

function gradientStop(
  primary: HslComponents,
  saturationScale: number,
  lightnessOffset: number,
): string {
  const hue = Math.round(primary.hue) % 360;
  const saturation = Math.round(primary.saturation * saturationScale);
  const lightness = Math.min(100, Math.max(0, Math.round(primary.lightness + lightnessOffset)));
  return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
}

// One scheme's recipe style, derived from that scheme's primary main
// color. The light scheme assumes a dark primary (light text on the
// dark derived button); the dark scheme assumes a light primary
// (dark text on the light derived button), the original recipe's
// per-scheme text convention.
export function deriveContainedPrimarySchemeStyle(
  primaryMain: string,
  scheme: 'light' | 'dark',
): ButtonContainedPrimarySchemeStyle {
  const primary = primaryToHsl(primaryMain);

  if (scheme === 'light') {
    const background = gradientStop(primary, 1, -6);
    const top = gradientStop(primary, LIGHTER_SATURATION, 16);
    const bottom = gradientStop(primary, MID_SATURATION, -3);
    const topInset = gradientStop(primary, LIGHTER_SATURATION, 26);
    const bottomInset = `hsl(${Math.round(primary.hue) % 360}, 0%, 0%)`;
    return {
      color: 'white',
      backgroundColor: background,
      backgroundImage: `linear-gradient(to bottom, ${top}, ${bottom})`,
      border: `1px solid ${top}`,
      boxShadow: `inset 0 1px 0 ${topInset}, inset 0 -1px 0 1px ${bottomInset}`,
      hover: { backgroundImage: 'none', backgroundColor: top, boxShadow: 'none' },
      active: { backgroundColor: bottom },
    };
  }

  const background = gradientStop(primary, 1, -1);
  const top = gradientStop(primary, MID_SATURATION, -4);
  const inset = gradientStop(primary, MID_SATURATION, -18);
  const hover = gradientStop(primary, LIGHTER_SATURATION, -18);
  const active = gradientStop(primary, LIGHTER_SATURATION, -33);
  return {
    color: 'black',
    backgroundColor: background,
    backgroundImage: `linear-gradient(to bottom, ${top}, ${background})`,
    border: `1px solid ${background}`,
    boxShadow: `inset 0 -1px 0 ${inset}`,
    hover: { backgroundImage: 'none', backgroundColor: hover, boxShadow: 'none' },
    active: { backgroundColor: active },
  };
}

// The full recipe for a project: each scheme's style derived from
// that scheme's own primary main, so the two schemes' buttons follow
// their own primaries independently.
export function deriveContainedPrimaryRecipe(
  lightPrimaryMain: string,
  darkPrimaryMain: string,
): ButtonContainedPrimaryRecipe {
  return {
    light: deriveContainedPrimarySchemeStyle(lightPrimaryMain, 'light'),
    dark: deriveContainedPrimarySchemeStyle(darkPrimaryMain, 'dark'),
  };
}
