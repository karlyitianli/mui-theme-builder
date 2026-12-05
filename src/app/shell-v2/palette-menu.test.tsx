import { useReducer } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { findThemePreset, type ThemeProject } from '../../domain/project';
import { EditorDispatchContext, EditorStateContext } from '../../state/editor-context-value';
import { useEditorState } from '../../state/editor-hooks';
import { createInitialEditorState, editorReducer } from '../../state/editor-reducer';
import { TokenPanel } from './TokenPanel';

// The per-row MUI palette button and its menu (task 3.8): every color
// row carries the logomark button at its right; clicking it opens the
// searchable palette menu for that row (never the color picker), and
// picking a swatch commits the hex through the row's usual action as
// one undo step and closes the menu. The probe reads the undo stack
// length back, so "one pick, one step" is asserted, not assumed. The
// menu's browser is the same PaletteBrowser the picker carries (task
// 3.3); its in-picker path stays covered in palette-browser.test.tsx.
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

function paletteButton(label: string): HTMLElement {
  return screen.getByLabelText(`Browse MUI palette for ${label}`);
}

// The generated CSS rules that style an element, gathered from the
// document's style tags (the panel-wiring.test.tsx pattern): jsdom
// has no layout, so the button's outline is pinned at the rule level
// rather than by measuring boxes.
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

