import { useReducer } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { findThemePreset, type ThemeProject } from '../../domain/project';
import { EditorDispatchContext, EditorStateContext } from '../../state/editor-context-value';
import { useEditorState } from '../../state/editor-hooks';
import { createInitialEditorState, editorReducer } from '../../state/editor-reducer';
import { TokenPanel } from './TokenPanel';

// The Color tab's picker popover: clicking a row's value field opens it,
// drags and hex typing move a local draft, and only a finished gesture
// reaches the project (the probe reads the undo stack length back, so
// "one gesture, one step" is asserted, not assumed). jsdom has no
// layout, so the square and slider rects are stubbed per element, the
// same pattern token-tab-list.test.tsx uses.
function Probe() {
  const state = useEditorState();
  return (
    <div data-testid="probe">
      {JSON.stringify({
        activeMode: state.activeMode,
        past: state.past.length,
        project: state.project,
      })}
    </div>
  );
}

function renderPanel() {
  function Harness() {
    // The startup preset moved to Default (Dec 3, 2026); these tests pin
    // the Black project so their sparse-palette assertions keep the exact values
    // they were written against. Startup behavior is top-bar.test.tsx.
    const [state, dispatch] = useReducer(editorReducer, undefined, () => ({
      ...createInitialEditorState(),
      activePreset: 'black' as const,
      project: findThemePreset('black').createProject(),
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

function probePast(): number {
  const parsed = JSON.parse(screen.getByTestId('probe').textContent ?? '{}') as {
    past: number;
  };
  return parsed.past;
}

function hexInput(label: string): HTMLInputElement {
  return screen.getByLabelText(`${label} hex value`) as HTMLInputElement;
}

// The generated CSS rules for an element, following the extraction
// pattern panel-resize.test.tsx uses: emotion writes the sx styles
// into <style> tags, keyed by the element's css-* classes.
function rulesFor(element: Element): string {
  const css = Array.from(document.querySelectorAll('style'))
    .map((tag) => tag.textContent ?? '')
    .join('\n');
  return (element.className?.split(' ') ?? [])
    .filter((cls) => cls.startsWith('css-'))
    .map((cls) => {
      const match = css.match(new RegExp(`\\.${cls}\\{[^}]*\\}`));
      return match?.[0] ?? '';
    })
    .join('\n');
}

function stubRect(
  el: HTMLElement,
  rect: { height: number; left: number; top: number; width: number },
) {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    bottom: rect.top + rect.height,
    height: rect.height,
    left: rect.left,
    right: rect.left + rect.width,
    top: rect.top,
    width: rect.width,
    x: rect.left,
    y: rect.top,
    toJSON: () => ({}),
  } as DOMRect);
}

describe('Color picker popover', () => {
  afterEach(() => cleanup());

  it('opens on value field click in the default HEX format', () => {
    renderPanel();
    fireEvent.click(screen.getByLabelText('primary value'));
    expect(screen.getByTestId('color-picker-square')).toBeInTheDocument();
    expect(screen.getByTestId('color-picker-hue')).toBeInTheDocument();
    expect(screen.getByTestId('color-picker-alpha')).toBeInTheDocument();
    expect(hexInput('primary').value).toBe('#171717');
    expect((screen.getByLabelText('primary alpha value') as HTMLInputElement).value).toBe('1');
    // The segmented control (Dec 4, 2026) names all three formats,
    // with HEX pressed until another is chosen (the lens behaviour
    // itself is covered in color-format.test.tsx). It replaces the
    // task 3.8 in-field switcher, which named the active format only.
    expect(screen.getByRole('button', { name: 'HEX' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'RGBA' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'HSLA' })).toHaveAttribute('aria-pressed', 'false');
    // jsdom has no EyeDropper API, so the eyedropper button is hidden.
    expect(screen.queryByLabelText('Pick color from screen')).not.toBeInTheDocument();
    // Opening alone edits nothing.
    expect(probePast()).toBe(0);
  });

  it('committing a typed hex updates the project in one step', () => {
    renderPanel();
    fireEvent.click(screen.getByLabelText('primary value'));
    fireEvent.change(hexInput('primary'), { target: { value: '#123456' } });
    // Typing is draft only until the field commits.
    expect(probePast()).toBe(0);
    fireEvent.blur(hexInput('primary'));
    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBe('#123456');
    expect(probePast()).toBe(1);
    // The row's value field shows the committed color (task 3.7: the
    // field is a real input now, so its value is read, not its text).
    expect((screen.getByLabelText('primary value') as HTMLInputElement).value).toBe('#123456');
  });

  it('a square drag moves the draft live and commits once on pointer up, then a hue drag does the same', () => {
    renderPanel();
    fireEvent.click(screen.getByLabelText('primary value'));
    const square = screen.getByTestId('color-picker-square');
    stubRect(square, { height: 100, left: 0, top: 0, width: 200 });

    fireEvent.pointerDown(square, { clientX: 100, clientY: 50 });
    expect(hexInput('primary').value).toBe('#804040');
    fireEvent.pointerMove(square, { clientX: 200, clientY: 0 });
    expect(hexInput('primary').value).toBe('#ff0000');
    // Mid-drag the project and the undo stack are untouched.
    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBeUndefined();
    expect(probePast()).toBe(0);

    fireEvent.pointerUp(square, { clientX: 200, clientY: 0 });
    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBe('#ff0000');
    expect(probePast()).toBe(1);

    const hue = screen.getByTestId('color-picker-hue');
    stubRect(hue, { height: 12, left: 0, top: 0, width: 360 });
    fireEvent.pointerDown(hue, { clientX: 240, clientY: 6 });
    expect(hexInput('primary').value).toBe('#0000ff');
    expect(probePast()).toBe(1);
    fireEvent.pointerUp(hue, { clientX: 240, clientY: 6 });
    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBe('#0000ff');
    // The two drags are the same action inside the 500 ms window, so
    // they share one undo step (task 9.3); each drag still commits
    // exactly once, on its own pointer up.
    expect(probePast()).toBe(1);
  });

  it('an invalid hex reverts in the field without dispatching', () => {
    renderPanel();
    fireEvent.click(screen.getByLabelText('primary value'));
    fireEvent.change(hexInput('primary'), { target: { value: '#12' } });
    fireEvent.blur(hexInput('primary'));
    expect(hexInput('primary').value).toBe('#171717');
    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBeUndefined();
    expect(probePast()).toBe(0);
  });

  it('Escape closes the picker and discards the uncommitted hex draft', () => {
    renderPanel();
    fireEvent.click(screen.getByLabelText('primary value'));
    fireEvent.change(hexInput('primary'), { target: { value: '#123456' } });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('color-picker-square')).not.toBeInTheDocument();
    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBeUndefined();
    expect(probePast()).toBe(0);
    // Reopening starts fresh from the row's committed color.
    fireEvent.click(screen.getByLabelText('primary value'));
    expect(hexInput('primary').value).toBe('#171717');
  });

  it("clicking another row's value field moves the picker to that row", () => {
    renderPanel();
    fireEvent.click(screen.getByLabelText('primary value'));
    expect(hexInput('primary').value).toBe('#171717');
    fireEvent.click(screen.getByLabelText('error value'));
    expect(screen.queryByLabelText('primary hex value')).not.toBeInTheDocument();
    expect(hexInput('error').value).toBe('#dc2626');
    expect(screen.getAllByTestId('color-picker-square')).toHaveLength(1);
  });

  it('an alpha slider drag commits the color with its alpha in one step', () => {
    renderPanel();
    fireEvent.click(screen.getByLabelText('primary value'));
    const alpha = screen.getByTestId('color-picker-alpha');
    stubRect(alpha, { height: 14, left: 0, top: 0, width: 200 });

    fireEvent.pointerDown(alpha, { clientX: 100, clientY: 7 });
    // Mid-drag the alpha field follows the draft; the project and the
    // undo stack are untouched.
    expect((screen.getByLabelText('primary alpha value') as HTMLInputElement).value).toBe('0.5');
    expect(probePast()).toBe(0);

    fireEvent.pointerUp(alpha, { clientX: 100, clientY: 7 });
    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBe(
      'rgba(23, 23, 23, 0.5)',
    );
    expect(probePast()).toBe(1);
  });

  it('the segmented control dividers match its outline, and its text is unbolded #0a0a0a in both states in light mode', () => {
    renderPanel();
    fireEvent.click(screen.getByLabelText('primary value'));
    const selected = screen.getByRole('button', { name: 'HEX' });
    const unselected = screen.getByRole('button', { name: 'RGBA' });
    const last = screen.getByRole('button', { name: 'HSLA' });
    // Karl, Dec 5, 2026: the segment text is the mode's ink at the
    // regular weight; selection changes only the background. Light
    // mode here; the dark-mode flip is pinned by the next test.
    for (const segment of [selected, unselected]) {
      const rules = rulesFor(segment);
      expect(rules).toContain('color:#0a0a0a');
      expect(rules).toContain('font-weight:400');
      expect(rules).not.toContain('font-weight:600');
    }
    // The dividers are the frame's own border value (the light
    // shell border, rgba(0, 0, 0, 0.1)), so divider and outline are
    // the same colour by construction, not by a second literal.
    const frame = selected.parentElement;
    if (!frame) throw new Error('segmented control frame not found');
    expect(rulesFor(frame)).toContain('border:1px solid rgba(0, 0, 0, 0.1)');
    for (const segment of [unselected, last]) {
      expect(rulesFor(segment)).toContain('border-left:1px solid rgba(0, 0, 0, 0.1)');
    }
  });

  it('in dark mode the segmented control text flips to #fafafa at the same weight', () => {
    renderPanel();
    fireEvent.click(screen.getByText('Dark'));
    fireEvent.click(screen.getByLabelText('primary value'));
    const selected = screen.getByRole('button', { name: 'HEX' });
    const unselected = screen.getByRole('button', { name: 'RGBA' });
    const last = screen.getByRole('button', { name: 'HSLA' });
    // Karl, Dec 4, 2026: the ink flips per mode, resolving item
    // 33's caveat; within the mode it stays one colour at weight
    // 400 in both states, and the dividers still match the frame
    // (the dark shell border, white at 16 percent).
    for (const segment of [selected, unselected]) {
      const rules = rulesFor(segment);
      expect(rules).toContain('color:#fafafa');
      expect(rules).toContain('font-weight:400');
      expect(rules).not.toContain('font-weight:600');
      expect(rules).not.toContain('color:#0a0a0a');
    }
    const frame = selected.parentElement;
    if (!frame) throw new Error('segmented control frame not found');
    expect(rulesFor(frame)).toContain('border:1px solid rgba(255, 255, 255, 0.16)');
    for (const segment of [unselected, last]) {
      expect(rulesFor(segment)).toContain(
        'border-left:1px solid rgba(255, 255, 255, 0.16)',
      );
    }
  });

  it('the eyedropper icon is #0a0a0a in light mode and its tooltip opens above the button', async () => {
    class StubEyeDropper {
      open() {
        return Promise.resolve({ sRGBHex: '#2196f3' });
      }
    }
    const windowWithDropper = window as unknown as { EyeDropper?: unknown };
    windowWithDropper.EyeDropper = StubEyeDropper;
    try {
      renderPanel();
      fireEvent.click(screen.getByLabelText('primary value'));
      const button = screen.getByLabelText('Pick color from screen');
      // The Phosphor mark paints with currentColor, so the button's
      // color rule is the icon's colour (Karl, Dec 5, 2026).
      expect(rulesFor(button)).toContain('color:#0a0a0a');
      fireEvent.mouseOver(button);
      // Named lookup: the picker's own Popper root also carries
      // role="tooltip" (MUI Popper's default role), so the bare
      // role query would match it instead of this tooltip.
      const tooltip = await screen.findByRole('tooltip', {
        name: 'Pick color from screen',
      });
      // Pinned through the popper's resolved placement attribute,
      // the palette-menu pattern: jsdom shows no measured position.
      expect(tooltip.getAttribute('data-popper-placement')).toBe('top');
    } finally {
      delete windowWithDropper.EyeDropper;
    }
  });

  it('in dark mode the eyedropper icon flips to #fafafa', () => {
    class StubEyeDropper {
      open() {
        return Promise.resolve({ sRGBHex: '#2196f3' });
      }
    }
    const windowWithDropper = window as unknown as { EyeDropper?: unknown };
    windowWithDropper.EyeDropper = StubEyeDropper;
    try {
      renderPanel();
      fireEvent.click(screen.getByText('Dark'));
      fireEvent.click(screen.getByLabelText('primary value'));
      const button = screen.getByLabelText('Pick color from screen');
      // The same per-mode flip as the segment text (Karl, Dec 4,
      // 2026): the button's color rule is the icon's colour.
      expect(rulesFor(button)).toContain('color:#fafafa');
    } finally {
      delete windowWithDropper.EyeDropper;
    }
  });

  it('the eyedropper commits the picked color in one step where the API exists', async () => {
    class StubEyeDropper {
      open() {
        return Promise.resolve({ sRGBHex: '#2196f3' });
      }
    }
    const windowWithDropper = window as unknown as { EyeDropper?: unknown };
    windowWithDropper.EyeDropper = StubEyeDropper;
    try {
      renderPanel();
      fireEvent.click(screen.getByLabelText('primary value'));
      fireEvent.click(screen.getByLabelText('Pick color from screen'));
      await waitFor(() => {
        expect(probeProject().colorSchemes.light.palette?.primary?.main).toBe('#2196f3');
      });
      expect(probePast()).toBe(1);
      expect(hexInput('primary').value).toBe('#2196f3');
    } finally {
      delete windowWithDropper.EyeDropper;
    }
  });

  it('collapsing the section closes the picker, and expanding does not bring it back', () => {
    renderPanel();
    fireEvent.click(screen.getByLabelText('text.primary value'));
    expect(screen.getByTestId('color-picker-square')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Text'));
    expect(screen.queryByTestId('color-picker-square')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Text'));
    // The rows are back; the picker is not. Before the fix it
    // reappeared anchored to the pre-collapse field element, which
    // the collapse had detached, leaving it floating in a corner.
    expect(screen.getByLabelText('text.primary value')).toBeInTheDocument();
    expect(screen.queryByTestId('color-picker-square')).not.toBeInTheDocument();
    expect(probePast()).toBe(0);
  });

  it("the picker opens with the active scheme's colors", () => {
    renderPanel();
    fireEvent.click(screen.getByText('Dark'));
    // Dark primary and text.primary both default to #fafafa; either row
    // proves the picker follows the scheme the panel is showing.
    fireEvent.click(screen.getByLabelText('primary value'));
    expect((screen.getByLabelText(/hex value/) as HTMLInputElement).value).toBe('#fafafa');
  });
});
