import { useReducer } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { afterEach, describe, expect, it } from 'vitest';

import { findThemePreset, type ThemePresetId, type ThemeProject } from '../../domain/project';
import { EditorDispatchContext, EditorStateContext } from '../../state/editor-context-value';
import { useEditorState } from '../../state/editor-hooks';
import { createInitialEditorState, editorReducer } from '../../state/editor-reducer';
import { createShellTheme } from './shell-theme';
import { TokenPanel } from './TokenPanel';

// Phase 5: the v2 token panels actually edit the project. These tests run
// the panels against the real editor reducer and read the resulting
// project (and active mode) back through a probe, so each assertion is
// about the same state the preview and the exporter consume.
function Probe() {
  const { activeMode, project } = useEditorState();
  return <div data-testid="probe">{JSON.stringify({ activeMode, project })}</div>;
}

function renderPanel(presetId: ThemePresetId = 'black') {
  function Harness() {
    // The startup preset moved to Default (Dec 3, 2026); these panel tests
    // pin the Black project so their stored-value assertions (radius 8,
    // the shadcn baseline look) keep the exact numbers they were written
    // against. Startup behavior itself is covered in top-bar.test.tsx.
    // A test that needs the Default project passes 'mui-default'.
    const [state, dispatch] = useReducer(editorReducer, undefined, () => ({
      ...createInitialEditorState(),
      activePreset: presetId,
      project: findThemePreset(presetId).createProject(),
    }));
    return (
      <EditorStateContext value={state}>
        <EditorDispatchContext value={dispatch}>
          <TokenPanel />
          <Probe />
        </EditorDispatchContext>
      </EditorStateContext>
    );
  }
  return render(<Harness />);
}

function probeProject(): ThemeProject {
  const parsed = JSON.parse(screen.getByTestId('probe').textContent ?? '{}') as {
    project: ThemeProject;
  };
  return parsed.project;
}

function probeMode(): string {
  const parsed = JSON.parse(screen.getByTestId('probe').textContent ?? '{}') as {
    activeMode: string;
  };
  return parsed.activeMode;
}

// The panel steppers are typed numeric fields since Dec 5, 2026 (the
// plus/minus buttons were removed): typing a value and blurring
// commits it through the field's action, and the field then shows the
// stored value in the panel's own formatting.
function editStepper(label: string, nextValue: string) {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value: nextValue } });
  fireEvent.blur(input);
}

function stepperValue(label: string): string {
  return (screen.getByLabelText(label) as HTMLInputElement).value;
}

// Clicking a row's value field opens its color picker; the picker's
// HEX field carries the `${label} hex value` label, and blurring it
// commits. Since task 3.7 the row's field is a real input located by
// its `${label} value` aria-label (its content is the input's value,
// not text), and labels are the tokens' code paths.
function editHex(label: string, nextValue: string) {
  fireEvent.click(screen.getByLabelText(`${label} value`));
  const input = screen.getByLabelText(`${label} hex value`);
  fireEvent.change(input, { target: { value: nextValue } });
  fireEvent.blur(input);
}

