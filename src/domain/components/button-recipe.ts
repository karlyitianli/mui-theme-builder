import type { ButtonContainedPrimaryRecipe } from './button.types';

// The MUI Dashboard template's "Get the discount" button recipe
// (task 1.6, Karl's Dec 3, 2026 decision), ported from
// mui/material-ui v9.6.0, docs/data/material/getting-started/
// templates/shared-theme/customizations/inputs.tsx (the MuiButton
// customization's contained primary variant), with the gray scale
// resolved from the same folder's themePrimitives.ts. A dark
// gradient with inset edge lighting and a 1px border in the light
// scheme, no drop shadow; the dark scheme flips to dark text on the
// mirror light gradient. The source defines no disabled or focus
// style for this variant, so the recipe carries none. The source's
// dark boxShadow literal carries a doubled space after the offset
// ('inset 0 -1px 0' followed by two spaces before the hsl value);
// it is stored here in the normalized single-space form the
// browser computes.
//
// Two consumers, one source of truth: the Black preset's factory
// stores the recipe in its project data (so Black projects carry it
// as values, like every other preset value), and the builder's app
// shell prescribes the same recipe in its own fixed theme
// (shell-theme.ts; Karl extended task 1.6 to the shell the same day).
// A fresh object per call, so no consumer can mutate another's copy.
export function dashboardContainedPrimaryRecipe(): ButtonContainedPrimaryRecipe {
  return {
    light: {
      // gray 900 base, gray 700 to gray 800 gradient, gray 700
      // border, gray 600 top inset over a black bottom inset.
      color: 'white',
      backgroundColor: 'hsl(220, 35%, 3%)',
      backgroundImage:
        'linear-gradient(to bottom, hsl(220, 20%, 25%), hsl(220, 30%, 6%))',
      border: '1px solid hsl(220, 20%, 25%)',
      boxShadow:
        'inset 0 1px 0 hsl(220, 20%, 35%), inset 0 -1px 0 1px hsl(220, 0%, 0%)',
      hover: {
        backgroundImage: 'none',
        backgroundColor: 'hsl(220, 20%, 25%)',
        boxShadow: 'none',
      },
      active: { backgroundColor: 'hsl(220, 30%, 6%)' },
    },
    dark: {
      // gray 50 base, gray 100 to gray 50 gradient, gray 50 border,
      // the source's literal hsl(220, 30%, 80%) bottom inset.
      color: 'black',
      backgroundColor: 'hsl(220, 35%, 97%)',
      backgroundImage:
        'linear-gradient(to bottom, hsl(220, 30%, 94%), hsl(220, 35%, 97%))',
      border: '1px solid hsl(220, 35%, 97%)',
      boxShadow: 'inset 0 -1px 0 hsl(220, 30%, 80%)',
      hover: {
        backgroundImage: 'none',
        backgroundColor: 'hsl(220, 20%, 80%)',
        boxShadow: 'none',
      },
      active: { backgroundColor: 'hsl(220, 20%, 65%)' },
    },
  };
}
