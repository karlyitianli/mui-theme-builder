import { useReducer, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EditorDispatchContext, EditorStateContext } from '../../state/editor-context-value';
import { createInitialEditorState, editorReducer } from '../../state/editor-reducer';
import type { EditorState } from '../../state/editor-state.types';
import { PreviewArea } from './PreviewArea';

// Phase 3: the preview area renders the component registry as pure
// preview cards under collapsible category headers, the search box
// filters by name, and the Templates tab carries the template picker
// (task 2.6; the stubs it replaced were removed by task 2.5).
function renderPreviewArea(state?: EditorState) {
  const initialState = state ?? createInitialEditorState();
  return render(
    <EditorStateContext value={initialState}>
      <EditorDispatchContext value={() => undefined}>
        <PreviewArea />
      </EditorDispatchContext>
    </EditorStateContext>,
  );
}

function documentStyles(): string {
  return Array.from(document.querySelectorAll('style'))
    .map((element) => element.textContent ?? '')
    .join('\n');
}

describe('PreviewArea (Phase 3)', () => {
  // The shared test setup does not register Testing Library's automatic
  // cleanup, so unmount explicitly to keep each render isolated.
  afterEach(() => cleanup());

  it('renders the registry cards under the Inputs category, with no Edit buttons', { timeout: 20000 }, () => {
    renderPreviewArea();
    expect(screen.getByText('Inputs')).toBeInTheDocument();
    // Every Inputs card header, in the registry's alphabetical order.
    for (const name of [
      'Autocomplete',
      'Button Group',
      'Checkbox',
      'Floating Action Button',
      'Radio Group',
      'Rating',
      'Select',
      'Slider',
      'Switch',
      'Text Field',
      'Toggle Button',
    ]) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
    // The Button card header plus its three variant buttons.
    expect(screen.getAllByText('Button')).toHaveLength(4);
    expect(screen.getAllByRole('button', { name: 'Button' })).toHaveLength(3);
    // The Autocomplete and Text Field cards both carry the placeholder.
    expect(screen.getAllByPlaceholderText('Placeholder')).toHaveLength(2);
    expect(screen.getByText('Option 1')).toBeInTheDocument();
    // Cards are pure preview: no Edit buttons anywhere.
    expect(screen.queryByText('Edit')).not.toBeInTheDocument();
  });

  it('filters the cards by name through the search box', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.change(screen.getByPlaceholderText('Search'), {
      target: { value: 'text' },
    });
    expect(screen.getByText('Text Field')).toBeInTheDocument();
    expect(screen.queryByText('Select')).not.toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: 'Button' })).toHaveLength(0);
  });

  it('shows the empty line when no component matches the search', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.change(screen.getByPlaceholderText('Search'), {
      target: { value: 'zzzz-not-a-component' },
    });
    expect(screen.getByText('No components match')).toBeInTheDocument();
    expect(screen.queryByText('Text Field')).not.toBeInTheDocument();
  });

  it('collapses and expands a category section from its header', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.click(screen.getByText('Inputs'));
    expect(screen.queryByText('Text Field')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Inputs'));
    expect(screen.getByText('Text Field')).toBeInTheDocument();
  });

  it('shows the template picker with Dashboard selected by default and the dashboard rendered beneath it', { timeout: 30000 }, async () => {
    renderPreviewArea();
    fireEvent.click(screen.getByText('Templates'));
    // Dashboard is the default selection in the typeahead picker, and
    // the ported template (task 2.3) renders beneath the picker; its
    // side menu plan card is the marker these picker tests read.
    // The entry is lazy (task 9.1), so the marker arrives after the
    // chunk loads. The findBy budget is 15s: the item 41 lesson was
    // 10s, and the first full gate run timed out a 10s marketing
    // await under load while the file passed in isolation, so the
    // budget carries that extra headroom.
    expect(screen.getByRole('combobox', { name: 'Template' })).toHaveValue(
      'Dashboard',
    );
    await screen.findByText('Plan about to expire', {}, { timeout: 15_000 });
    // The stub cards are gone (task 2.5): no "Not built yet" copy and
    // none of the other stub titles as cards. (The picker lists the
    // templates only inside its dropdown options, checked below.)
    expect(screen.queryByText('Not built yet')).not.toBeInTheDocument();
    expect(screen.queryByText('Sign up')).not.toBeInTheDocument();
    expect(screen.queryByText('Marketing')).not.toBeInTheDocument();
    expect(screen.queryByText('Checkout')).not.toBeInTheDocument();
    expect(screen.queryByText('Text Field')).not.toBeInTheDocument();
  });

  it('lists all eight free templates in mui.com order in the picker, the unbuilt six disabled as coming soon', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.click(screen.getByText('Templates'));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Template' }));
    const options = screen.getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      'Dashboard',
      'Marketing page',
      'Checkout [coming soon]',
      'Sign-in [coming soon]',
      'Sign-in side [coming soon]',
      'Sign-up [coming soon]',
      'Blog [coming soon]',
      'CRUD dashboard [coming soon]',
    ]);
    // Dashboard and Marketing page are built and selectable; the
    // other six stay disabled until their ports land.
    expect(options[0]).not.toHaveAttribute('aria-disabled', 'true');
    expect(options[1]).not.toHaveAttribute('aria-disabled', 'true');
    for (const option of options.slice(2)) {
      expect(option).toHaveAttribute('aria-disabled', 'true');
    }
  });

  it('selects Marketing page from the picker and renders it beneath, Dashboard gone', { timeout: 30000 }, async () => {
    renderPreviewArea();
    fireEvent.click(screen.getByText('Templates'));
    const input = screen.getByRole('combobox', { name: 'Template' });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'market' } });
    const option = screen.getByRole('option', { name: 'Marketing page' });
    expect(option).not.toHaveAttribute('aria-disabled', 'true');
    // Commit it with the keyboard, the path the picker's existing
    // tests use: ArrowDown highlights the single filtered option
    // and Enter selects it.
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input).toHaveValue('Marketing page');
    // The entry is lazy (task 9.1): the 15s findBy budget is the
    // item 41 lesson plus headroom, the first full gate run timed
    // out this await at 10s under load while the file passed in
    // isolation.
    await screen.findByText(
      'Trusted by the best companies',
      {},
      { timeout: 15_000 },
    );
    expect(screen.queryByText('Plan about to expire')).not.toBeInTheDocument();
  });

  it('filters the template list as the user types in the picker', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.click(screen.getByText('Templates'));
    const input = screen.getByRole('combobox', { name: 'Template' });
    // A real user clicks into the field before typing; without focus
    // the controlled field restores the selected name instead of
    // taking the typed text.
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'sign' } });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Sign-in [coming soon]',
      'Sign-in side [coming soon]',
      'Sign-up [coming soon]',
    ]);
    fireEvent.change(input, { target: { value: 'blog' } });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Blog [coming soon]',
    ]);
    fireEvent.change(input, { target: { value: 'dash' } });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Dashboard',
      'CRUD dashboard [coming soon]',
    ]);
  });

  it('cannot select a coming soon template, and blurring restores the selected name', { timeout: 30000 }, async () => {
    renderPreviewArea();
    fireEvent.click(screen.getByText('Templates'));
    // The Dashboard entry is lazy (task 9.1): wait for its chunk
    // before reading its content, with the 15s findBy budget from
    // the item 41 lesson plus the headroom the first gate run
    // showed it needs under load.
    await screen.findByText('Plan about to expire', {}, { timeout: 15_000 });
    const input = screen.getByRole('combobox', { name: 'Template' });
    // Filter down to a single coming soon option and try to commit
    // it with the keyboard: MUI's Enter handling refuses a disabled
    // option, so Dashboard stays selected and its dashboard stays
    // rendered. (The mouse path is closed by styling instead: MUI
    // gives disabled options pointer-events: none, asserted below,
    // because a synthetic click in jsdom bypasses that CSS.)
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'blog' } });
    const blogOption = screen.getByRole('option', { name: 'Blog [coming soon]' });
    expect(blogOption).toHaveAttribute('aria-disabled', 'true');
    expect(documentStyles()).toMatch(
      /\.MuiAutocomplete-option\[aria-disabled="true"\]\{[^}]*pointer-events: ?none/,
    );
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByText('Plan about to expire')).toBeInTheDocument();
    // Typed text is not a value either (the picker is not freeSolo):
    // blurring with unmatched text restores the selected name.
    fireEvent.change(input, { target: { value: 'not a template' } });
    fireEvent.blur(input);
    expect(input).toHaveValue('Dashboard');
    expect(screen.getByText('Plan about to expire')).toBeInTheDocument();
  });

  it('shows the Phosphor caret as the picker popup icon, not the MUI arrow', { timeout: 20000 }, () => {
    const { container } = renderPreviewArea();
    fireEvent.click(screen.getByText('Templates'));
    const indicator = container.querySelector('.MuiAutocomplete-popupIndicator');
    expect(indicator).not.toBeNull();
    const svg = indicator?.querySelector('svg');
    // The Phosphor glyph: a 256-unit viewBox at the pinned 18px size
    // (dropdown-icon.tsx), where MUI's native arrow is a 24-unit one.
    expect(svg?.getAttribute('viewBox')).toBe('0 0 256 256');
    expect(svg?.getAttribute('width')).toBe('18');
    const picker = container.querySelector('.MuiAutocomplete-root');
    expect(picker?.querySelector('svg[viewBox="0 0 24 24"]')).toBeNull();
  });
});