describe('TokenPanel wiring (Phase 5)', () => {
  afterEach(() => cleanup());

  it('typing a valid hex in the Color picker updates the project and the row', () => {
    renderPanel();
    editHex('primary', '#123456');
    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBe('#123456');
    expect((screen.getByLabelText('primary value') as HTMLInputElement).value).toBe('#123456');
  });

  it('an invalid hex reverts without touching the project, mirroring the old shell', () => {
    renderPanel();
    editHex('error', '#12');
    expect(probeProject().colorSchemes.light.palette?.error).toBeUndefined();
    expect((screen.getByLabelText('error value') as HTMLInputElement).value).toBe('#dc2626');
    // The picker's field falls back to the row's current color too.
    expect((screen.getByLabelText('error hex value') as HTMLInputElement).value).toBe('#dc2626');
  });

  it('text colors edit through the surface action', () => {
    renderPanel();
    editHex('text.primary', '#111111');
    expect(probeProject().colorSchemes.light.palette?.text?.primary).toBe('#111111');
  });

  it('collapsing a Color section hides its rows and expanding brings them back', () => {
    renderPanel();
    expect(screen.getByText('primary')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Semantic colors'));
    expect(screen.queryByText('primary')).not.toBeInTheDocument();
    expect(screen.queryByText('success')).not.toBeInTheDocument();
    // Other sections are untouched.
    expect(screen.getByText('text.primary')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Semantic colors'));
    expect(screen.getByText('primary')).toBeInTheDocument();
  });

  it('the segmented control switches the scheme the panel shows', () => {
    renderPanel();
    expect(probeMode()).toBe('light');
    fireEvent.click(screen.getByText('Dark'));
    expect(probeMode()).toBe('dark');
    // Dark defaults: primary and text.primary are both #fafafa, and
    // the light primary #171717 is gone. Row values are input values
    // since task 3.7, so they are read as display values, not text.
    expect(screen.getAllByDisplayValue('#fafafa').length).toBeGreaterThan(0);
    expect(screen.queryByDisplayValue('#171717')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Light'));
    expect(probeMode()).toBe('light');
  });

  it('the Color panel main and surface rows show the resolved theme values (task 4.1, finding C1)', () => {
    renderPanel();
    // Light scheme of a fresh project: the baseline's mains and
    // surfaces plus MUI's own warning, info, and success mains, the
    // values the runtime theme resolves and the export carries. The
    // panel reads them from that resolution, not from a hardcoded
    // copy, so these are the theme's numbers, stated independently.
    for (const value of [
      '#171717', // primary
      '#f5f5f5', // secondary
      '#dc2626', // error
      '#ed6c02', // warning (MUI)
      '#0288d1', // info (MUI)
      '#2e7d32', // success (MUI)
      '#0a0a0a', // text primary
      '#737373', // text secondary
      '#a3a3a3', // text disabled
      '#e5e5e5', // divider
    ]) {
      expect(screen.getAllByDisplayValue(value).length).toBeGreaterThan(0);
    }
    fireEvent.click(screen.getByText('Dark'));
    for (const value of ['#ef4444', '#ffa726', '#29b6f6', '#66bb6a', '#262626']) {
      expect(screen.getAllByDisplayValue(value).length).toBeGreaterThan(0);
    }
    // The light-only error main is gone in the dark scheme.
    expect(screen.queryByDisplayValue('#dc2626')).not.toBeInTheDocument();
  });

  it('the panel search filters color rows by token name and by hex value', () => {
    renderPanel();
    const search = screen.getByLabelText('Search');
    fireEvent.change(search, { target: { value: 'error' } });
    expect(screen.getByText('error')).toBeInTheDocument();
    expect(screen.queryByText('primary')).not.toBeInTheDocument();
    expect(screen.queryByText('success')).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: '#2e7d32' } });
    expect(screen.getByText('success')).toBeInTheDocument();
    expect(screen.queryByText('error')).not.toBeInTheDocument();
  });

  it('a Typography base size edit updates the project', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Typography'));
    editStepper('Base font size', '15');
    expect(probeProject().foundations?.typography?.fontSize).toBe(15);
    expect(stepperValue('Base font size')).toBe('15 px');
  });

  it('a Typography variant edit updates the variant in the project', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Typography'));
    fireEvent.click(screen.getByText('Heading 1'));
    expect(screen.getByText('h1 settings')).toBeInTheDocument();
    // The editor edits from the resolved value the theme applies
    // (task 4.1, finding T1): h1 resolves to 96px, so typing 96.5
    // stores the value one old stepper step above it. Before the
    // audit fix the panel stepped from the Figma frame's 32px
    // fallback and stored 32.5.
    editStepper('Font size', '96.5');
    expect(probeProject().foundations?.typography?.variants?.h1?.fontSize).toBe(96.5);
    editStepper('Letter spacing', '0.1');
    expect(probeProject().foundations?.typography?.variants?.h1?.letterSpacing).toBe(0.1);
    fireEvent.mouseDown(screen.getByLabelText('Font weight'));
    fireEvent.click(screen.getByRole('option', { name: '600' }));
    expect(probeProject().foundations?.typography?.variants?.h1?.fontWeight).toBe(600);
  });

  it('the Typography specimens show the values the theme applies (task 4.1, finding T1)', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Typography'));
    // A fresh project's applied scale: MUI's built-in variants with
    // the baseline's body1, body2, and button overrides. These are
    // the meta lines the shared theme mapping produces for the same
    // project the probe reports; the frame's specimen scale (32px,
    // 700, 1.20 for h1) must not appear.
    const expectedMeta = [
      '96px \u00B7 300 \u00B7 1.17',
      '60px \u00B7 300 \u00B7 1.20',
      '48px \u00B7 400 \u00B7 1.17',
      '34px \u00B7 400 \u00B7 1.24',
      '24px \u00B7 400 \u00B7 1.33',
      '20px \u00B7 500 \u00B7 1.60',
      '16px \u00B7 400 \u00B7 1.75',
      '14px \u00B7 500 \u00B7 1.57',
      '14px \u00B7 400 \u00B7 1.50',
      '13px \u00B7 400 \u00B7 1.50',
      '14px \u00B7 500 \u00B7 1.40',
      '12px \u00B7 400 \u00B7 1.66',
      '12px \u00B7 400 \u00B7 2.66',
    ];
    for (const meta of expectedMeta) {
      expect(screen.getByText(meta)).toBeInTheDocument();
    }
    expect(screen.queryByText('32px \u00B7 700 \u00B7 1.20')).not.toBeInTheDocument();
  });

  it('the family dropdown names the unset state and picking a family stores its catalog weights (task 4.1, findings T2 and T3)', { timeout: 20000 }, () => {
    renderPanel();
    fireEvent.click(screen.getByText('Typography'));
    // No font is stored on a fresh project, and the applied stack is
    // the baseline's system stack: the dropdown says so instead of
    // naming a family the theme does not use.
    expect(screen.getByRole('combobox', { name: 'Font family' })).toHaveTextContent(
      'System default',
    );
    fireEvent.mouseDown(screen.getByLabelText('Font family'));
    fireEvent.click(screen.getByRole('option', { name: 'Inter' }));
    // The full catalog weight list is stored, not just 400, so the
    // preview loads and the export requests every weight the theme's
    // variants call for.
    expect(probeProject().foundations?.typography?.font).toEqual({
      family: 'Inter',
      weights: [300, 400, 500, 600, 700],
      fallback: ['Arial', 'sans-serif'],
    });
    // Choosing System default clears the stored font again.
    fireEvent.mouseDown(screen.getByLabelText('Font family'));
    fireEvent.click(screen.getByRole('option', { name: 'System default' }));
    expect(probeProject().foundations?.typography?.font).toBeUndefined();
    expect(screen.getByRole('combobox', { name: 'Font family' })).toHaveTextContent(
      'System default',
    );
  });

  it('a Typography text transform edit sets the field and Auto clears it (task 1.5)', { timeout: 20000 }, () => {
    renderPanel();
    fireEvent.click(screen.getByText('Typography'));
    fireEvent.click(screen.getByText('Button'));
    expect(screen.getByText('button settings')).toBeInTheDocument();
    // Unset reads Auto, the panels' word for a field MUI defaults.
    fireEvent.mouseDown(screen.getByLabelText('Text transform'));
    fireEvent.click(screen.getByRole('option', { name: 'Uppercase' }));
    expect(probeProject().foundations?.typography?.variants?.button?.textTransform).toBe(
      'uppercase',
    );
    fireEvent.mouseDown(screen.getByLabelText('Text transform'));
    fireEvent.click(screen.getByRole('option', { name: 'Auto' }));
    expect(
      probeProject().foundations?.typography?.variants?.button?.textTransform,
    ).toBeUndefined();
  });

  it('a Spacing base edit updates the project and the scale values', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Spacing'));
    // The Black project stores its 8px base (Comfortable), so x12 reads
    // 96 px. (Before Nov 26, 2026 the default project stored no spacing
    // and this showed the 4px fallback.)
    expect(screen.getByText('96 px')).toBeInTheDocument();
    editStepper('Base spacing unit', '9');
    expect(probeProject().foundations?.spacing).toBe(9);
    expect(screen.getByText('108 px')).toBeInTheDocument();
  });

  it('a Spacing density preset applies its base unit', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Spacing'));
    fireEvent.click(screen.getByText('Compact'));
    expect(probeProject().foundations?.spacing).toBe(4);
    expect(screen.getByText('48 px')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Spacious'));
    expect(probeProject().foundations?.spacing).toBe(12);
  });

  it('Radius global and override edits update the project', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Radius'));
    // The Black project stores Rounded's 8px global radius (Karl's
    // Nov 26, 2026 radius decision, task 5.3), so the fields start
    // from 8, not the 6px an unset project used to fall back to.
    editStepper('Global border radius', '9');
    expect(probeProject().foundations?.shape?.borderRadius).toBe(9);
    editStepper('Button', '10');
    expect(probeProject().components?.button?.style?.border?.radius).toBe(10);
    editStepper('Input', '10');
    expect(probeProject().components?.textField?.style?.border?.radius).toBe(10);
  });

  it('Radius presets apply their values, with Rounded the fresh default (task 5.3)', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Radius'));
    // Karl's Nov 26, 2026 decision: Sharp 0, Rounded 8, and Spacious
    // renamed Full at 99. The fresh project stores Rounded's 8, so
    // Rounded carries the active pill styling (its background differs
    // from an inactive pill's) before anything is clicked.
    expect(screen.getByText('Sharp')).toBeInTheDocument();
    expect(screen.getByText('Full')).toBeInTheDocument();
    expect(screen.queryByText('Spacious')).not.toBeInTheDocument();
    const roundedBg = window.getComputedStyle(screen.getByText('Rounded')).backgroundColor;
    const sharpBg = window.getComputedStyle(screen.getByText('Sharp')).backgroundColor;
    expect(roundedBg).not.toBe(sharpBg);
    expect(probeProject().foundations?.shape?.borderRadius).toBe(8);
    fireEvent.click(screen.getByText('Full'));
    expect(probeProject().foundations?.shape?.borderRadius).toBe(99);
    expect(screen.getAllByDisplayValue('99px').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText('Sharp'));
    expect(probeProject().foundations?.shape?.borderRadius).toBe(0);
    fireEvent.click(screen.getByText('Rounded'));
    expect(probeProject().foundations?.shape?.borderRadius).toBe(8);
  });

  it('Slight sits between Sharp and Rounded at 4px (Dec 6, 2026)', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Radius'));
    // Karl's Dec 6, 2026 decision: Slight names stock MUI's 4px
    // radius. The pills read Sharp, Slight, Rounded, Full in that
    // order, and picking Slight sets the global radius to 4.
    const pills = screen.getAllByRole('button', { name: /^(Sharp|Slight|Rounded|Full)$/ });
    expect(pills.map((pill) => pill.textContent)).toEqual([
      'Sharp',
      'Slight',
      'Rounded',
      'Full',
    ]);
    fireEvent.click(screen.getByText('Slight'));
    expect(probeProject().foundations?.shape?.borderRadius).toBe(4);
    expect(screen.getAllByDisplayValue('4px').length).toBeGreaterThan(0);
  });

  it('Slight is the active radius preset under the Default theme (Dec 6, 2026)', () => {
    renderPanel('mui-default');
    fireEvent.click(screen.getByText('Radius'));
    // The Default preset stores stock MUI's 4px global radius, so
    // Slight carries the active pill styling (its background differs
    // from an inactive pill's) before anything is clicked.
    const slightBg = window.getComputedStyle(screen.getByText('Slight')).backgroundColor;
    const sharpBg = window.getComputedStyle(screen.getByText('Sharp')).backgroundColor;
    expect(slightBg).not.toBe(sharpBg);
    expect(probeProject().foundations?.shape?.borderRadius).toBe(4);
    // Global, Button, Card, and Input all read 4px: the overrides
    // fall back to the global value, and Card stores 4 explicitly.
    expect(screen.getAllByDisplayValue('4px').length).toBe(4);
    expect(probeProject().components?.button).toBeUndefined();
    expect(probeProject().components?.textField).toBeUndefined();
    expect(probeProject().foundations?.shape?.cardBorderRadius).toBe(4);
  });

  it('None is the active shadow preset under the Default theme (Dec 7, 2026)', () => {
    renderPanel('mui-default');
    fireEvent.click(screen.getByText('Shadows'));
    // Karl's Dec 7, 2026 decision: MUI defines no global elevation
    // and no preset, so the Default theme stores the None set and the
    // None pill carries the active styling (its background differs
    // from an inactive pill's) before anything is clicked.
    const noneBg = window.getComputedStyle(screen.getByText('None')).backgroundColor;
    const subtleBg = window.getComputedStyle(screen.getByText('Subtle')).backgroundColor;
    expect(noneBg).not.toBe(subtleBg);
    expect(probeProject().foundations?.shadows).toEqual({
      global: 0,
      button: 2,
      card: 1,
      input: 0,
      menu: 8,
    });
  });

  it('a Card radius edit updates the project shape', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Radius'));
    editStepper('Card', '13');
    expect(probeProject().foundations?.shape?.cardBorderRadius).toBe(13);
    expect(screen.getByDisplayValue('13px')).toBeInTheDocument();
  });

  it('a Shadows preset applies its elevations in one edit', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Shadows'));
    fireEvent.click(screen.getByText('Strong'));
    expect(probeProject().foundations?.shadows).toEqual({
      global: 4,
      button: 4,
      card: 3,
      input: 2,
      menu: 12,
    });
    editStepper('Global elevation', '5');
    expect(probeProject().foundations?.shadows?.global).toBe(5);
  });

  it('numeric fields clamp typed entries to the field range', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Radius'));
    editStepper('Global border radius', '150');
    expect(probeProject().foundations?.shape?.borderRadius).toBe(99);
    expect(stepperValue('Global border radius')).toBe('99px');
    cleanup();
    renderPanel();
    fireEvent.click(screen.getByText('Shadows'));
    editStepper('Global elevation', '30');
    expect(probeProject().foundations?.shadows?.global).toBe(24);
  });

  it('a non-numeric numeric-field entry reverts without touching the project', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Radius'));
    editStepper('Global border radius', 'abc');
    expect(probeProject().foundations?.shape?.borderRadius).toBe(8);
    expect(stepperValue('Global border radius')).toBe('8px');
  });

  it('Typography decimal fields take decimals and negative entries', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Typography'));
    fireEvent.click(screen.getByText('Heading 1'));
    editStepper('Line height', '1.25');
    expect(probeProject().foundations?.typography?.variants?.h1?.lineHeight).toBe(1.25);
    editStepper('Letter spacing', '-0.5');
    expect(probeProject().foundations?.typography?.variants?.h1?.letterSpacing).toBe(-0.5);
  });
});