describe('Per-row MUI palette button and menu (task 3.8)', () => {
  afterEach(() => cleanup());

  it('puts a palette button on every color row and none on the opacity rows', () => {
    renderPanel();
    // Text 3, semantic 18, surfaces 3, grey 10, action colors 6.
    expect(screen.getAllByLabelText(/Browse MUI palette for /)).toHaveLength(40);
    for (const label of ['primary', 'primary.light', 'text.primary', 'background.paper', 'divider', 'grey.500', 'action.active', 'action.disabledBackground']) {
      expect(paletteButton(label)).toBeInTheDocument();
    }
    for (const label of ['action.hoverOpacity', 'action.selectedOpacity', 'action.disabledOpacity', 'action.focusOpacity', 'action.activatedOpacity']) {
      expect(screen.queryByLabelText(`Browse MUI palette for ${label}`)).not.toBeInTheDocument();
    }
    // Rendering the buttons edits nothing.
    expect(probePast()).toBe(0);
  });

  it('clicking the button opens the palette menu, not the color picker', () => {
    renderPanel();
    fireEvent.click(paletteButton('primary'));
    expect(screen.getByTestId('mui-palette-list')).toBeInTheDocument();
    expect(screen.getByLabelText('Search MUI palette for primary')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'blue 500 #2196f3' })).toBeInTheDocument();
    expect(screen.queryByTestId('color-picker-square')).not.toBeInTheDocument();
    expect(probePast()).toBe(0);
  });

  it('the menu search filters by name, shade, and hex', () => {
    renderPanel();
    fireEvent.click(paletteButton('primary'));
    const search = screen.getByLabelText('Search MUI palette for primary');

    fireEvent.change(search, { target: { value: 'blue500' } });
    expect(screen.getByRole('button', { name: 'blue 500 #2196f3' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'red 500 #f44336' })).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'ff5722' } });
    expect(screen.getByRole('button', { name: 'deep orange 500 #ff5722' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'blue 500 #2196f3' })).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'A700' } });
    expect(screen.getByRole('button', { name: 'amber a700 #ffab00' })).toBeInTheDocument();
  });

  it('picking a swatch commits its hex as one undo step and closes the menu', () => {
    renderPanel();
    fireEvent.click(paletteButton('primary'));
    fireEvent.click(screen.getByRole('button', { name: 'blue 500 #2196f3' }));

    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBe('#2196f3');
    expect(probePast()).toBe(1);
    expect(screen.queryByTestId('mui-palette-list')).not.toBeInTheDocument();
    expect((screen.getByLabelText('primary value') as HTMLInputElement).value).toBe('#2196f3');
  });

  it('picking a swatch on an Auto variant row pins it in one undo step', () => {
    renderPanel();
    fireEvent.click(paletteButton('primary.light'));
    const search = screen.getByLabelText('Search MUI palette for primary.light');
    fireEvent.change(search, { target: { value: 'red 500' } });
    fireEvent.click(screen.getByRole('button', { name: 'red 500 #f44336' }));

    expect(probeProject().colorSchemes.light.palette?.primary).toEqual({
      main: '#171717',
      light: '#f44336',
    });
    expect(probePast()).toBe(1);
    expect(screen.getByLabelText('Reset primary.light to auto')).toBeInTheDocument();
  });

  it('the button on an Action color row commits through the action color action', () => {
    renderPanel();
    fireEvent.click(paletteButton('action.active'));
    fireEvent.click(screen.getByRole('button', { name: 'blue 500 #2196f3' }));
    expect(probeProject().colorSchemes.light.palette?.action?.active).toBe('#2196f3');
    expect(probePast()).toBe(1);
    expect(screen.queryByTestId('mui-palette-list')).not.toBeInTheDocument();
  });

  it('the button tooltip reads MUI colors, over its descriptive aria-label', async () => {
    renderPanel();
    const button = paletteButton('primary');
    fireEvent.mouseOver(button);
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('MUI colors');
    // The tooltip is the hover text only; the accessible name stays
    // the descriptive one.
    expect(button).toHaveAccessibleName('Browse MUI palette for primary');
  });

  it('the button carries the shell outline', () => {
    renderPanel();
    const rules = rulesFor(paletteButton('primary'));
    // The shell's border for the light mode and its 6px button
    // radius, on a transparent background (Karl, Dec 4, 2026).
    expect(rules).toContain('border:1px solid rgba(0, 0, 0, 0.1)');
    expect(rules).toContain('border-radius:6px');
  });

  it('the button is 32 by 32 through its padding', () => {
    renderPanel();
    const button = paletteButton('primary');
    const rules = rulesFor(button);
    // jsdom has no layout, so the size is pinned by its terms: the
    // 18px mark plus 6px of padding and the 1px outline border on
    // each side totals 32, the color value inputs' height (Karl,
    // Dec 5, 2026). The padding is the only term that moved.
    expect(rules).toContain('padding:6px');
    const mark = button.querySelector('svg');
    expect(mark?.getAttribute('width')).toBe('18');
    expect(mark?.getAttribute('height')).toBe('18');
  });

  it('the button tooltip opens above the button', async () => {
    renderPanel();
    fireEvent.mouseOver(paletteButton('primary'));
    const tooltip = await screen.findByRole('tooltip');
    // The role element is the tooltip's popper root, and popper
    // stamps its resolved placement on it as a data attribute;
    // jsdom cannot show the measured position, so the placement
    // is pinned through that attribute.
    expect(tooltip.getAttribute('data-popper-placement')).toBe('top');
  });

  it('collapsing the section closes the menu, and expanding does not bring it back', () => {
    renderPanel();
    fireEvent.click(paletteButton('text.primary'));
    expect(screen.getByTestId('mui-palette-list')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Text'));
    expect(screen.queryByTestId('mui-palette-list')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Text'));
    // The menu's open state lives in the button itself, so the
    // collapse took it with the row: unlike the color picker, there
    // is no stale state to resurrect it on expand.
    expect(screen.queryByTestId('mui-palette-list')).not.toBeInTheDocument();
    expect(probePast()).toBe(0);
  });

  it('Escape closes the menu without committing', () => {
    renderPanel();
    fireEvent.click(paletteButton('primary'));
    expect(screen.getByTestId('mui-palette-list')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('mui-palette-list')).not.toBeInTheDocument();
    expect(probePast()).toBe(0);
    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBeUndefined();
  });
});