describe('PreviewArea Data Display section', () => {
  afterEach(() => cleanup());

  it('renders the Data Display cards in a section after Inputs', { timeout: 20000 }, () => {
    renderPreviewArea();
    const inputsHeader = screen.getByText('Inputs');
    const dataDisplayHeader = screen.getByText('Data Display');
    expect(
      inputsHeader.compareDocumentPosition(dataDisplayHeader) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    for (const name of [
      'Avatar',
      'Badge',
      'Chip',
      'Divider',
      'List',
      'Table',
      'Tooltip',
    ]) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
  });

  it('filters across both categories through the search box', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.change(screen.getByPlaceholderText('Search'), {
      target: { value: 'chip' },
    });
    expect(screen.getByText('Chip')).toBeInTheDocument();
    expect(screen.getByText('Data Display')).toBeInTheDocument();
    // No Inputs entry matches, so the Inputs section drops out.
    expect(screen.queryByText('Inputs')).not.toBeInTheDocument();
    expect(screen.queryByText('Text Field')).not.toBeInTheDocument();
  });

  it('collapses and expands the Data Display section from its header', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.click(screen.getByText('Data Display'));
    expect(screen.queryByText('Chip')).not.toBeInTheDocument();
    expect(screen.getByText('Text Field')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Data Display'));
    expect(screen.getByText('Chip')).toBeInTheDocument();
  });
});

