import { useReducer } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { findThemePreset, type ThemeProject } from '../../domain/project';
import { EditorDispatchContext, EditorStateContext } from '../../state/editor-context-value';
import { useEditorState } from '../../state/editor-hooks';
import { createInitialEditorState, editorReducer } from '../../state/editor-reducer';
import { projectToThemeOptions } from '../../theme/project-to-theme-options';
import { COLOR_FORMAT_STORAGE_KEY } from './color-format';
import { TokenPanel } from './TokenPanel';

// The format cycle (task 3.8): the picker's switcher cycles HEX,
// RGBA, HSLA as one display lens over the picker field and the panel
// inputs, persists as a UI preference, and never rewrites a stored
// value by itself; committed edits store hex when opaque and rgba
// when alpha is present. The probe reads the undo stack length back,
// so display-only changes are asserted to cost no undo step. The
// pure conversions are pinned in color-format.test.ts.
function Probe() {
  const state = useEditorState();
  return (
    <div data-testid="probe">
      {JSON.stringify({ past: state.past.length, project: state.project })}
    </div>
  );
}

function HarnessShell({ initial }: { initial: () => ReturnType<typeof createInitialEditorState> }) {
  const [state, dispatch] = useReducer(editorReducer, undefined, initial);
  return (
    <EditorStateContext value={state}>
      <EditorDispatchContext value={dispatch}>
        <TokenPanel />
        <Probe />
      </EditorDispatchContext>
    </EditorStateContext>
  );
}

function renderBlack() {
  return render(
    <HarnessShell
      initial={() => ({
        ...createInitialEditorState(),
        activePreset: 'black' as const,
        project: findThemePreset('black').createProject(),
      })}
    />,
  );
}

function renderDefault() {
  return render(<HarnessShell initial={() => createInitialEditorState()} />);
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

function panelInput(label: string): HTMLInputElement {
  return screen.getByLabelText(`${label} value`) as HTMLInputElement;
}

function pickerInput(label: string): HTMLInputElement {
  return screen.getByLabelText(`${label} hex value`) as HTMLInputElement;
}

function cycleFormat() {
  fireEvent.click(screen.getByLabelText(/Switch color format, currently/));
}

describe('Color format cycle (task 3.8)', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.removeItem(COLOR_FORMAT_STORAGE_KEY);
  });

  it('cycling the format drives the picker field and the panel display together, editing nothing', () => {
    renderBlack();
    expect(panelInput('primary').value).toBe('#171717');

    fireEvent.click(panelInput('primary'));
    expect(pickerInput('primary').value).toBe('#171717');

    cycleFormat();
    expect(screen.getByText('RGBA')).toBeInTheDocument();
    expect(pickerInput('primary').value).toBe('rgba(23, 23, 23, 1)');
    expect(panelInput('primary').value).toBe('rgba(23, 23, 23, 1)');

    cycleFormat();
    expect(screen.getByText('HSLA')).toBeInTheDocument();
    expect(pickerInput('primary').value).toBe('hsla(0, 0%, 9%, 1)');
    expect(panelInput('primary').value).toBe('hsla(0, 0%, 9%, 1)');

    cycleFormat();
    expect(pickerInput('primary').value).toBe('#171717');
    expect(panelInput('primary').value).toBe('#171717');

    // Three cycles of pure display: no edit, no undo step, and the
    // stored project is untouched.
    expect(probePast()).toBe(0);
    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBeUndefined();
  });

  it('persists the format across a remount', () => {
    const first = renderBlack();
    fireEvent.click(panelInput('primary'));
    cycleFormat();
    expect(panelInput('primary').value).toBe('rgba(23, 23, 23, 1)');
    expect(window.localStorage.getItem(COLOR_FORMAT_STORAGE_KEY)).toBe('rgba');
    first.unmount();

    renderBlack();
    expect(panelInput('primary').value).toBe('rgba(23, 23, 23, 1)');
    fireEvent.click(panelInput('primary'));
    expect(pickerInput('primary').value).toBe('rgba(23, 23, 23, 1)');
    expect(screen.getByText('RGBA')).toBeInTheDocument();
  });

  it("the Default preset's rgba text row displays 8-digit hex in HEX mode while its stored and exported value stays rgba", () => {
    renderDefault();
    expect(panelInput('text.primary').value).toBe('#000000de');
    expect(panelInput('divider').value).toBe('#0000001f');
    // A stored hex keeps its own spelling under the HEX lens.
    expect(panelInput('background.paper').value).toBe('#fff');

    expect(probePast()).toBe(0);
    expect(probeProject().colorSchemes.light.palette?.text?.primary).toBe(
      'rgba(0, 0, 0, 0.87)',
    );
    const options = projectToThemeOptions(probeProject());
    const schemes = options.colorSchemes as {
      light?: { palette?: { text?: { primary?: string } } };
    };
    expect(schemes.light?.palette?.text?.primary).toBe('rgba(0, 0, 0, 0.87)');
  });

  it('an edit typed in the picker in HSLA mode stores per the storage rule', () => {
    renderBlack();
    fireEvent.click(panelInput('primary'));
    cycleFormat();
    cycleFormat();
    expect(pickerInput('primary').value).toBe('hsla(0, 0%, 9%, 1)');

    fireEvent.change(pickerInput('primary'), {
      target: { value: 'hsla(240, 100%, 50%, 0.5)' },
    });
    fireEvent.blur(pickerInput('primary'));
    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBe(
      'rgba(0, 0, 255, 0.5)',
    );
    expect(probePast()).toBe(1);

    fireEvent.change(pickerInput('primary'), {
      target: { value: 'hsla(120, 100%, 25%, 1)' },
    });
    fireEvent.blur(pickerInput('primary'));
    expect(probeProject().colorSchemes.light.palette?.primary?.main).toBe('#008000');
    expect(probePast()).toBe(2);
  });

  it('a panel input accepts a typed value in the active format and stores per the rule', () => {
    renderBlack();
    // Put the lens in HSLA from the picker's switcher, then close it.
    fireEvent.click(panelInput('primary'));
    cycleFormat();
    cycleFormat();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('color-picker-square')).not.toBeInTheDocument();

    const success = panelInput('success');
    expect(success.value).toBe('hsla(123, 46%, 34%, 1)');
    fireEvent.change(success, { target: { value: 'hsla(0, 100%, 50%, 0.5)' } });
    fireEvent.blur(success);
    expect(probeProject().colorSchemes.light.palette?.success?.main).toBe(
      'rgba(255, 0, 0, 0.5)',
    );
    expect(probePast()).toBe(1);
    // The field re-renders the stored color under the lens.
    expect(panelInput('success').value).toBe('hsla(0, 100%, 50%, 0.5)');
  });
});
