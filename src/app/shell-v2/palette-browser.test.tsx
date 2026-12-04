import { useReducer } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { findThemePreset, type ThemeProject } from '../../domain/project';
import { EditorDispatchContext, EditorStateContext } from '../../state/editor-context-value';
import { useEditorState } from '../../state/editor-hooks';
import { createInitialEditorState, editorReducer } from '../../state/editor-reducer';
import { projectToThemeOptions } from '../../theme/project-to-theme-options';
import { TokenPanel } from './TokenPanel';

// The Color tab's MUI palette browser (task 3.3): it opens from a color
// field's picker, searches the official @mui/material/colors tokens,
// and picking a swatch commits through the row's usual action (the
// probe reads the undo stack length back, so "one pick, one step" is
// asserted, not assumed), pinning a semantic variant like a typed hex.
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

// The row root is the nearest ancestor of the label that also holds
// the row's value input: at the panel's wider widths that is the
// label's own parent (one line); at the default 320px the rows stack
// (Dec 4, 2026), so it is the two-line stack above the label's line.
function rowElement(label: string): HTMLElement {
  const input = screen.getByLabelText(`${label} value`);
  let el: HTMLElement | null = screen.getByText(label);
  while (el && !el.contains(input)) el = el.parentElement;
  if (!el) throw new Error(`row for ${label} not found`);
  return el;
}

function openBrowser(rowLabel: string) {
  fireEvent.click(screen.getByLabelText(`${rowLabel} value`));
  // The picker's own toggle is clicked by its text: since task 3.8 the
  // "Browse MUI palette for <label>" accessible name belongs to the
  // per-row palette button (covered in palette-menu.test.tsx), and the
  // toggle's name is its "MUI palette" content.
  fireEvent.click(screen.getByText('MUI palette'));
}

function searchInput(rowLabel: string): HTMLInputElement {
  return screen.getByLabelText(`Search MUI palette for ${rowLabel}`) as HTMLInputElement;
}

describe('MUI palette browser', () => {
  afterEach(() => cleanup());

  it('opens from a color field with the official families, editing nothing', () => {
    renderPanel();
    openBrowser('primary');
    expect(searchInput('primary')).toBeInTheDocument();
    expect(screen.getByTestId('mui-palette-list')).toBeInTheDocument();
    // Family headings and named swatches with hexes.
    expect(screen.getByText('Blue')).toBeInTheDocument();
    expect(screen.getByText('Deep Orange')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'blue 500 #2196f3' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'black #000000' })).toBeInTheDocument();
    expect(probePast()).toBe(0);
    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBeUndefined();
  });

  it('search filters by token name in typed forms and by hex', () => {
    renderPanel();
    openBrowser('primary');

    fireEvent.change(searchInput('primary'), { target: { value: 'blue500' } });
    expect(screen.getByRole('button', { name: 'blue 500 #2196f3' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'red 500 #f44336' })).not.toBeInTheDocument();
    expect(screen.queryByText('Deep Orange')).not.toBeInTheDocument();

    fireEvent.change(searchInput('primary'), { target: { value: '2196f3' } });
    expect(screen.getByRole('button', { name: 'blue 500 #2196f3' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'blue 600 #1e88e5' })).not.toBeInTheDocument();

    fireEvent.change(searchInput('primary'), { target: { value: 'deep orange' } });
    expect(screen.getByRole('button', { name: 'deep orange 500 #ff5722' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'blue 500 #2196f3' })).not.toBeInTheDocument();

    fireEvent.change(searchInput('primary'), { target: { value: 'not a color' } });
    expect(screen.getByText('No MUI colors match that search.')).toBeInTheDocument();
  });

  it('picking a swatch sets the field in one undo step and closes the picker', () => {
    renderPanel();
    openBrowser('primary');
    fireEvent.click(screen.getByRole('button', { name: 'blue 500 #2196f3' }));

    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBe('#2196f3');
    expect(probePast()).toBe(1);
    // The picker closed on the pick and the row shows the new hex.
    expect(screen.queryByTestId('color-picker-square')).not.toBeInTheDocument();
    expect(within(rowElement('primary')).getByDisplayValue('#2196f3')).toBeInTheDocument();
    // The theme the preview and export share carries the same value.
    const options = projectToThemeOptions(probeProject());
    const schemes = options.colorSchemes as {
      light?: { palette?: { primary?: { main?: string } } };
    };
    expect(schemes.light?.palette?.primary?.main).toBe('#2196f3');
  });

  it('picking a swatch on an Auto variant row pins it in one undo step', () => {
    renderPanel();
    expect(screen.getAllByText('Auto')).toHaveLength(12);
    openBrowser('primary.light');
    fireEvent.change(searchInput('primary.light'), { target: { value: 'red 500' } });
    fireEvent.click(screen.getByRole('button', { name: 'red 500 #f44336' }));

    expect(probeProject().colorSchemes.light.palette?.primary).toEqual({
      main: '#171717',
      light: '#f44336',
    });
    expect(probePast()).toBe(1);
    expect(within(rowElement('primary.light')).getByDisplayValue('#f44336')).toBeInTheDocument();
    expect(screen.getByLabelText('Reset primary.light to auto')).toBeInTheDocument();
    expect(screen.getAllByText('Auto')).toHaveLength(11);
  });

  it('the browser is available from a surface field too', () => {
    renderPanel();
    openBrowser('divider');
    fireEvent.change(searchInput('divider'), { target: { value: 'grey 300' } });
    fireEvent.click(screen.getByRole('button', { name: 'grey 300 #e0e0e0' }));
    expect(probeProject().colorSchemes.light.palette?.divider).toBe('#e0e0e0');
    expect(probePast()).toBe(1);
  });
});