// Semantic tokens expose Main, Light, and Dark rows. An unpinned Light
// or Dark row shows the value MUI derives from main (the same runtime
// theme the preview renders with) with an Auto marker; editing it pins
// the value, and the pinned row's reset control unpins it again.
describe('TokenPanel semantic color variants', () => {
  afterEach(() => cleanup());

  // The row root is the nearest ancestor of the label that also
  // holds the row's value input: at the panel's wider widths that is
  // the label's own parent (one line); at the default 320px the rows
  // stack (Dec 4, 2026), so it is the two-line stack above the
  // label's line.
  function rowElement(label: string): HTMLElement {
    const input = screen.getByLabelText(`${label} value`);
    let el: HTMLElement | null = screen.getByText(label);
    while (el && !el.contains(input)) el = el.parentElement;
    if (!el) throw new Error(`row for ${label} not found`);
    return el;
  }

  // Like editHex: the row's field is located by its aria-label, which
  // is unique per row even when several rows share a value.
  function editRowHex(label: string, nextValue: string) {
    fireEvent.click(screen.getByLabelText(`${label} value`));
    const input = screen.getByLabelText(`${label} hex value`);
    fireEvent.change(input, { target: { value: nextValue } });
    fireEvent.blur(input);
  }

  it('shows Main, Light, and Dark rows per token, with derived values marked Auto', () => {
    renderPanel();
    expect(screen.getByText('primary.light')).toBeInTheDocument();
    expect(screen.getByText('primary.dark')).toBeInTheDocument();
    // MUI's derivation from the default primary main #171717.
    expect(within(rowElement('primary.light')).getByDisplayValue('#454545')).toBeInTheDocument();
    expect(within(rowElement('primary.dark')).getByDisplayValue('#101010')).toBeInTheDocument();
    // Six tokens times two variants, all unpinned on a fresh project.
    expect(screen.getAllByText('Auto')).toHaveLength(12);
    expect(screen.queryByLabelText('Reset primary.light to auto')).not.toBeInTheDocument();
  });

  it('editing a Light row pins the value and swaps the Auto marker for a reset control', () => {
    renderPanel();
    editRowHex('primary.light', '#123456');
    expect(probeProject().colorSchemes.light.palette?.primary).toEqual({
      main: '#171717',
      light: '#123456',
    });
    expect(within(rowElement('primary.light')).getByDisplayValue('#123456')).toBeInTheDocument();
    expect(screen.getByLabelText('Reset primary.light to auto')).toBeInTheDocument();
    expect(screen.getAllByText('Auto')).toHaveLength(11);
  });

  it('resetting a pinned variant restores the derived value and the Auto marker', () => {
    renderPanel();
    editRowHex('primary.light', '#123456');
    fireEvent.click(screen.getByLabelText('Reset primary.light to auto'));
    const primary = probeProject().colorSchemes.light.palette?.primary;
    expect(primary?.light).toBeUndefined();
    expect(primary?.main).toBe('#171717');
    expect(within(rowElement('primary.light')).getByDisplayValue('#454545')).toBeInTheDocument();
    expect(screen.getAllByText('Auto')).toHaveLength(12);
    expect(screen.queryByLabelText('Reset primary.light to auto')).not.toBeInTheDocument();
  });

  it('editing Main re-derives the unpinned Light and Dark rows', () => {
    renderPanel();
    editHex('primary', '#6750a4');
    expect(probeProject().colorSchemes.light.palette?.primary).toEqual({ main: '#6750a4' });
    expect(within(rowElement('primary.light')).getByDisplayValue('#8573b6')).toBeInTheDocument();
    expect(within(rowElement('primary.dark')).getByDisplayValue('#483872')).toBeInTheDocument();
    expect(screen.getAllByText('Auto')).toHaveLength(12);
  });

  it('the Dark scheme shows its own derived rows', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Dark'));
    expect(screen.getAllByText('Auto')).toHaveLength(12);
    // The light scheme's derived primary light is gone with the scheme.
    expect(
      within(rowElement('primary.light')).queryByDisplayValue('#454545'),
    ).not.toBeInTheDocument();
  });
});

