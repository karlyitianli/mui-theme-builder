import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { ThemeProject } from '../../domain/project';
import { EditorDispatchContext, EditorStateContext } from '../../state/editor-context-value';
import { createInitialEditorState } from '../../state/editor-reducer';
import type { EditorState } from '../../state/editor-state.types';
import { defaultProjectFixture } from '../../fixtures/theme-project.fixtures';
import { PreviewArea } from './PreviewArea';

// The card half of Karl's insulation rule (Nov 25, 2026, as
// redefined Dec 7, 2026, item 48): the containing cards are app
// shell, so they render outside the preview provider and no token
// edit can restyle them: elevation 0, the shell's 6px radius, and
// titles pinned to the shell ink and Inter, while only the demo area
// inside takes the project theme. The project below is chosen to
// discriminate on every axis: its spacing base is 4px, so any
// spacing unit resolved inside the preview provider would come out
// at the 4px scale instead of the shell's 8px one; its card radius
// is 20px and its card elevation 5, so a container following the
// theme would read both; its text token is red and its font is
// Georgia, so a title following the theme would read both.
const cardProject: ThemeProject = {
  ...defaultProjectFixture,
  colorSchemes: {
    light: {
      palette: {
        background: { default: '#654321', paper: '#123456' },
        text: { primary: '#ff0000' },
      },
    },
    dark: {},
  },
  foundations: {
    ...defaultProjectFixture.foundations,
    spacing: 4,
    shape: { cardBorderRadius: 20 },
    shadows: { global: 2, button: 2, card: 5, input: 0 },
    typography: {
      ...defaultProjectFixture.foundations?.typography,
      font: { family: 'Georgia', weights: [400, 500, 600, 700], fallback: ['serif'] },
    },
  },
};

function renderPreviewArea(state: EditorState) {
  return render(
    <EditorStateContext value={state}>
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

describe('Preview cards (insulation split)', () => {
  afterEach(() => cleanup());

  it('renders the containing card as shell, immune to project tokens', { timeout: 20000 }, () => {
    const state: EditorState = { ...createInitialEditorState(), project: cardProject };
    renderPreviewArea(state);

    const title = screen.getByText('Text Field');
    const card = title.closest('.MuiCard-root');
    expect(card).not.toBeNull();

    // Elevation 0 and the shell's 6px radius, not the project's
    // card elevation 5 and 20px card radius (item 48 reverses the
    // Nov 25, 2026 rule that had the container taking both from
    // the edited theme).
    expect(card?.className).toContain('MuiPaper-elevation0');
    expect(card).toHaveStyle({ borderRadius: '6px' });

    // The surface is the shell's paper, not the project palette's:
    // the card's own rules must not paint it with the project
    // paper variable.
    expect(rulesFor(card as Element)).not.toContain('--mui-palette-background-paper');

    // The title is pinned to the shell ink and Inter, not the
    // project's red text token or Georgia font.
    expect(window.getComputedStyle(title).color).toBe('rgb(10, 10, 10)');
    expect(window.getComputedStyle(title).fontFamily).toContain('Inter');

    // The demo area inside the card still takes the project theme:
    // the preview provider in the card's subtree defines the project
    // paper and page variables.
    expect(documentStyles()).toContain('--mui-palette-background-paper:#123456');
    expect(documentStyles()).toContain('--mui-palette-background-default:#654321');
  });

  it('pins the title to the shell ink in dark mode too', () => {
    const state: EditorState = {
      ...createInitialEditorState(),
      activeMode: 'dark',
      project: cardProject,
    };
    renderPreviewArea(state);

    const title = screen.getByText('Text Field');
    expect(window.getComputedStyle(title).color).toBe('rgb(250, 250, 250)');
  });

  it('keeps the layout spacing on the shell scale, not the project spacing', () => {
    const state: EditorState = { ...createInitialEditorState(), project: cardProject };
    renderPreviewArea(state);

    const card = screen.getByText('Text Field').closest('.MuiCard-root');
    expect(card).not.toBeNull();

    // Internal padding is a fixed 16px; at the project's 4px spacing
    // base, sx units inside the provider would have produced 8px.
    expect(card).toHaveStyle({ padding: '16px' });

    // The grid gap between cards is 1.5 units of the shell's 8px
    // scale (12px), not of the project's 4px scale (6px).
    const grid = (card as Element).parentElement;
    expect(grid).toHaveStyle({ gap: '12px' });
  });

  // Karl's dark-mode report (Nov 25, 2026): the card borders were not
  // visible. The CardShell applies the shared shell border so the edge
  // survives the dark defaults (paper and page both #0a0a0a); these
  // assertions pin the rendered result in both modes so the border
  // cannot silently stop reaching the card.
  it('renders the card with the dark shell border in dark mode', () => {
    const state: EditorState = {
      ...createInitialEditorState(),
      activeMode: 'dark',
      project: cardProject,
    };
    renderPreviewArea(state);

    const card = screen.getByText('Text Field').closest('.MuiCard-root');
    expect(card).not.toBeNull();
    expect(rulesFor(card as Element)).toMatch(
      /border:1px solid rgba\(255,\s*255,\s*255,\s*0\.16\)/,
    );
  });

  it('renders the card with the light shell border in light mode', () => {
    const state: EditorState = { ...createInitialEditorState(), project: cardProject };
    renderPreviewArea(state);

    const card = screen.getByText('Text Field').closest('.MuiCard-root');
    expect(card).not.toBeNull();
    expect(rulesFor(card as Element)).toMatch(/border:1px solid rgba\(0,\s*0,\s*0,\s*0\.1\)/);
  });
});
