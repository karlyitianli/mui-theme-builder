import { useReducer, type ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { downloadTheme } from '../../generator/download-theme';
import { emitThemeTsx } from '../../generator/emit-theme-tsx';
import { EditorDispatchContext, EditorStateContext } from '../../state/editor-context-value';
import { createInitialEditorState, editorReducer } from '../../state/editor-reducer';
import { PreviewArea } from './PreviewArea';
import { TokenPanel } from './TokenPanel';

// The export drawer calls the real download utility; mock it so the test
// can capture the project it was asked to download instead of triggering
// a browser download.
vi.mock('../../generator/download-theme', () => ({
  downloadTheme: vi.fn(),
}));

const downloadThemeMock = vi.mocked(downloadTheme);

const CUSTOM_PRIMARY = '#6750a4';

// Phase 4: the v2 top bar and preset row are functional. The harness runs
// the real editor reducer and exposes a probe (active mode, light primary)
// plus one edit button, so every assertion is on editor state and module
// calls, never on pixels.
function Harness({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(editorReducer, undefined, createInitialEditorState);
  return (
    <EditorStateContext value={state}>
      <EditorDispatchContext value={dispatch}>
        <div data-testid="probe">
          <span>mode: {state.activeMode}</span>
          <span>
            primary: {state.project.colorSchemes.light.palette?.primary?.main ?? 'none'}
          </span>
        </div>
        <button
          onClick={() =>
            dispatch({
              type: 'set-semantic-color',
              mode: 'light',
              role: 'primary',
              color: CUSTOM_PRIMARY,
            })
          }
          type="button"
        >
          Edit primary
        </button>
        {children}
      </EditorDispatchContext>
    </EditorStateContext>
  );
}

function renderWithShell(ui: ReactNode) {
  return render(<Harness>{ui}</Harness>);
}

describe('v2 top bar (Phase 4)', () => {
  // The shared test setup does not register Testing Library's automatic
  // cleanup, so unmount explicitly to keep each render isolated.
  afterEach(() => cleanup());

  // The generated CSS rules (base and state variants) that apply to
  // an element, gathered from the document's style tags filtered to
  // the element's classes: the panel suites' way of pinning shell
  // styling jsdom cannot lay out.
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
  beforeEach(() => downloadThemeMock.mockClear());

  // This test renders the whole shell (panel plus all preview cards)
  // and flips the mode twice; with the full Inputs registry (13 themed
  // cards) that legitimately exceeds the default 5s timeout under
  // parallel suite load, so it gets a larger budget.
  it('the light/dark toggle switches the active mode and the Color panel reflects it', { timeout: 20000 }, () => {
    renderWithShell(
      <>
        <TokenPanel />
        <PreviewArea />
      </>,
    );

    const toggle = screen.getByRole('switch', { name: 'Toggle preview mode' });
    expect(screen.getByText('mode: light')).toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    // Light scheme values in the Color panel; the dark divider is absent.
    // Row values are input values since task 3.7, so they are read as
    // display values, not text.
    expect(screen.queryByDisplayValue('rgba(255, 255, 255, 0.12)')).not.toBeInTheDocument();

    fireEvent.click(toggle);

    expect(screen.getByText('mode: dark')).toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    // The Color panel's segmented control follows the same state, so the
    // panel now reads the dark scheme values.
    expect(screen.getAllByDisplayValue('rgba(255, 255, 255, 0.12)').length).toBeGreaterThan(0);

    fireEvent.click(toggle);
    expect(screen.getByText('mode: light')).toBeInTheDocument();
  });

  it('undo and redo are disabled on a fresh state, then undo restores and redo reapplies an edit', { timeout: 20000 }, () => {
    renderWithShell(<PreviewArea />);

    const undo = screen.getByRole('button', { name: 'Undo' });
    const redo = screen.getByRole('button', { name: 'Redo' });
    expect(undo).toBeDisabled();
    expect(redo).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Edit primary' }));
    expect(screen.getByText(`primary: ${CUSTOM_PRIMARY}`)).toBeInTheDocument();
    expect(undo).toBeEnabled();
    expect(redo).toBeDisabled();

    fireEvent.click(undo);
    // The startup project is the Default preset (Dec 3, 2026), which
    // stores its palette, so undoing lands on MUI's primary, not none.
    expect(screen.getByText('primary: #1976d2')).toBeInTheDocument();
    expect(undo).toBeDisabled();
    expect(redo).toBeEnabled();

    fireEvent.click(redo);
    expect(screen.getByText(`primary: ${CUSTOM_PRIMARY}`)).toBeInTheDocument();
    expect(redo).toBeDisabled();
  });

  // Batch A (Karl's Dec 4, 2026 video) replaced this test's old
  // behaviour: a no-edit reset used to apply immediately, but Reset is
  // now disabled while the project is pristine, so there is nothing to
  // apply. The immediate-apply path survives for preset switches (see
  // the no-edits Black switch below).
  it('reset is disabled on a fresh, pristine project', { timeout: 20000 }, () => {
    renderWithShell(<PreviewArea />);

    expect(screen.getByRole('button', { name: 'Reset' })).toBeDisabled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('primary: #1976d2')).toBeInTheDocument();
  });

  it('the preset menu lists Default first, then Black', { timeout: 20000 }, () => {
    renderWithShell(<TokenPanel />);

    fireEvent.click(screen.getByRole('button', { name: 'Theme preset: Default' }));

    const items = screen.getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Default', 'Black']);
  });

  // The preset menu's tweakcn-style restyle (Karl, Dec 4, 2026): a
  // search field, a "Themes" section label, dot-and-name rows, the
  // selected row's check, and a paper as wide as the side panel.
  it('the preset menu searches themes by name', { timeout: 20000 }, () => {
    renderWithShell(<TokenPanel />);

    fireEvent.click(screen.getByRole('button', { name: 'Theme preset: Default' }));
    expect(screen.getByText('Themes')).toBeInTheDocument();
    const search = screen.getByLabelText('Search themes');
    expect(search).toHaveAttribute('placeholder', 'Search themes...');
    fireEvent.change(search, { target: { value: 'bla' } });
    expect(screen.getByRole('menuitem', { name: 'Black' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Default' })).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: '' } });
    expect(screen.getByRole('menuitem', { name: 'Default' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Black' })).toBeInTheDocument();
  });

  it('the preset menu search field carries the shell input states', { timeout: 20000 }, () => {
    renderWithShell(<TokenPanel />);

    fireEvent.click(screen.getByRole('button', { name: 'Theme preset: Default' }));
    const search = screen.getByLabelText('Search themes');
    const box = search.parentElement?.parentElement;
    if (!box) throw new Error('preset search field box not found');
    // The shell inputs' shared states (Karl, Dec 5, 2026): the
    // hover wash and the active border while the input holds
    // focus. This harness renders without the shell theme, so the
    // wash reads as MUI's default action.hover rgba rather than
    // the shell variable.
    const rules = rulesFor(box as HTMLElement);
    expect(rules).toContain(':hover');
    expect(rules).toMatch(/background-color:rgba\(0,\s*0,\s*0,\s*0\.04\)/);
    expect(rules).toContain(':focus-within');
    expect(rules).toContain('border:1px solid #0a0a0a');
  });

  it(
    'the preset menu marks the active preset with the selected treatment and a check',
    { timeout: 20000 },
    () => {
      renderWithShell(<TokenPanel />);

      fireEvent.click(screen.getByRole('button', { name: 'Theme preset: Default' }));
      const selected = screen.getByRole('menuitem', { name: 'Default' });
      expect(selected).toHaveClass('Mui-selected');
      // The check is the row's only icon; the dots are plain boxes.
      expect(selected.querySelector('svg')).not.toBeNull();
      const other = screen.getByRole('menuitem', { name: 'Black' });
      expect(other).not.toHaveClass('Mui-selected');
      expect(other.querySelector('svg')).toBeNull();
    },
  );

  it('the preset menu is as wide as the side panel', { timeout: 20000 }, () => {
    renderWithShell(<TokenPanel width={500} />);

    fireEvent.click(screen.getByRole('button', { name: 'Theme preset: Default' }));
    const list = screen.getByRole('menu');
    const paper = list.closest('.MuiPaper-root');
    if (!paper) throw new Error('menu paper not found');
    expect(rulesFor(paper as HTMLElement)).toContain('width:500px');
  });

  it('the preset menu opens flush with the side panel edge', { timeout: 20000 }, async () => {
    renderWithShell(<TokenPanel width={500} />);

    fireEvent.click(screen.getByRole('button', { name: 'Theme preset: Default' }));
    const list = screen.getByRole('menu');
    const paper = list.closest('.MuiPaper-root');
    if (!paper) throw new Error('menu paper not found');
    // The menu anchors to the preset header, which spans the panel,
    // so its computed position is the panel's own top-left corner.
    // Popover's default marginThreshold (16) would clamp that to
    // 16px in from the viewport edge; the menu passes 0, so the
    // inline position Popover computes reads 0px. jsdom has no
    // layout, so this inline style is the level the anchoring is
    // pinned at; the visual flush is screenshot-checked.
    await waitFor(() => expect((paper as HTMLElement).style.left).toBe('0px'));
    expect((paper as HTMLElement).style.top).toBe('0px');
  });

  it('the mode switch track fills green in both modes', { timeout: 20000 }, () => {
    renderWithShell(<PreviewArea />);

    const toggle = screen.getByRole('switch', { name: 'Toggle preview mode' });
    // MUI lightGreen A700, Karl's pick (Dec 4, 2026 for dark, Dec 8,
    // 2026 for light too): the track is green in light mode as well.
    expect(rulesFor(toggle)).toContain('background-color:#64dd17');
    fireEvent.click(toggle);
    expect(screen.getByText('mode: dark')).toBeInTheDocument();
    expect(rulesFor(toggle)).toContain('background-color:#64dd17');
    fireEvent.click(toggle);
    expect(screen.getByText('mode: light')).toBeInTheDocument();
    expect(rulesFor(toggle)).toContain('background-color:#64dd17');
  });

  it('reset with edits asks first: Cancel keeps the edits, confirming returns to the default project', { timeout: 20000 }, async () => {
    renderWithShell(<PreviewArea />);
    const reset = screen.getByRole('button', { name: 'Reset' });
    expect(reset).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Edit primary' }));
    expect(reset).toBeEnabled();

    fireEvent.click(reset);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Reset the entire theme?')).toBeInTheDocument();
    // The confirm copy names the preset being restored.
    expect(screen.getByText(/the Default preset's defaults/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 5000 });
    expect(screen.getByText(`primary: ${CUSTOM_PRIMARY}`)).toBeInTheDocument();
    expect(reset).toBeEnabled();

    fireEvent.click(reset);
    fireEvent.click(screen.getByRole('button', { name: 'Reset theme' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 5000 });
    expect(screen.getByText('primary: #1976d2')).toBeInTheDocument();
    // The reset landed back on the factory project, so Reset is
    // disabled again.
    expect(reset).toBeDisabled();
  });

  // The regression from Karl's Dec 4, 2026 video: resetting while
  // Black is active used to land on Default. It must restore Black's
  // own defaults and stay on Black.
  it('reset on Black stays on Black and restores Black values', { timeout: 20000 }, async () => {
    renderWithShell(
      <>
        <TokenPanel />
        <PreviewArea />
      </>,
    );
    const reset = screen.getByRole('button', { name: 'Reset' });

    fireEvent.click(screen.getByRole('button', { name: 'Theme preset: Default' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Black' }));
    expect(screen.getByText('primary: none')).toBeInTheDocument();
    // A preset switch lands on a pristine project: Reset disabled.
    expect(reset).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Edit primary' }));
    expect(screen.getByText(`primary: ${CUSTOM_PRIMARY}`)).toBeInTheDocument();
    expect(reset).toBeEnabled();

    fireEvent.click(reset);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/the Black preset's defaults/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset theme' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 5000 });

    // Black's values are back (no stored primary; the baseline's
    // #171717 is what the preview resolves) and the session is still
    // on Black, with Reset disabled on the restored factory project.
    expect(screen.getByText('primary: none')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Theme preset: Black' })).toBeInTheDocument();
    expect(reset).toBeDisabled();
  });

  it('choosing the Black preset with no edits loads the Black project without asking', { timeout: 20000 }, () => {
    renderWithShell(<TokenPanel />);

    fireEvent.click(screen.getByRole('button', { name: 'Theme preset: Default' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Black' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('primary: none')).toBeInTheDocument();
  });

  it('choosing the Black preset with edits asks, and confirming loads the Black project', { timeout: 20000 }, async () => {
    renderWithShell(<TokenPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit primary' }));
    expect(screen.getByText(`primary: ${CUSTOM_PRIMARY}`)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Theme preset: Default' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Black' }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset theme' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('primary: none')).toBeInTheDocument();
  });

  it('choosing the Default preset loads the MUI default project and relabels the row', { timeout: 20000 }, async () => {
    renderWithShell(<TokenPanel />);

    // The startup preset is Default since Dec 3, 2026, so the test walks
    // to Black first and back, exercising the relabel both ways.
    fireEvent.click(screen.getByRole('button', { name: 'Theme preset: Default' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Black' }));
    expect(screen.getByText('primary: none')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Theme preset: Black' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Default' }));
    // The Black load committed one history entry, so the switch back
    // counts as edits to lose and goes through the dirty confirm.
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset theme' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    // The MUI Default preset stores its palette, so the probe reads
    // MUI's primary rather than the Black project's sparse none.
    expect(screen.getByText('primary: #1976d2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Theme preset: Default' })).toBeInTheDocument();
  });

  it('export opens the code drawer on the current project and downloads theme.tsx from it', { timeout: 20000 }, () => {
    renderWithShell(<PreviewArea />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit primary' }));

    fireEvent.click(screen.getByRole('button', { name: 'Export' }));

    // The drawer renders the generated theme.tsx for the current project,
    // including the custom primary set through the reducer above.
    const code = document.querySelector('pre');
    expect(code?.textContent).toContain(CUSTOM_PRIMARY);

    fireEvent.click(screen.getByRole('button', { name: 'Download theme.tsx' }));
    expect(downloadThemeMock).toHaveBeenCalledTimes(1);
    const exportedProject = downloadThemeMock.mock.calls[0][0];
    expect(exportedProject.colorSchemes.light.palette?.primary?.main).toBe(CUSTOM_PRIMARY);
    expect(emitThemeTsx(exportedProject)).toContain(CUSTOM_PRIMARY);
  });

  // Karl, Dec 5, 2026: the history controls read #0a0a0a while
  // enabled (they rendered grey before) and keep the greyed
  // rendering while disabled. Pinned at the generated-CSS level,
  // the switch track's pattern: the ink present in a control's
  // rules exactly while that control is enabled.
  it('undo, redo, and reset read #0a0a0a while enabled and not while disabled', { timeout: 20000 }, () => {
    renderWithShell(<PreviewArea />);

    const undo = screen.getByRole('button', { name: 'Undo' });
    const redo = screen.getByRole('button', { name: 'Redo' });
    const reset = screen.getByRole('button', { name: 'Reset' });
    expect(undo).toBeDisabled();
    expect(redo).toBeDisabled();
    expect(reset).toBeDisabled();
    expect(rulesFor(undo)).not.toContain('#0a0a0a');
    expect(rulesFor(redo)).not.toContain('#0a0a0a');
    expect(rulesFor(reset)).not.toContain('#0a0a0a');

    fireEvent.click(screen.getByRole('button', { name: 'Edit primary' }));
    expect(undo).not.toBeDisabled();
    expect(reset).not.toBeDisabled();
    expect(rulesFor(undo)).toContain('color:#0a0a0a');
    expect(rulesFor(reset)).toContain('color:#0a0a0a');
    expect(redo).toBeDisabled();
    expect(rulesFor(redo)).not.toContain('#0a0a0a');

    fireEvent.click(undo);
    expect(redo).not.toBeDisabled();
    expect(rulesFor(redo)).toContain('color:#0a0a0a');
    expect(undo).toBeDisabled();
    expect(reset).toBeDisabled();
    expect(rulesFor(undo)).not.toContain('#0a0a0a');
    expect(rulesFor(reset)).not.toContain('#0a0a0a');
  });

  // Karl, Dec 5, 2026: Undo and Redo gain hover tooltips, above
  // the button per the shell convention (item 33). The buttons are
  // disabled in this fresh state; the tooltip wraps a span, so the
  // hover still opens it, which is what the mouseOver here proves.
  it('undo and redo carry tooltips that open above the buttons', { timeout: 20000 }, async () => {
    renderWithShell(<PreviewArea />);

    const undo = screen.getByRole('button', { name: 'Undo' });
    fireEvent.mouseOver(undo);
    const undoTip = await screen.findByRole('tooltip', { name: 'Undo' });
    expect(undoTip).toHaveTextContent('Undo');
    expect(undoTip.getAttribute('data-popper-placement')).toBe('top');

    const redo = screen.getByRole('button', { name: 'Redo' });
    fireEvent.mouseOver(redo);
    const redoTip = await screen.findByRole('tooltip', { name: 'Redo' });
    expect(redoTip).toHaveTextContent('Redo');
    expect(redoTip.getAttribute('data-popper-placement')).toBe('top');
  });
});