// Task 3.6: the Color panel gains a Grey section (the MUI ramp, edited
// through the shared color picker like every other color row) and an
// Action section (color strings in text fields, because MUI's action
// defaults are alpha-bearing rgba the hex-only picker cannot
// represent, plus opacity numbers that clamp to 0 to 1 and revert on
// invalid entries, the Other tab's numeric pattern).
describe('TokenPanel Grey and Action sections (task 3.6)', () => {
  afterEach(() => cleanup());

  // The row root is the nearest ancestor of the label that also
  // holds the row's value input: at the panel's wider widths that is
  // the label's own parent (one line); at the default 320px the rows
  // stack (Dec 4, 2026), so it is the two-line stack above the
  // label's line.
  function rowElement(label: string): HTMLElement {
    const input = screen.getByLabelText(`${label} value`);
    let el: HTMLElement | null = screen.getByText(label);
    while (el && !el.contains(input)) el = el.parentElement;
    if (!el) throw new Error(`row for ${label} not found`);
    return el;
  }

  function editRowHex(label: string, nextValue: string) {
    fireEvent.click(screen.getByLabelText(`${label} value`));
    const input = screen.getByLabelText(`${label} hex value`);
    fireEvent.change(input, { target: { value: nextValue } });
    fireEvent.blur(input);
  }

  it('shows the Grey ramp at MUI defaults and the Action rows for the scheme', () => {
    renderPanel();
    expect(screen.getByText('Grey')).toBeInTheDocument();
    expect(within(rowElement('grey.500')).getByDisplayValue('#9e9e9e')).toBeInTheDocument();
    expect(within(rowElement('grey.900')).getByDisplayValue('#212121')).toBeInTheDocument();
    expect(screen.getByText('Action')).toBeInTheDocument();
    expect((screen.getByLabelText('action.hover value') as HTMLInputElement).value).toBe(
      'rgba(0, 0, 0, 0.04)',
    );
    expect((screen.getByLabelText('action.hoverOpacity value') as HTMLInputElement).value).toBe(
      '0.04',
    );
    expect((screen.getByLabelText('action.activatedOpacity value') as HTMLInputElement).value).toBe(
      '0.12',
    );
  });

  it('editing a Grey row through the picker stores the shade for the scheme', () => {
    renderPanel();
    editRowHex('grey.500', '#123456');
    expect(probeProject().colorSchemes.light.palette?.grey?.[500]).toBe('#123456');
    expect(within(rowElement('grey.500')).getByDisplayValue('#123456')).toBeInTheDocument();
    // The rest of the ramp stays at the stored defaults.
    expect(probeProject().colorSchemes.light.palette?.grey?.[900]).toBe('#212121');
  });

  it('editing an Action color field stores the string, and an empty entry reverts', () => {
    renderPanel();
    const hover = screen.getByLabelText('action.hover value');
    fireEvent.change(hover, { target: { value: 'rgba(0, 0, 0, 0.10)' } });
    fireEvent.blur(hover);
    expect(probeProject().colorSchemes.light.palette?.action?.hover).toBe('rgba(0, 0, 0, 0.10)');

    const active = screen.getByLabelText('action.active value');
    fireEvent.change(active, { target: { value: '' } });
    fireEvent.blur(active);
    expect(probeProject().colorSchemes.light.palette?.action?.active).toBe('rgba(0, 0, 0, 0.54)');
    expect((screen.getByLabelText('action.active value') as HTMLInputElement).value).toBe(
      'rgba(0, 0, 0, 0.54)',
    );
  });

  it('opacity fields commit decimals, clamp to 0 to 1, and revert invalid entries', () => {
    renderPanel();
    const hoverOpacity = screen.getByLabelText('action.hoverOpacity value');
    fireEvent.change(hoverOpacity, { target: { value: '0.5' } });
    fireEvent.blur(hoverOpacity);
    expect(probeProject().colorSchemes.light.palette?.action?.hoverOpacity).toBe(0.5);

    const selectedOpacity = screen.getByLabelText('action.selectedOpacity value');
    fireEvent.change(selectedOpacity, { target: { value: '2' } });
    fireEvent.blur(selectedOpacity);
    expect(probeProject().colorSchemes.light.palette?.action?.selectedOpacity).toBe(1);

    const focusOpacity = screen.getByLabelText('action.focusOpacity value');
    fireEvent.change(focusOpacity, { target: { value: 'abc' } });
    fireEvent.blur(focusOpacity);
    expect(probeProject().colorSchemes.light.palette?.action?.focusOpacity).toBe(0.12);
    expect((screen.getByLabelText('action.focusOpacity value') as HTMLInputElement).value).toBe('0.12');
  });

  it('the Dark scheme shows its own action values while the grey ramp is unchanged', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Dark'));
    expect((screen.getByLabelText('action.active value') as HTMLInputElement).value).toBe('#fff');
    expect((screen.getByLabelText('action.hoverOpacity value') as HTMLInputElement).value).toBe('0.08');
    expect(within(rowElement('grey.500')).getByDisplayValue('#9e9e9e')).toBeInTheDocument();
  });
});

