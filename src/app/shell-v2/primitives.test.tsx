import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createTheme, ThemeProvider } from '@mui/material';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SearchBox, Stepper } from './primitives';

// Karl's dark-mode report (Nov 25, 2026): the stepper borders (Base
// font size, Letter spacing) read as near-white lines on the dark
// background because the Stepper still carried the light design's
// hardcoded 1px #e5e5e5 border. It now takes the mode as a prop, like
// SearchBox, and uses the shared shell border (shell-border.ts). These
// assertions pin the rendered border in both modes so the hardcoded
// gray cannot come back.
function renderStepper(mode: 'light' | 'dark') {
  return render(
    <ThemeProvider theme={createTheme()}>
      <Stepper label="Base font size" mode={mode} onCommit={() => undefined} value="14 px" />
    </ThemeProvider>,
  );
}

function documentStyles(): string {
  return Array.from(document.querySelectorAll('style'))
    .map((element) => element.textContent ?? '')
    .join('\n');
}

function rulesFor(element: Element): string {
  const css = documentStyles();
  return (element.className?.split(' ') ?? [])
    .filter((cls) => cls.startsWith('css-'))
    .map((cls) => {
      const match = css.match(new RegExp(`\\.${cls}\\{[^}]*\\}`));
      return match?.[0] ?? '';
    })
    .join('\n');
}

// The bordered box around the field: input -> InputBase root -> box.
function stepperBox(): Element {
  const input = screen.getByDisplayValue('14 px');
  const root = input.parentElement?.parentElement;
  if (!root) throw new Error('stepper box not found');
  return root;
}

describe('Stepper (shell border)', () => {
  afterEach(() => cleanup());

  it('renders the dark shell border in dark mode, not the old #e5e5e5', () => {
    renderStepper('dark');

    const rules = rulesFor(stepperBox());
    expect(rules).toMatch(/border:1px solid rgba\(255,\s*255,\s*255,\s*0\.16\)/);
    expect(rules).not.toContain('#e5e5e5');
  });

  it('renders the light shell border in light mode', () => {
    renderStepper('light');

    expect(rulesFor(stepperBox())).toMatch(/border:1px solid rgba\(0,\s*0,\s*0,\s*0\.1\)/);
  });
});

