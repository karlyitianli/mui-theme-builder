import { describe, expect, it } from 'vitest';

import type { ThemeProject } from '../../domain/project';
import { defaultProjectFixture } from '../../fixtures/theme-project.fixtures';
import { projectToThemeOptions } from '../project-to-theme-options';
import { buttonSettingsToMui } from './button-adapter';
import { textFieldSettingsToMui } from './text-field-adapter';

// Task 1.2 (PROJECT_STATUS.md): the button and text-field adapters used
// to emit defaultProps unconditionally. mergeThemeComponents deep-merges
// per key, so an explicit undefined erased the defaultProps that earlier
// blocks in the merge had set (the baseline and foundation MuiButton
// defaults, the external-label MuiTextField defaults). The select
// adapter was fixed first; these tests pin the same omission for the
// other two adapters, at the adapter level and in the merged theme
// options.
describe('buttonSettingsToMui defaultProps omission', () => {
  it('omits the defaultProps key when the settings carry none', () => {
    const components = buttonSettingsToMui({ style: { fontWeight: 600 } });
    expect(components?.MuiButton).toBeDefined();
    expect('defaultProps' in (components?.MuiButton ?? {})).toBe(false);
  });

  it('emits defaultProps when the settings carry them', () => {
    const components = buttonSettingsToMui({
      defaultProps: { size: 'small' },
    });
    expect(components?.MuiButton?.defaultProps).toEqual({ size: 'small' });
  });
});

describe('textFieldSettingsToMui defaultProps omission', () => {
  it('omits the defaultProps key when the settings carry none', () => {
    const components = textFieldSettingsToMui({
      style: { border: { radius: 4 } },
    });
    expect(components?.MuiTextField).toBeDefined();
    expect('defaultProps' in (components?.MuiTextField ?? {})).toBe(false);
  });

  it('emits defaultProps when the settings carry them', () => {
    const components = textFieldSettingsToMui({
      defaultProps: { size: 'medium' },
    });
    expect(components?.MuiTextField?.defaultProps).toEqual({ size: 'medium' });
  });
});

describe('merged theme options keep earlier defaultProps (task 1.2)', () => {
  it('keeps the baseline and foundation MuiButton defaultProps when Button settings carry none', () => {
    const project: ThemeProject = {
      ...defaultProjectFixture,
      components: {
        ...defaultProjectFixture.components,
        button: { style: { fontWeight: 600 } },
      },
    };
    const options = projectToThemeOptions(project);
    const button = options.components?.MuiButton as {
      defaultProps?: {
        disableElevation?: boolean;
        size?: string;
        variant?: string;
      };
      styleOverrides?: { root?: { fontWeight?: number } };
    };
    // size and variant come from the shadcn baseline block;
    // disableElevation is the foundation block's value for the default
    // shadow settings (Button elevation 2, so elevation stays enabled).
    expect(button.defaultProps).toEqual({
      disableElevation: false,
      size: 'medium',
      variant: 'contained',
    });
    expect(button.styleOverrides?.root?.fontWeight).toBe(600);
  });

  it('merges Button settings defaultProps alongside the earlier blocks', () => {
    const project: ThemeProject = {
      ...defaultProjectFixture,
      components: {
        ...defaultProjectFixture.components,
        button: { defaultProps: { size: 'small' } },
      },
    };
    const options = projectToThemeOptions(project);
    const button = options.components?.MuiButton as {
      defaultProps?: {
        disableElevation?: boolean;
        size?: string;
        variant?: string;
      };
    };
    expect(button.defaultProps).toEqual({
      disableElevation: false,
      size: 'small',
      variant: 'contained',
    });
  });

  it('keeps the external-label MuiTextField defaultProps when TextField settings carry none', () => {
    const project: ThemeProject = {
      ...defaultProjectFixture,
      components: {
        ...defaultProjectFixture.components,
        textField: { style: { border: { radius: 4 } } },
      },
    };
    const options = projectToThemeOptions(project);
    const textField = options.components?.MuiTextField as {
      defaultProps?: {
        fullWidth?: boolean;
        size?: string;
        variant?: string;
      };
    };
    expect(textField.defaultProps).toEqual({
      fullWidth: true,
      size: 'small',
      variant: 'outlined',
    });
  });

  it('merges TextField settings defaultProps alongside the external-label block', () => {
    const project: ThemeProject = {
      ...defaultProjectFixture,
      components: {
        ...defaultProjectFixture.components,
        textField: { defaultProps: { size: 'medium' } },
      },
    };
    const options = projectToThemeOptions(project);
    const textField = options.components?.MuiTextField as {
      defaultProps?: {
        fullWidth?: boolean;
        size?: string;
        variant?: string;
      };
    };
    expect(textField.defaultProps).toEqual({
      fullWidth: true,
      size: 'medium',
      variant: 'outlined',
    });
  });
});