describe('PreviewArea Feedback section', () => {
  afterEach(() => cleanup());

  it('renders the Feedback cards in a section after Data Display', { timeout: 20000 }, () => {
    renderPreviewArea();
    const dataDisplayHeader = screen.getByText('Data Display');
    const feedbackHeader = screen.getByText('Feedback');
    expect(
      dataDisplayHeader.compareDocumentPosition(feedbackHeader) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    for (const name of [
      'Alert',
      'Backdrop',
      'Dialog',
      'Progress',
      'Skeleton',
      'Snackbar',
    ]) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
  });

  it('filters across all three categories through the search box', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.change(screen.getByPlaceholderText('Search'), {
      target: { value: 'alert' },
    });
    expect(screen.getByText('Alert')).toBeInTheDocument();
    expect(screen.getByText('Feedback')).toBeInTheDocument();
    // No Inputs or Data Display entry matches, so both sections drop out.
    expect(screen.queryByText('Inputs')).not.toBeInTheDocument();
    expect(screen.queryByText('Data Display')).not.toBeInTheDocument();
    expect(screen.queryByText('Text Field')).not.toBeInTheDocument();
    expect(screen.queryByText('Chip')).not.toBeInTheDocument();
  });

  it('collapses and expands the Feedback section from its header', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.click(screen.getByText('Feedback'));
    expect(screen.queryByText('Alert')).not.toBeInTheDocument();
    expect(screen.getByText('Chip')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Feedback'));
    expect(screen.getByText('Alert')).toBeInTheDocument();
  });
});