// Dec 5, 2026: Karl removed the stepper's plus/minus buttons for a
// typed numeric input. The field follows the Other tab's numeric
// discipline: parse on blur or Enter, revert an entry that does not
// parse, revert on Escape, and let the panel clamp. Integer fields
// round; decimal fields commit as typed.
describe('Stepper (numeric input)', () => {
  afterEach(() => cleanup());

  function renderField(kind: 'decimal' | 'integer', value = '14 px') {
    const onCommit = vi.fn();
    render(
      <ThemeProvider theme={createTheme()}>
        <Stepper kind={kind} label="Base font size" mode="light" onCommit={onCommit} value={value} />
      </ThemeProvider>,
    );
    return { input: screen.getByLabelText('Base font size') as HTMLInputElement, onCommit };
  }

  it('styles the value like the color token inputs: left-aligned, regular weight, 8px inset', () => {
    // Karl, Dec 5, 2026: the stepper's typed value matches the
    // ColorRow value fields, which read left-aligned at the regular
    // weight (no font-weight override) inside an 8px-inset field.
    // The old input read centered at weight 500, flush to the border.
    const { input } = renderField('integer');
    const root = input.parentElement;
    if (!root) throw new Error('input root not found');
    const rootRules = rulesFor(root);
    expect(rootRules).not.toContain('text-align:center');
    expect(rootRules).not.toContain('font-weight:500');
    expect(rulesFor(stepperBox())).toContain('padding-left:8px');
    expect(rulesFor(stepperBox())).toContain('padding-right:8px');
  });

  it('renders an input and no plus or minus buttons', () => {
    const { input } = renderField('integer');
    expect(input).toBeInTheDocument();
    expect(screen.queryByLabelText('Increase Base font size')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Decrease Base font size')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('commits a typed value on blur', () => {
    const { input, onCommit } = renderField('integer');
    fireEvent.change(input, { target: { value: '20' } });
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(20);
  });

  it('commits a typed value on Enter', () => {
    const { input, onCommit } = renderField('integer');
    fireEvent.change(input, { target: { value: '20' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(20);
  });

  it('accepts an entry that keeps the px suffix', () => {
    const { input, onCommit } = renderField('integer');
    fireEvent.change(input, { target: { value: '20px' } });
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledWith(20);
  });

  it('rejects non-numeric text and reverts to the stored value', () => {
    const { input, onCommit } = renderField('integer');
    fireEvent.change(input, { target: { value: 'abc' } });
    fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
    expect(input.value).toBe('14 px');
  });

  it('rejects an empty entry and reverts', () => {
    const { input, onCommit } = renderField('integer');
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
    expect(input.value).toBe('14 px');
  });

  it('rounds integer fields and commits decimal fields as typed', () => {
    const integer = renderField('integer');
    fireEvent.change(integer.input, { target: { value: '14.6' } });
    fireEvent.blur(integer.input);
    expect(integer.onCommit).toHaveBeenCalledWith(15);
    cleanup();

    const decimal = renderField('decimal', '1.50');
    fireEvent.change(decimal.input, { target: { value: '1.25' } });
    fireEvent.blur(decimal.input);
    expect(decimal.onCommit).toHaveBeenCalledWith(1.25);
    cleanup();

    const negative = renderField('decimal', '0px');
    fireEvent.change(negative.input, { target: { value: '-0.5' } });
    fireEvent.blur(negative.input);
    expect(negative.onCommit).toHaveBeenCalledWith(-0.5);
  });

  it('Escape reverts without committing', () => {
    const { input, onCommit } = renderField('integer');
    fireEvent.change(input, { target: { value: '99' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onCommit).not.toHaveBeenCalled();
    expect(input.value).toBe('14 px');
  });
});

// Dec 5, 2026: the shell's inputs share two states with the color
// fields (Karl): the action.hover wash on hover, and an active
// border at full-strength ink while the input holds focus (the
// resting border is that ink at a low alpha; see shell-border.ts).
// The Stepper and the SearchBox both carry them. Under this file's
// plain theme the hover resolves to MUI's own action.hover rgba.
describe('Shell input states (Stepper and SearchBox)', () => {
  afterEach(() => cleanup());

  // Every generated rule that mentions the element's classes,
  // pseudo-state rules included (rulesFor above reads base rules
  // only, which cannot see :hover or :focus-within).
  function allRulesFor(element: Element): string {
    const css = documentStyles();
    const classes = Array.from(element.classList);
    return css
      .split('}')
      .filter((chunk) => classes.some((cls) => chunk.includes(`.${cls}`)))
      .join('}');
  }

  function expectSharedStates(box: Element, ink: string) {
    const rules = allRulesFor(box);
    expect(rules).toContain(':hover');
    expect(rules).toMatch(/background-color:rgba\(0,\s*0,\s*0,\s*0\.04\)/);
    expect(rules).toContain(':focus-within');
    expect(rules).toContain(`border:1px solid ${ink}`);
  }

  it('the stepper carries the hover wash and the light-mode active border', () => {
    renderStepper('light');
    expectSharedStates(stepperBox(), '#0a0a0a');
  });

  it('the stepper active border flips to the dark-mode ink', () => {
    renderStepper('dark');
    expectSharedStates(stepperBox(), '#fafafa');
  });

  it('the search box carries the same states', () => {
    render(
      <ThemeProvider theme={createTheme()}>
        <SearchBox mode="light" onChange={() => undefined} value="" />
      </ThemeProvider>,
    );
    const input = screen.getByLabelText('Search');
    const box = input.parentElement?.parentElement;
    if (!box) throw new Error('search box not found');
    expectSharedStates(box, '#0a0a0a');
  });

  it('the wide stepper fills its row wrapper instead of the 98px box', () => {
    render(
      <ThemeProvider theme={createTheme()}>
        <Stepper label="Base font size" mode="light" onCommit={() => undefined} value="14 px" wide />
      </ThemeProvider>,
    );
    const rules = rulesFor(stepperBox());
    // The 264px maximum lives on the row's wrapper (pinned in
    // panel-wiring); the box itself just fills it.
    expect(rules).toContain('width:100%');
    expect(rules).not.toContain('width:264px');
    expect(rules).not.toContain('min-width:264px');
    expect(rules).not.toContain('width:98px');
  });

  it('the narrow stepper keeps the 98px width and no 264px minimum', () => {
    renderStepper('light');
    const rules = rulesFor(stepperBox());
    expect(rules).toContain('width:98px');
    expect(rules).not.toContain('min-width:264px');
  });
});