// Task 3.7 (Batch C of the Dec 4, 2026 video tasks): every Color panel
// label is the token's code path in the exported theme, and the color
// value fields are real text inputs: nominally 228px wide (3x the old
// display box), flexing with the row, with the shell palette's hover
// gray. Typing a valid hex commits on Enter or blur as one undo step
// and invalid text reverts; the probe reads the undo stack length
// back, so "one commit, one step" is asserted, not assumed.
describe('TokenPanel color labels and value inputs (task 3.7)', () => {
  afterEach(() => cleanup());

  function Probe() {
    const state = useEditorState();
    return (
      <div data-testid="probe-3-7">
        {JSON.stringify({ past: state.past.length, project: state.project })}
      </div>
    );
  }

  function renderPanel37(width?: number) {
    function Harness() {
      const [state, dispatch] = useReducer(editorReducer, undefined, () => ({
        ...createInitialEditorState(),
        activePreset: 'black' as const,
        project: findThemePreset('black').createProject(),
      }));
      return (
        <EditorStateContext value={state}>
          <EditorDispatchContext value={dispatch}>
            <TokenPanel width={width} />
            <Probe />
          </EditorDispatchContext>
        </EditorStateContext>
      );
    }
    return render(<Harness />);
  }

  function probePast37(): number {
    const parsed = JSON.parse(screen.getByTestId('probe-3-7').textContent ?? '{}') as {
      past: number;
    };
    return parsed.past;
  }

  function probeProject37(): ThemeProject {
    const parsed = JSON.parse(screen.getByTestId('probe-3-7').textContent ?? '{}') as {
      project: ThemeProject;
    };
    return parsed.project;
  }

  function fieldInput(label: string): HTMLInputElement {
    return screen.getByLabelText(`${label} value`) as HTMLInputElement;
  }

  // The bordered box around a row's input: input -> InputBase root ->
  // field box.
  function fieldBox(label: string): HTMLElement {
    const box = fieldInput(label).parentElement?.parentElement;
    if (!box) throw new Error(`field box for ${label} not found`);
    return box;
  }

  // The generated CSS rules that style an element, gathered from the
  // document's style tags (the shell-theme.test.tsx pattern): jsdom
  // has no layout, so the field's width, flex, and hover behaviour
  // are pinned at the rule level rather than by measuring boxes.
  function rulesFor(el: HTMLElement): string {
    const css = Array.from(document.querySelectorAll('style'))
      .map((tag) => tag.textContent ?? '')
      .join('\n');
    const classes = Array.from(el.classList);
    return css
      .split('}')
      .filter((chunk) => classes.some((cls) => chunk.includes(`.${cls}`)))
      .join('}');
  }

  it('labels every color token by its theme code path', () => {
    renderPanel37();
    for (const label of [
      'text.primary',
      'text.secondary',
      'text.disabled',
      'primary',
      'primary.light',
      'primary.dark',
      'secondary',
      'secondary.light',
      'secondary.dark',
      'error',
      'error.light',
      'error.dark',
      'warning',
      'warning.light',
      'warning.dark',
      'info',
      'info.light',
      'info.dark',
      'success',
      'success.light',
      'success.dark',
      'background.default',
      'background.paper',
      'divider',
      'grey.50',
      'grey.500',
      'grey.900',
      'action.active',
      'action.hover',
      'action.selected',
      'action.disabled',
      'action.disabledBackground',
      'action.focus',
      'action.hoverOpacity',
      'action.selectedOpacity',
      'action.disabledOpacity',
      'action.focusOpacity',
      'action.activatedOpacity',
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    // The pre-3.7 display names are gone; the section headers keep
    // theirs ('Semantic colors', 'Surfaces', 'Grey', 'Action').
    for (const old of [
      'Primary text',
      'Secondary text',
      'Disabled text',
      'Primary light',
      'Page background',
      'Surface',
      'Divider',
      'Grey 500',
      'Disabled background',
      'Hover opacity',
    ]) {
      expect(screen.queryByText(old)).not.toBeInTheDocument();
    }
    expect(screen.getByText('Semantic colors')).toBeInTheDocument();
    expect(screen.getByText('Surfaces')).toBeInTheDocument();
  });

  it('typing a valid hex in a row field commits on blur as one undo step', () => {
    renderPanel37();
    const input = fieldInput('primary');
    fireEvent.change(input, { target: { value: '#123456' } });
    // Typing alone edits nothing, and no picker opens for it.
    expect(probePast37()).toBe(0);
    expect(screen.queryByTestId('color-picker-square')).not.toBeInTheDocument();
    fireEvent.blur(input);
    expect(probeProject37().colorSchemes.light.palette?.primary?.main).toBe('#123456');
    expect(probePast37()).toBe(1);
    expect(fieldInput('primary').value).toBe('#123456');
  });

  it('typing a valid hex and pressing Enter commits as one undo step', () => {
    renderPanel37();
    const input = fieldInput('text.primary');
    fireEvent.change(input, { target: { value: '#111111' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(probeProject37().colorSchemes.light.palette?.text?.primary).toBe('#111111');
    expect(probePast37()).toBe(1);
    expect(fieldInput('text.primary').value).toBe('#111111');
  });

  it('a typed hex is stored lowercased, like the picker commits', () => {
    renderPanel37();
    const input = fieldInput('primary');
    fireEvent.change(input, { target: { value: '#ABCDEF' } });
    fireEvent.blur(input);
    expect(probeProject37().colorSchemes.light.palette?.primary?.main).toBe('#abcdef');
    expect(probePast37()).toBe(1);
  });

  it('an invalid entry reverts on blur without dispatching', () => {
    renderPanel37();
    const input = fieldInput('primary');
    fireEvent.change(input, { target: { value: '#12' } });
    fireEvent.blur(input);
    expect(probeProject37().colorSchemes.light.palette?.primary?.main).toBeUndefined();
    expect(probePast37()).toBe(0);
    expect(input.value).toBe('#171717');
  });

  it('the value field carries the 228px nominal width and flexes with the row', () => {
    // The 228px nominal width is the inline layout's, so the panel
    // renders above the stacked breakpoint (Dec 4, 2026); below it
    // the field spans the full row width instead (see the responsive
    // rows describe below).
    renderPanel37(500);
    const rules = rulesFor(fieldBox('primary'));
    expect(rules).toContain('width:228px');
    expect(rules).toContain('max-width:228px');
    expect(rules).toContain('flex:1 1 auto');
    expect(rules).toContain('min-width:0;');
  });

  it('the field hover gray comes from the shell palette', () => {
    function Harness() {
      const [state, dispatch] = useReducer(editorReducer, undefined, () => ({
        ...createInitialEditorState(),
        activePreset: 'black' as const,
        project: findThemePreset('black').createProject(),
      }));
      return (
        <ThemeProvider theme={createShellTheme('light')}>
          <EditorStateContext value={state}>
            <EditorDispatchContext value={dispatch}>
              <TokenPanel />
            </EditorDispatchContext>
          </EditorStateContext>
        </ThemeProvider>
      );
    }
    render(<Harness />);
    const rules = rulesFor(fieldBox('primary'));
    // The field's own :hover rule paints it with the shell theme's
    // action.hover variable, never a project-theme color.
    expect(rules).toContain(':hover');
    expect(rules).toContain('background-color:var(--shell-palette-action-hover)');
  });

  it('the color value inputs are not center-aligned', () => {
    renderPanel37();
    // The picker-backed rows and the Action color rows alike: Karl
    // had the values read centered (Dec 4, 2026) and asked for the
    // centering removed, so no text-align:center rule may style
    // either input. (The Action opacity fields had their own
    // centering until Dec 6, 2026, when Karl asked for them
    // left-aligned too; their pin lives with the opacity rows.)
    for (const label of ['primary', 'action.active']) {
      const root = fieldInput(label).parentElement;
      if (!root) throw new Error(`input root for ${label} not found`);
      expect(rulesFor(root)).not.toContain('text-align:center');
    }
  });
});

// Responsive color rows and the Action opacity split (Karl, Dec 4,
// 2026): every color row has two layouts switched by the panel's
// width. At 440px and above the row is inline (swatch, label, field,
// and palette button on one line); below it the row stacks, the
// Action color rows' two-line shape, so the default 320px panel
// renders stacked. jsdom has no layout, so the layouts are pinned
// structurally (which line holds the field) and at the generated-CSS
// level (the field's sizing rules), the panel suites' pattern. The
// opacity rows, meanwhile, leave the Action section for their own
// "Action opacity" section right after it.
describe('TokenPanel responsive color rows (Dec 4, 2026)', () => {
  afterEach(() => cleanup());

  function Probe() {
    const state = useEditorState();
    return <div data-testid="probe-responsive">{JSON.stringify({ project: state.project })}</div>;
  }

  function renderPanelAt(width?: number) {
    function Harness() {
      const [state, dispatch] = useReducer(editorReducer, undefined, () => ({
        ...createInitialEditorState(),
        activePreset: 'black' as const,
        project: findThemePreset('black').createProject(),
      }));
      return (
        <EditorStateContext value={state}>
          <EditorDispatchContext value={dispatch}>
            <TokenPanel width={width} />
            <Probe />
          </EditorDispatchContext>
        </EditorStateContext>
      );
    }
    return render(<Harness />);
  }

  function probeProjectResponsive(): ThemeProject {
    const parsed = JSON.parse(screen.getByTestId('probe-responsive').textContent ?? '{}') as {
      project: ThemeProject;
    };
    return parsed.project;
  }

  // The line a row's label sits on: its parent element. Inline, that
  // line also holds the field; stacked, the field is on the next line
  // (the stack root one level up holds both).
  function labelLine(label: string): HTMLElement {
    const line = screen.getByText(label).parentElement;
    if (!line) throw new Error(`label line for ${label} not found`);
    return line;
  }

  function fieldBox(label: string): HTMLElement {
    const input = screen.getByLabelText(`${label} value`);
    const box = input.parentElement?.parentElement;
    if (!box) throw new Error(`field box for ${label} not found`);
    return box;
  }

  function rulesFor(el: HTMLElement): string {
    const css = Array.from(document.querySelectorAll('style'))
      .map((tag) => tag.textContent ?? '')
      .join('\n');
    const classes = Array.from(el.classList);
    return css
      .split('}')
      .filter((chunk) => classes.some((cls) => chunk.includes(`.${cls}`)))
      .join('}');
  }

  it('at 440px the rows are inline: label and field share one line', () => {
    renderPanelAt(440);
    for (const label of ['primary', 'text.primary', 'grey.500', 'action.active']) {
      expect(labelLine(label).contains(screen.getByLabelText(`${label} value`))).toBe(true);
    }
  });

  it('at 439px the rows are stacked: the field sits on its own line under the label', () => {
    renderPanelAt(439);
    for (const label of ['primary', 'text.primary', 'grey.500', 'action.active']) {
      const line = labelLine(label);
      const input = screen.getByLabelText(`${label} value`);
      expect(line.contains(input)).toBe(false);
      // The stack root above the label's line holds the field's line.
      expect(line.parentElement?.contains(input)).toBe(true);
    }
  });

  it('the default panel width renders stacked', () => {
    renderPanelAt();
    const input = screen.getByLabelText('primary value');
    expect(labelLine('primary').contains(input)).toBe(false);
  });

  it('below the breakpoint the field spans the row instead of capping at 228px', () => {
    renderPanelAt(439);
    const rules = rulesFor(fieldBox('primary'));
    expect(rules).not.toContain('max-width:228px');
    expect(rules).toContain('flex:1');
  });

  it('stacked rows group by proximity: 4px within a set, 12px between sets', () => {
    renderPanelAt(320);
    // Stack spacing lands as a margin-top on every child but the
    // first, so the generated rule on the stack root is the gap.
    // Karl, Dec 5, 2026: within a set (label line to input line)
    // 4px, between sets the sections' 12px, so each set reads as
    // one unit. The Action rows share the arrangement and the gaps.
    for (const label of ['primary', 'action.active']) {
      const stackRoot = labelLine(label).parentElement;
      if (!stackRoot) throw new Error(`stack root for ${label} not found`);
      expect(rulesFor(stackRoot)).toContain('margin-top:4px');
      const sectionStack = stackRoot.parentElement;
      if (!sectionStack) throw new Error(`section stack for ${label} not found`);
      expect(rulesFor(sectionStack)).toContain('margin-top:12px');
    }
    // The opacity rows stack like the color rows (Dec 5, 2026), so
    // their row stack carries the same 4px within-set gap, and the
    // section stack above it the same 12px between sets. (This pin
    // moved one level up with that change: the label's parent is
    // now the row's label line, not the row itself.)
    const opacityLine = screen.getByText('action.hoverOpacity').parentElement;
    if (!opacityLine) throw new Error('opacity row not found');
    const opacityRowStack = opacityLine.parentElement;
    if (!opacityRowStack) throw new Error('opacity row stack not found');
    expect(rulesFor(opacityRowStack)).toContain('margin-top:4px');
    const opacityStack = opacityRowStack.parentElement;
    if (!opacityStack) throw new Error('opacity section stack not found');
    expect(rulesFor(opacityStack)).toContain('margin-top:12px');
  });

  it('the inline layout carries no stacked gap rule', () => {
    renderPanelAt(440);
    // At 440 the row is one flex line; the 4px stack margin belongs
    // to the stacked arrangement only and must not leak into it.
    expect(rulesFor(labelLine('primary'))).not.toContain('margin-top:4px');
  });

  it('the wide Action row keeps the verbatim-string contract and gains no picker', () => {
    renderPanelAt(500);
    const hover = screen.getByLabelText('action.hover value');
    fireEvent.click(hover);
    expect(screen.queryByTestId('color-picker-square')).not.toBeInTheDocument();
    fireEvent.change(hover, { target: { value: 'rgba(0, 0, 0, 0.10)' } });
    fireEvent.blur(hover);
    // The exact string, trailing zero and all, is what lands.
    expect(probeProjectResponsive().colorSchemes.light.palette?.action?.hover).toBe(
      'rgba(0, 0, 0, 0.10)',
    );
  });

  it('the Auto marker and the reset-to-auto control work in the stacked layout', () => {
    renderPanelAt(320);
    expect(screen.getAllByText('Auto')).toHaveLength(12);
    fireEvent.click(screen.getByLabelText('Browse MUI palette for primary.light'));
    fireEvent.click(screen.getByRole('button', { name: 'red 500 #f44336' }));
    expect(screen.getByLabelText('Reset primary.light to auto')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Reset primary.light to auto'));
    expect(screen.queryByLabelText('Reset primary.light to auto')).not.toBeInTheDocument();
    expect(screen.getAllByText('Auto')).toHaveLength(12);
  });

  it('the opacity rows form their own section, directly after Action', () => {
    renderPanelAt();
    const action = screen.getByText('Action');
    const actionOpacity = screen.getByText('Action opacity');
    expect(
      action.compareDocumentPosition(actionOpacity) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByLabelText('action.hoverOpacity value')).toBeInTheDocument();
    expect(screen.getByLabelText('action.active value')).toBeInTheDocument();
  });

  it('the Action and Action opacity sections collapse independently', () => {
    renderPanelAt();
    fireEvent.click(screen.getByText('Action'));
    expect(screen.queryByLabelText('action.active value')).not.toBeInTheDocument();
    expect(screen.getByLabelText('action.hoverOpacity value')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Action opacity'));
    expect(screen.queryByLabelText('action.hoverOpacity value')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Action'));
    expect(screen.getByLabelText('action.active value')).toBeInTheDocument();
    expect(screen.queryByLabelText('action.hoverOpacity value')).not.toBeInTheDocument();
  });

  it('an opacity edit in the split section still writes the action key', () => {
    renderPanelAt();
    const hoverOpacity = screen.getByLabelText('action.hoverOpacity value');
    fireEvent.change(hoverOpacity, { target: { value: '0.5' } });
    fireEvent.blur(hoverOpacity);
    expect(probeProjectResponsive().colorSchemes.light.palette?.action?.hoverOpacity).toBe(0.5);
  });

  it('the opacity rows stack below the breakpoint and sit inline at it (Dec 5, 2026)', () => {
    renderPanelAt(439);
    const stackedInput = screen.getByLabelText('action.hoverOpacity value');
    const stackedLine = labelLine('action.hoverOpacity');
    expect(stackedLine.contains(stackedInput)).toBe(false);
    // The stack root above the label's line holds the field's line.
    expect(stackedLine.parentElement?.contains(stackedInput)).toBe(true);
    cleanup();

    renderPanelAt(440);
    const inlineInput = screen.getByLabelText('action.hoverOpacity value');
    expect(labelLine('action.hoverOpacity').contains(inlineInput)).toBe(true);
  });

  it('the wide opacity field starts at a 264px maximum, right-aligned like the color rows input span', () => {
    renderPanelAt(500);
    const rules = rulesFor(fieldBox('action.hoverOpacity'));
    expect(rules).toContain('width:264px');
    expect(rules).toContain('max-width:264px');
    expect(rules).toContain('flex:1 1 auto');
    expect(rules).toContain('margin-left:auto');
    expect(rules).not.toContain('min-width:264px');
    expect(rules).not.toContain('width:78px');
    cleanup();

    // Stacked, the field spans the row instead: no 264px maximum.
    renderPanelAt(320);
    const stackedRules = rulesFor(fieldBox('action.hoverOpacity'));
    expect(stackedRules).not.toContain('width:264px');
    expect(stackedRules).not.toContain('max-width:264px');
    expect(stackedRules).toContain('flex:1');
  });

  it('the wide opacity fields left edges align with the color rows inputs (Karl, Dec 6, 2026)', () => {
    renderPanelAt(500);
    // Both spans are 264px, right-aligned by an auto margin: the
    // opacity field starts at a 264px maximum, and the color field
    // is its 228px cap plus the 32px palette button and the
    // button's 4px margin, so the two left edges sit at the same x.
    const opacityRules = rulesFor(fieldBox('action.hoverOpacity'));
    expect(opacityRules).toContain('width:264px');
    expect(opacityRules).toContain('max-width:264px');
    expect(opacityRules).toContain('margin-left:auto');
    const colorRules = rulesFor(fieldBox('action.active'));
    expect(colorRules).toContain('width:228px');
    expect(colorRules).toContain('max-width:228px');
    const buttonRules = rulesFor(screen.getByLabelText('Browse MUI palette for action.active'));
    expect(buttonRules).toContain('margin-left:4px');
  });

  it('the opacity values are left-aligned like the color inputs (Karl, Dec 6, 2026)', () => {
    renderPanelAt(500);
    // Karl had the values read centered and asked for left
    // alignment: no text-align:center rule may style the input,
    // the input spans the box, and the box carries the color
    // fields' 8px inset. Both layouts share the one field element,
    // so the wide render pins it for both.
    const input = screen.getByLabelText('action.hoverOpacity value');
    const root = input.parentElement;
    if (!root) throw new Error('opacity input root not found');
    expect(rulesFor(root)).not.toContain('text-align:center');
    expect(rulesFor(root)).toContain('width:100%');
    const boxRules = rulesFor(fieldBox('action.hoverOpacity'));
    expect(boxRules).toContain('padding-left:8px');
    expect(boxRules).toContain('padding-right:8px');
  });

  it('the inline opacity field keeps clear of its label (Karl, Dec 6, 2026)', () => {
    renderPanelAt(500);
    // Item 42 fixed this with a fixed 8px left margin; the fixed
    // 264px width replaces it with the color rows' own treatment,
    // an auto margin, because a fixed margin and a right-aligned
    // left edge cannot both hold under variable-length labels.
    // The gap is now the same leftover-space gap the color rows
    // have, and the label truncates before it can run into the
    // field; the stacked layout has no adjacent label and field,
    // so it carries no such margin.
    const rules = rulesFor(fieldBox('action.hoverOpacity'));
    expect(rules).toContain('margin-left:auto');
    expect(rules).not.toContain('margin-left:8px');
    cleanup();

    renderPanelAt(320);
    const stackedRules = rulesFor(fieldBox('action.hoverOpacity'));
    expect(stackedRules).not.toContain('margin-left:auto');
  });

  it('the Action labels truncate like the standard rows labels (Dec 5, 2026)', () => {
    renderPanelAt(500);
    const label = screen.getByText('action.disabledBackground');
    const rules = rulesFor(label);
    expect(rules).toContain('text-overflow:ellipsis');
    expect(rules).toContain('overflow:hidden');
    expect(rules).toContain('white-space:nowrap');
    expect(rules).toContain('min-width:0');
    expect(label).toHaveAttribute('title', 'action.disabledBackground');
  });

  it('the other tabs stepper fields start at a 264px maximum when the panel is wide', () => {
    renderPanelAt(500);
    fireEvent.click(screen.getByText('Radius'));
    const input = screen.getByLabelText('Global border radius');
    const box = input.parentElement?.parentElement;
    if (!box) throw new Error('stepper box not found');
    const rules = rulesFor(box);
    expect(rules).toContain('width:100%');
    expect(rules).not.toContain('width:264px');
    expect(rules).not.toContain('min-width:264px');
    expect(rules).not.toContain('width:98px');
    // The row's wrapper carries the flex and the 264px maximum,
    // so the stepper's left edge sits on the color rows' input
    // left edge; the box fills the wrapper.
    const wrapper = box.parentElement;
    if (!wrapper) throw new Error('stepper wrapper not found');
    const wrapperRules = rulesFor(wrapper);
    expect(wrapperRules).toContain('max-width:264px');
    expect(wrapperRules).toContain('flex:1 1 auto');
    expect(wrapperRules).toContain('margin-left:auto');
  });

  it('the other tabs stepper fields keep their 98px box below the breakpoint', () => {
    renderPanelAt(320);
    fireEvent.click(screen.getByText('Radius'));
    const input = screen.getByLabelText('Global border radius');
    const box = input.parentElement?.parentElement;
    if (!box) throw new Error('stepper box not found');
    const rules = rulesFor(box);
    expect(rules).toContain('width:98px');
    expect(rules).not.toContain('min-width:264px');
  });
});

// Shell input states (Karl, Dec 5, 2026): every input the shell
// renders shares two states with the color fields. Hover paints
// the field with the shell palette's action.hover wash (the color
// fields' rule since task 3.7), and the active state steps the
// field's border up to full-strength ink (shellActiveBorderForMode:
// the resting border is that ink at a low alpha, the active border
// is the ink itself), carried while the input holds focus and, for
// a color field, while its picker is open. These tests render under
// the shell theme, as the task 3.7 hover test does, so the hover
// reads as the shell variable.
describe('Shell input states (Dec 5, 2026)', () => {
  afterEach(() => cleanup());

  function renderShellPanel() {
    function Harness() {
      const [state, dispatch] = useReducer(editorReducer, undefined, () => ({
        ...createInitialEditorState(),
        activePreset: 'black' as const,
        project: findThemePreset('black').createProject(),
      }));
      return (
        <ThemeProvider theme={createShellTheme('light')}>
          <EditorStateContext value={state}>
            <EditorDispatchContext value={dispatch}>
              <TokenPanel />
            </EditorDispatchContext>
          </EditorStateContext>
        </ThemeProvider>
      );
    }
    return render(<Harness />);
  }

  // Every generated rule that mentions the element's classes,
  // pseudo-state rules included (the panel suites' chunk pattern).
  function rulesFor(el: HTMLElement): string {
    const css = Array.from(document.querySelectorAll('style'))
      .map((tag) => tag.textContent ?? '')
      .join('\n');
    const classes = Array.from(el.classList);
    return css
      .split('}')
      .filter((chunk) => classes.some((cls) => chunk.includes(`.${cls}`)))
      .join('}');
  }

  // Only the element's base rules (no pseudo states), so the
  // picker-open assertion reads the border the field itself carries
  // rather than its :focus-within rule (the primitives pattern).
  function baseRulesFor(el: HTMLElement): string {
    const css = Array.from(document.querySelectorAll('style'))
      .map((tag) => tag.textContent ?? '')
      .join('\n');
    return (el.className?.split(' ') ?? [])
      .filter((cls) => cls.startsWith('css-'))
      .map((cls) => css.match(new RegExp(`\\.${cls}\\{[^}]*\\}`))?.[0] ?? '')
      .join('\n');
  }

  function fieldBox(label: string): HTMLElement {
    const input = screen.getByLabelText(`${label} value`);
    const box = input.parentElement?.parentElement;
    if (!box) throw new Error(`field box for ${label} not found`);
    return box;
  }

  it('the panel search carries the hover wash and the active border on focus', () => {
    renderShellPanel();
    const input = screen.getByLabelText('Search');
    const box = input.parentElement?.parentElement;
    if (!box) throw new Error('search box not found');
    const rules = rulesFor(box);
    expect(rules).toContain(':hover');
    expect(rules).toContain('background-color:var(--shell-palette-action-hover)');
    expect(rules).toContain(':focus-within');
    expect(rules).toContain('border:1px solid #0a0a0a');
  });

  it('a color field carries the active border while its picker is open', () => {
    renderShellPanel();
    // Closed, the field's own border is the resting shell border;
    // the ink appears only in its :focus-within rule.
    expect(baseRulesFor(fieldBox('primary'))).toMatch(
      /border:1px solid rgba\(0,\s*0,\s*0,\s*0\.1\)/,
    );
    expect(baseRulesFor(fieldBox('primary'))).not.toContain('border:1px solid #0a0a0a');
    expect(rulesFor(fieldBox('primary'))).toContain(':focus-within');

    fireEvent.click(screen.getByLabelText('primary value'));
    expect(screen.getByTestId('color-picker-square')).toBeInTheDocument();
    expect(baseRulesFor(fieldBox('primary'))).toContain('border:1px solid #0a0a0a');
  });

  it('the Action color and opacity fields carry the focus active border', () => {
    renderShellPanel();
    for (const label of ['action.active', 'action.hoverOpacity']) {
      const rules = rulesFor(fieldBox(label));
      expect(rules).toContain(':hover');
      expect(rules).toContain('background-color:var(--shell-palette-action-hover)');
      expect(rules).toContain(':focus-within');
      expect(rules).toContain('border:1px solid #0a0a0a');
    }
  });
});

// Shell dropdowns (Karl, Dec 5, 2026): every select and autocomplete
// in the shell shows the Phosphor CaretDown instead of MUI's filled
// triangle, and every shell menu opens directly underneath its
// field. Both come from the shell theme's defaults (MuiSelect
// IconComponent, MuiAutocomplete popupIcon, MuiMenu
// marginThreshold 0), so these pins render the panel under the
// shell theme, the way NewShell does. The Templates autocomplete
// already carried the caret element and its popper already opens
// flush (measured in the browser probe), so the render pins here
// cover the selects, whose icon and menu both changed.
describe('Shell dropdowns (Dec 5, 2026)', () => {
  afterEach(() => cleanup());

  function renderShellPanel() {
    function Harness() {
      const [state, dispatch] = useReducer(editorReducer, undefined, () => ({
        ...createInitialEditorState(),
        activePreset: 'black' as const,
        project: findThemePreset('black').createProject(),
      }));
      return (
        <ThemeProvider theme={createShellTheme('light')}>
          <EditorStateContext value={state}>
            <EditorDispatchContext value={dispatch}>
              <TokenPanel />
            </EditorDispatchContext>
          </EditorStateContext>
        </ThemeProvider>
      );
    }
    return render(<Harness />);
  }

  it('the Typography selects show the Phosphor caret, not the MUI triangle', () => {
    renderShellPanel();
    fireEvent.click(screen.getByText('Typography'));
    // The family select, plus the variant editor's two selects once
    // a variant is open: all three take the icon from the shell
    // theme's MuiSelect default, so each renders the Phosphor glyph
    // at its pinned 18px (MUI's own arrow is a 24px MuiSvgIcon).
    fireEvent.click(screen.getByText('Heading 1'));
    for (const name of ['Font family', 'Font weight', 'Text transform']) {
      const select = screen.getByRole('combobox', { name });
      // The icon is the combobox's sibling inside the outlined
      // input root, not its child, so the search scopes to that root.
      const root = select.closest('.MuiOutlinedInput-root');
      const icon = root?.querySelector('svg.MuiSelect-icon');
      expect(icon).not.toBeNull();
      expect(icon?.getAttribute('width')).toBe('18');
      expect(icon?.getAttribute('class')).not.toContain('MuiSvgIcon');
    }
  });

  it('the select caret sits at 7px top and bottom in the 32px field (Dec 6, 2026)', () => {
    renderShellPanel();
    fireEvent.click(screen.getByText('Typography'));
    const select = screen.getByRole('combobox', { name: 'Font family' });
    const root = select.closest('.MuiOutlinedInput-root');
    if (!root) throw new Error('outlined input root not found');
    const icon = root.querySelector('svg.MuiSelect-icon');
    if (!icon) throw new Error('select icon not found');
    // jsdom has no layout, so the 7px insets, the 32px field, and
    // the 18px line box are pinned at the rule level: the theme's
    // MuiSelect icon override carries top and bottom 7px, the
    // OutlinedInput root carries height and minHeight 32px, and
    // the select slot carries the 18px line height. The visual
    // centering is probe- and screenshot-checked (caret-probe.mjs
    // measures the icon at top 7, bottom 7, right 7 in the 32px
    // field, and the text line box at 7px top and bottom).
    const css = Array.from(document.querySelectorAll('style'))
      .map((tag) => tag.textContent ?? '')
      .join('\n');
    const chunks = css.split('}');
    const iconRules = chunks.filter((chunk) => chunk.includes('MuiSelect-icon')).join('}');
    expect(iconRules).toContain('top:7px');
    expect(iconRules).toContain('bottom:7px');
    const rootRules = chunks
      .filter((chunk) =>
        Array.from(root.classList).some((cls) => chunk.includes(`.${cls}`)),
      )
      .join('}');
    expect(rootRules).toContain('height:32px');
    expect(rootRules).toContain('min-height:32px');
    const valueRules = chunks
      .filter((chunk) => chunk.includes('MuiSelect-select'))
      .join('}');
    expect(valueRules).toContain('line-height:18px');
  });

  it('the Font family menu opens directly under its field', { timeout: 20000 }, async () => {
    renderShellPanel();
    fireEvent.click(screen.getByText('Typography'));
    fireEvent.mouseDown(screen.getByLabelText('Font family'));
    const listbox = screen.getByRole('listbox');
    const paper = listbox.closest('.MuiPaper-root');
    if (!paper) throw new Error('menu paper not found');
    // The preset menu's pin (item 37), at the level jsdom exposes:
    // Popover computes the paper's inline position from the anchor,
    // and jsdom's zero rects put the anchor at the viewport origin,
    // where Popover's default marginThreshold (16) would clamp both
    // coordinates to 16px. The shell theme's MuiMenu default sets
    // the threshold to 0, so the position reads 0px, the field's
    // own corner. The visual flush is screenshot-checked (the
    // browser probe measured the paper 8px right of the field
    // before this change, at exactly the clamped 16px).
    await waitFor(() => expect((paper as HTMLElement).style.left).toBe('0px'));
    expect((paper as HTMLElement).style.top).toBe('0px');
  });
});