describe('PreviewArea Surfaces section', () => {
  afterEach(() => cleanup());

  it('renders the Surfaces cards in a section after Feedback', { timeout: 20000 }, () => {
    renderPreviewArea();
    const feedbackHeader = screen.getByText('Feedback');
    const surfacesHeader = screen.getByText('Surfaces');
    expect(
      feedbackHeader.compareDocumentPosition(surfacesHeader) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    for (const name of ['Accordion', 'App Bar', 'Card']) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
  });

  it('filters across all four categories through the search box', { timeout: 20000 }, () => {
    renderPreviewArea();
    // The probe used to be 'paper' for the Paper card; Karl removed
    // that card, so 'card' (the Surfaces Card) is the probe now.
    fireEvent.change(screen.getByPlaceholderText('Search'), {
      target: { value: 'card' },
    });
    expect(screen.getByText('Card')).toBeInTheDocument();
    expect(screen.getByText('Surfaces')).toBeInTheDocument();
    // No Inputs, Data Display, or Feedback entry matches, so those
    // sections drop out.
    expect(screen.queryByText('Inputs')).not.toBeInTheDocument();
    expect(screen.queryByText('Data Display')).not.toBeInTheDocument();
    expect(screen.queryByText('Feedback')).not.toBeInTheDocument();
    expect(screen.queryByText('Text Field')).not.toBeInTheDocument();
    expect(screen.queryByText('Alert')).not.toBeInTheDocument();
  });

  it('collapses and expands the Surfaces section from its header', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.click(screen.getByText('Surfaces'));
    expect(screen.queryByText('Card')).not.toBeInTheDocument();
    expect(screen.getByText('Alert')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Surfaces'));
    expect(screen.getByText('Card')).toBeInTheDocument();
  });
});

describe('PreviewArea Navigation section', () => {
  afterEach(() => cleanup());

  it('renders the Navigation cards in a section after Surfaces', { timeout: 20000 }, () => {
    renderPreviewArea();
    const surfacesHeader = screen.getByText('Surfaces');
    const navigationHeader = screen.getByText('Navigation');
    expect(
      surfacesHeader.compareDocumentPosition(navigationHeader) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    for (const name of [
      'Bottom Navigation',
      'Breadcrumbs',
      'Drawer',
      'Menu',
      'Pagination',
      'Speed Dial',
      'Stepper',
      'Tabs',
    ]) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
    // The Link card header plus the demo's four links all carry the
    // text "Link".
    expect(screen.getAllByText('Link')).toHaveLength(5);
  });

  it('filters across all eight categories through the search box', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.change(screen.getByPlaceholderText('Search'), {
      target: { value: 'pagination' },
    });
    expect(screen.getByText('Pagination')).toBeInTheDocument();
    expect(screen.getByText('Navigation')).toBeInTheDocument();
    // No Inputs, Data Display, Feedback, Surfaces, Layout, Utils,
    // or MUI X entry matches, so those sections drop out.
    expect(screen.queryByText('Inputs')).not.toBeInTheDocument();
    expect(screen.queryByText('Data Display')).not.toBeInTheDocument();
    expect(screen.queryByText('Feedback')).not.toBeInTheDocument();
    expect(screen.queryByText('Surfaces')).not.toBeInTheDocument();
    expect(screen.queryByText('Layout')).not.toBeInTheDocument();
    expect(screen.queryByText('Utils')).not.toBeInTheDocument();
    expect(screen.queryByText('MUI X')).not.toBeInTheDocument();
    expect(screen.queryByText('Text Field')).not.toBeInTheDocument();
    expect(screen.queryByText('Card')).not.toBeInTheDocument();
  });

  it('collapses and expands the Navigation section from its header', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.click(screen.getByText('Navigation'));
    expect(screen.queryByText('Pagination')).not.toBeInTheDocument();
    expect(screen.getByText('Card')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Navigation'));
    expect(screen.getByText('Pagination')).toBeInTheDocument();
  });
});

describe('PreviewArea Layout section', () => {
  afterEach(() => cleanup());

  it('renders the Layout cards in a section after Navigation', { timeout: 20000 }, () => {
    renderPreviewArea();
    const navigationHeader = screen.getByText('Navigation');
    const layoutHeader = screen.getByText('Layout');
    expect(
      navigationHeader.compareDocumentPosition(layoutHeader) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    for (const name of ['Box', 'Container', 'Grid', 'Stack']) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
  });

  it('collapses and expands the Layout section from its header', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.click(screen.getByText('Layout'));
    expect(screen.queryByText('Grid')).not.toBeInTheDocument();
    expect(screen.getByText('Pagination')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Layout'));
    expect(screen.getByText('Grid')).toBeInTheDocument();
  });
});

describe('PreviewArea Utils section', () => {
  afterEach(() => cleanup());

  it('renders the Utils cards in a section after Layout', { timeout: 20000 }, () => {
    renderPreviewArea();
    const layoutHeader = screen.getByText('Layout');
    const utilsHeader = screen.getByText('Utils');
    expect(
      layoutHeader.compareDocumentPosition(utilsHeader) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    for (const name of [
      'Click-Away Listener',
      'Modal',
      'Popover',
      'Popper',
      'Portal',
      'Textarea Autosize',
      'useMediaQuery',
      'useScrollTrigger',
    ]) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
  });

  it('collapses and expands the Utils section from its header', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.click(screen.getByText('Utils'));
    expect(screen.queryByText('useMediaQuery')).not.toBeInTheDocument();
    expect(screen.getByText('Grid')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Utils'));
    expect(screen.getByText('useMediaQuery')).toBeInTheDocument();
  });
});

describe('PreviewArea MUI X section', () => {
  afterEach(() => cleanup());

  it('renders the MUI X section after Utils with a badge count of 1', { timeout: 20000 }, () => {
    renderPreviewArea();
    const utilsHeader = screen.getByText('Utils');
    const muiXHeader = screen.getByText('MUI X');
    expect(
      utilsHeader.compareDocumentPosition(muiXHeader) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(muiXHeader.parentElement?.textContent).toContain('1');
  });

  it('starts collapsed, so the Data Grid chunk is not loaded', { timeout: 20000 }, () => {
    renderPreviewArea();
    expect(screen.getByText('MUI X')).toBeInTheDocument();
    expect(screen.queryByText('Data Grid')).not.toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  });

  it(
    'expands from its header and loads the Data Grid card',
    { timeout: 20000 },
    async () => {
      renderPreviewArea();
      fireEvent.click(screen.getByText('MUI X'));
      await screen.findByRole('grid', {}, { timeout: 10000 });
      expect(screen.getByText('Data Grid')).toBeInTheDocument();
      expect(
        screen.getByRole('columnheader', { name: 'Name' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'MUI documentation for Data Grid' }),
      ).toHaveAttribute('href', 'https://mui.com/x/react-data-grid/');
    },
  );

  it('collapses again from its header, hiding the card', { timeout: 20000 }, async () => {
    renderPreviewArea();
    fireEvent.click(screen.getByText('MUI X'));
    await screen.findByRole('grid', {}, { timeout: 10000 });
    fireEvent.click(screen.getByText('MUI X'));
    expect(screen.queryByText('Data Grid')).not.toBeInTheDocument();
  });

  it('surfaces the section through search, still collapsed', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.change(screen.getByPlaceholderText('Search'), {
      target: { value: 'data grid' },
    });
    expect(screen.getByText('MUI X')).toBeInTheDocument();
    expect(screen.getByText('MUI X').parentElement?.textContent).toContain('1');
    // The collapsed-section contract, shared with every section:
    // the header and badge show, the card stays hidden until the
    // section is expanded.
    expect(screen.queryByText('Data Grid')).not.toBeInTheDocument();
  });
});

describe('PreviewArea section counts and docs links (tasks 3.1 and 3.2)', () => {
  afterEach(() => cleanup());

  it('shows a badge count of the components in each section header', { timeout: 20000 }, () => {
    renderPreviewArea();
    const counts: Array<[string, string]> = [
      ['Inputs', '12'],
      ['Data Display', '7'],
      ['Feedback', '6'],
      ['Surfaces', '3'],
      ['Navigation', '9'],
      ['Layout', '4'],
      ['Utils', '8'],
      ['MUI X', '1'],
    ];
    for (const [category, count] of counts) {
      const header = screen.getByText(category).parentElement;
      expect(header?.textContent).toContain(count);
    }
  });

  it('renders the count as an inline badge pill immediately after the section title', { timeout: 20000 }, () => {
    renderPreviewArea();
    // The Nov 26, 2026 restyle with Karl's placement correction: the
    // count keeps the notification-badge look but sits inline right
    // after the category name, where the original 3.1 pill sat, not
    // anchored over the title's corner like a notification badge.
    const title = screen.getByText('Inputs');
    expect(title.closest('.MuiBadge-root')).toBeNull();
    const pill = title.nextElementSibling;
    expect(pill?.textContent).toBe('12');
  });

  it('counts the filtered cards while searching', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.change(screen.getByPlaceholderText('Search'), {
      target: { value: 'chip' },
    });
    const header = screen.getByText('Data Display').parentElement;
    expect(header?.textContent).toContain('1');
  });

  it('links each card header to the component\u2019s MUI documentation', { timeout: 20000 }, () => {
    renderPreviewArea();
    const buttonDocs = screen.getByRole('link', {
      name: 'MUI documentation for Button',
    });
    expect(buttonDocs).toHaveAttribute(
      'href',
      'https://mui.com/material-ui/react-button/',
    );
    expect(buttonDocs).toHaveAttribute('target', '_blank');
    // The one slug that does not follow the entry id.
    expect(
      screen.getByRole('link', { name: 'MUI documentation for Radio Group' }),
    ).toHaveAttribute('href', 'https://mui.com/material-ui/react-radio-button/');
    expect(
      screen.getByRole('link', { name: 'MUI documentation for Popover' }),
    ).toHaveAttribute('href', 'https://mui.com/material-ui/react-popover/');
    // useScrollTrigger is documented on the App Bar page, so its
    // Docs link repeats that entry's URL.
    expect(
      screen.getByRole('link', { name: 'MUI documentation for useScrollTrigger' }),
    ).toHaveAttribute('href', 'https://mui.com/material-ui/react-app-bar/');
  });

  it('shows no docs links on the Templates tab', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.click(screen.getByText('Templates'));
    expect(
      screen.queryByRole('link', { name: /MUI documentation/ }),
    ).not.toBeInTheDocument();
  });
});

describe('PreviewArea theme reflection (Phase 3 integration)', () => {
  afterEach(() => cleanup());

  function ReducerHarness({ children }: { children: ReactNode }) {
    const [state, dispatch] = useReducer(
      editorReducer,
      undefined,
      createInitialEditorState,
    );
    return (
      <EditorStateContext value={state}>
        <EditorDispatchContext value={dispatch}>
          <button
            onClick={() =>
              dispatch({
                type: 'set-semantic-color',
                mode: 'light',
                role: 'primary',
                color: '#6750a4',
              })
            }
            type="button"
          >
            Make primary purple
          </button>
          {children}
        </EditorDispatchContext>
      </EditorStateContext>
    );
  }

  it('changing the primary color through the reducer changes the preview theme the Button card renders under', { timeout: 20000 }, () => {
    render(
      <ReducerHarness>
        <PreviewArea />
      </ReducerHarness>,
    );

    // The Button card renders under the default primary (#171717); the
    // new color is nowhere in the generated preview styles yet.
    expect(screen.getAllByRole('button', { name: 'Button' })).toHaveLength(3);
    expect(documentStyles()).not.toContain('#6750a4');

    fireEvent.click(screen.getByRole('button', { name: 'Make primary purple' }));

    // The preview theme is rebuilt from the updated project, and its
    // generated styles now carry the new primary color.
    expect(documentStyles()).toContain('#6750a4');
    expect(screen.getAllByRole('button', { name: 'Button' })).toHaveLength(3);
  });
});

describe('PreviewArea deferred sections (task 9.4)', () => {
  // A controllable IntersectionObserver and a capturing
  // requestIdleCallback, installed only for these tests. Without
  // them the preview mounts every section up front, which is the
  // pre-9.4 behaviour the other tests in this file pin.
  type IntersectionCallback = (
    entries: IntersectionObserverEntry[],
    observer: IntersectionObserver,
  ) => void;

  const observedTargets = new Map<Element, IntersectionCallback>();
  const idleQueue: Array<(deadline: IdleDeadline) => void> = [];

  class MockIntersectionObserver implements IntersectionObserver {
    readonly root: Element | Document | null = null;
    readonly rootMargin: string = '';
    readonly scrollMargin: string = '';
    readonly thresholds: readonly number[] = [];
    private readonly callback: IntersectionCallback;

    constructor(callback: IntersectionCallback) {
      this.callback = callback;
    }

    observe(target: Element): void {
      observedTargets.set(target, this.callback);
    }

    unobserve(target: Element): void {
      observedTargets.delete(target);
    }

    disconnect(): void {
      for (const [target, callback] of observedTargets) {
        if (callback === this.callback) observedTargets.delete(target);
      }
    }

    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }

  function installDeferredMocks() {
    (globalThis as unknown as { IntersectionObserver: typeof IntersectionObserver }).IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;
    (globalThis as unknown as { requestIdleCallback: typeof requestIdleCallback }).requestIdleCallback = (
      callback: (deadline: IdleDeadline) => void,
    ) => {
      idleQueue.push(callback);
      return idleQueue.length;
    };
    (globalThis as unknown as { cancelIdleCallback: typeof cancelIdleCallback }).cancelIdleCallback =
      () => {};
  }

  function removeDeferredMocks() {
    delete (globalThis as unknown as { IntersectionObserver?: unknown }).IntersectionObserver;
    delete (globalThis as unknown as { requestIdleCallback?: unknown }).requestIdleCallback;
    delete (globalThis as unknown as { cancelIdleCallback?: unknown }).cancelIdleCallback;
    observedTargets.clear();
    idleQueue.length = 0;
  }

  // Fires the stored intersection callback for the observed header
  // whose text contains the category name, as if it scrolled into
  // view.
  function triggerInView(category: string) {
    for (const [target, callback] of observedTargets) {
      if (target.textContent?.includes(category)) {
        act(() => {
          callback(
            [{ isIntersecting: true, target } as IntersectionObserverEntry],
            new MockIntersectionObserver(callback),
          );
        });
        return;
      }
    }
    throw new Error(`no observed header containing ${category}`);
  }

  // Runs the next queued idle callback, as if the browser went idle.
  function runNextIdle() {
    const callback = idleQueue.shift();
    if (callback === undefined) throw new Error('no idle callback queued');
    act(() => {
      callback({ didTimeout: false, timeRemaining: () => 50 });
    });
  }

  beforeEach(() => installDeferredMocks());
  afterEach(() => {
    cleanup();
    removeDeferredMocks();
  });

  it('mounts only the first section at first paint, the rest show header and badge only', { timeout: 20000 }, () => {
    renderPreviewArea();
    // Inputs is the first section, so its cards mount up front.
    expect(screen.getByText('Text Field')).toBeInTheDocument();
    expect(document.querySelectorAll('.MuiCard-root')).toHaveLength(12);
    // Every other section shows its header and badge, but no cards.
    for (const [category, count] of [
      ['Data Display', '7'],
      ['Feedback', '6'],
      ['Surfaces', '3'],
      ['Navigation', '9'],
      ['Layout', '4'],
      ['Utils', '8'],
      ['MUI X', '1'],
    ] as const) {
      const header = screen.getByText(category);
      expect(header.parentElement?.textContent).toContain(count);
    }
    expect(screen.queryByText('Avatar')).not.toBeInTheDocument();
    expect(screen.queryByText('Alert')).not.toBeInTheDocument();
    expect(screen.queryByText('Data Grid')).not.toBeInTheDocument();
  });

  it('mounts a section when its header scrolls into view', { timeout: 20000 }, () => {
    renderPreviewArea();
    expect(screen.queryByText('Avatar')).not.toBeInTheDocument();
    triggerInView('Data Display');
    expect(screen.getByText('Avatar')).toBeInTheDocument();
    expect(screen.getByText('Badge')).toBeInTheDocument();
    // Sections that have not scrolled into view stay deferred.
    expect(screen.queryByText('Alert')).not.toBeInTheDocument();
    expect(screen.queryByText('Data Grid')).not.toBeInTheDocument();
  });

  it('mounts a collapsed section immediately on expand', { timeout: 20000 }, () => {
    renderPreviewArea();
    expect(screen.queryByText('Avatar')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Data Display'));
    expect(screen.getByText('Avatar')).toBeInTheDocument();
    expect(screen.getByText('Chip')).toBeInTheDocument();
  });

  it('does not re-expand a user-collapsed section when it scrolls back into view', { timeout: 20000 }, () => {
    renderPreviewArea();
    // Expand by click, then collapse again by click.
    fireEvent.click(screen.getByText('Data Display'));
    expect(screen.getByText('Avatar')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Data Display'));
    expect(screen.queryByText('Avatar')).not.toBeInTheDocument();
    // Scrolling it back into view must not re-expand it: the
    // section was already mounted, so the in-view trigger is a
    // no-op and the user's collapse stands.
    triggerInView('Data Display');
    expect(screen.queryByText('Avatar')).not.toBeInTheDocument();
    expect(screen.getByText('Data Display')).toBeInTheDocument();
  });

  it('mounts the next deferred section on idle, in registry order, skipping MUI X', { timeout: 20000 }, () => {
    renderPreviewArea();
    // One idle callback mounts the next section in registry order.
    runNextIdle();
    expect(screen.getByText('Avatar')).toBeInTheDocument();
    expect(screen.queryByText('Alert')).not.toBeInTheDocument();
    runNextIdle();
    expect(screen.getByText('Alert')).toBeInTheDocument();
    expect(screen.queryByText('Accordion')).not.toBeInTheDocument();
    // Draining the queue mounts the rest, except MUI X, whose
    // lazy chunk still loads only on first open.
    let guard = 0;
    while (idleQueue.length > 0 && guard < 20) {
      runNextIdle();
      guard += 1;
    }
    expect(screen.getByText('Accordion')).toBeInTheDocument();
    expect(screen.getByText('Pagination')).toBeInTheDocument();
    expect(screen.getByText('Grid')).toBeInTheDocument();
    expect(screen.getByText('useMediaQuery')).toBeInTheDocument();
    expect(screen.getByText('MUI X')).toBeInTheDocument();
    expect(screen.queryByText('Data Grid')).not.toBeInTheDocument();
  });

  it('search still surfaces a collapsed section header and badge, cards hidden until expanded', { timeout: 20000 }, () => {
    renderPreviewArea();
    fireEvent.change(screen.getByPlaceholderText('Search'), {
      target: { value: 'chip' },
    });
    expect(screen.getByText('Data Display')).toBeInTheDocument();
    expect(screen.getByText('Data Display').parentElement?.textContent).toContain('1');
    expect(screen.queryByText('Chip')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Data Display'));
    expect(screen.getByText('Chip')).toBeInTheDocument();
  });

  it('search surfaces the MUI X section, still collapsed, until expanded', { timeout: 20000 }, async () => {
    renderPreviewArea();
    fireEvent.change(screen.getByPlaceholderText('Search'), {
      target: { value: 'data grid' },
    });
    expect(screen.getByText('MUI X')).toBeInTheDocument();
    expect(screen.getByText('MUI X').parentElement?.textContent).toContain('1');
    expect(screen.queryByText('Data Grid')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('MUI X'));
    await screen.findByRole('grid', {}, { timeout: 10_000 });
    expect(screen.getByText('Data Grid')).toBeInTheDocument();
  });

  it('absorbs the header click the scroll pre-empted, so the section stays open', { timeout: 20000 }, () => {
    renderPreviewArea();
    // Scrolling the section into view expands it.
    triggerInView('Data Display');
    expect(screen.getByText('Avatar')).toBeInTheDocument();
    // The click that follows the scroll is the expand click the
    // scroll pre-empted: it must not collapse the section.
    fireEvent.click(screen.getByText('Data Display'));
    expect(screen.getByText('Avatar')).toBeInTheDocument();
    // The next click toggles normally and collapses it.
    fireEvent.click(screen.getByText('Data Display'));
    expect(screen.queryByText('Avatar')).not.toBeInTheDocument();
  });
});