// Task 1.6 (PROJECT_STATUS.md): the contained primary recipe opt-in
// becomes a MuiButton theme variant. Since task 1.7 the settings
// carry only the marker and the adapter derives the values from the
// primaries it is handed, so the translation is pinned here with the
// derivation's output for Black's primaries (the derivation itself
// is pinned in button-recipe.test.ts); the options-level pins live
// in theme-presets.test.ts.
describe('buttonSettingsToMui contained primary recipe (tasks 1.6 and 1.7)', () => {
  it('emits the derived recipe as one contained primary variant, dark block under the applyStyles selector key', () => {
    const components = buttonSettingsToMui(
      { containedPrimaryRecipe: true },
      { light: '#171717', dark: '#fafafa' },
    );
    const button = components?.MuiButton as {
      variants?: Array<{ props: unknown; style: Record<string, unknown> }>;
    };
    expect(button.variants).toEqual([
      {
        props: { color: 'primary', variant: 'contained' },
        style: {
          color: 'white',
          backgroundColor: 'hsl(0, 0%, 3%)',
          backgroundImage: 'linear-gradient(to bottom, hsl(0, 0%, 25%), hsl(0, 0%, 6%))',
          boxShadow: 'inset 0 1px 0 hsl(0, 0%, 35%), inset 0 -1px 0 1px hsl(0, 0%, 0%)',
          border: '1px solid hsl(0, 0%, 25%)',
          '&:hover': {
            backgroundColor: 'hsl(0, 0%, 25%)',
            backgroundImage: 'none',
            boxShadow: 'none',
          },
          '&:active': { backgroundColor: 'hsl(0, 0%, 6%)' },
          '*:where([data-dark]) &': {
            color: 'black',
            backgroundColor: 'hsl(0, 0%, 97%)',
            backgroundImage: 'linear-gradient(to bottom, hsl(0, 0%, 94%), hsl(0, 0%, 97%))',
            boxShadow: 'inset 0 -1px 0 hsl(0, 0%, 80%)',
            border: '1px solid hsl(0, 0%, 97%)',
            '&:hover': {
              backgroundColor: 'hsl(0, 0%, 80%)',
              backgroundImage: 'none',
              boxShadow: 'none',
            },
            '&:active': { backgroundColor: 'hsl(0, 0%, 65%)' },
          },
        },
      },
    ]);
  });

  it('derives the variant from the primaries it is handed, so the button follows the primary', () => {
    const components = buttonSettingsToMui(
      { containedPrimaryRecipe: true },
      { light: '#ff0000', dark: '#ff0000' },
    );
    const button = components?.MuiButton as {
      variants?: Array<{ props: unknown; style: Record<string, unknown> }>;
    };
    const style = button.variants?.[0]?.style;
    expect(style?.backgroundColor).toBe('hsl(0, 100%, 44%)');
    expect(style?.['*:where([data-dark]) &']).toMatchObject({
      backgroundColor: 'hsl(0, 100%, 49%)',
    });
  });

  it('omits the variants key when the settings carry no recipe', () => {
    const components = buttonSettingsToMui({ style: { fontWeight: 600 } });
    expect('variants' in (components?.MuiButton ?? {})).toBe(false);
  });
});
