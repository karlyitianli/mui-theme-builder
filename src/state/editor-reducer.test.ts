import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { findThemePreset, isPristineProject } from '../domain/project';
import { createInitialEditorState, editorReducer } from './editor-reducer';

// The variant tests exercise seeding from a sparse project, which the
// Black preset provides; the startup preset has been Default since Dec
// 3, 2026, and its palette stores every role.
const blackState = () => ({
  ...createInitialEditorState(),
  activePreset: 'black' as const,
  project: findThemePreset('black').createProject(),
});

// Characterization tests for the editor reducer, including the existing
// undo/redo history (project-only, capped) that later phases build on.
describe('editorReducer (characterization)', () => {
  it('starts with the default project and empty history', () => {
    const state = createInitialEditorState();
    expect(state.project.metadata.name).toBe('Untitled theme');
    expect(state.past).toHaveLength(0);
    expect(state.future).toHaveLength(0);
    expect(state.activeMode).toBe('light');
  });

  it('switching section is UI state only: project and history untouched', () => {
    const state = createInitialEditorState();
    const next = editorReducer(state, { type: 'set-active-section', section: 'typography' });
    expect(next.activeSection).toBe('typography');
    expect(next.project).toBe(state.project);
    expect(next.past).toHaveLength(0);
  });

  it('renaming the project commits one history entry', () => {
    const state = createInitialEditorState();
    const next = editorReducer(state, { type: 'rename-project', name: 'My theme' });
    expect(next.project.metadata.name).toBe('My theme');
    expect(next.past).toHaveLength(1);
    expect(next.future).toHaveLength(0);
  });

  it('undo restores the previous project and redo reapplies it', () => {
    const state = createInitialEditorState();
    const renamed = editorReducer(state, { type: 'rename-project', name: 'My theme' });
    const undone = editorReducer(renamed, { type: 'undo' });
    expect(undone.project.metadata.name).toBe('Untitled theme');
    const redone = editorReducer(undone, { type: 'redo' });
    expect(redone.project.metadata.name).toBe('My theme');
  });

  it('setting border radius writes foundations.shape on the project', () => {
    const state = createInitialEditorState();
    const next = editorReducer(state, { type: 'set-border-radius', value: 12 });
    expect(next.project.foundations?.shape?.borderRadius).toBe(12);
    expect(next.past).toHaveLength(1);
  });
});

describe('editorReducer semantic color variants', () => {
  it('setting a main color without a variant keeps the main-only behavior', () => {
    const state = blackState();
    const next = editorReducer(state, {
      type: 'set-semantic-color',
      mode: 'light',
      role: 'primary',
      color: '#6750a4',
    });
    expect(next.project.colorSchemes.light.palette?.primary).toEqual({ main: '#6750a4' });
    expect(next.past).toHaveLength(1);
  });

  it('pinning a light variant on an unstored role seeds main with the effective default', () => {
    const state = blackState();
    const next = editorReducer(state, {
      type: 'set-semantic-color',
      mode: 'light',
      role: 'primary',
      variant: 'light',
      color: '#aabbcc',
    });
    expect(next.project.colorSchemes.light.palette?.primary).toEqual({
      main: '#171717',
      light: '#aabbcc',
    });
    expect(next.past).toHaveLength(1);
  });

  it('pinning a variant on a role the baseline omits seeds the MUI default main', () => {
    const state = blackState();
    const next = editorReducer(state, {
      type: 'set-semantic-color',
      mode: 'light',
      role: 'warning',
      variant: 'dark',
      color: '#112233',
    });
    expect(next.project.colorSchemes.light.palette?.warning).toEqual({
      main: '#ed6c02',
      dark: '#112233',
    });
  });

  it('pinning a variant preserves a stored main and leaves the other scheme untouched', () => {
    const state = blackState();
    const withMain = editorReducer(state, {
      type: 'set-semantic-color',
      mode: 'dark',
      role: 'primary',
      color: '#d0bcff',
    });
    const pinned = editorReducer(withMain, {
      type: 'set-semantic-color',
      mode: 'dark',
      role: 'primary',
      variant: 'dark',
      color: '#111111',
    });
    expect(pinned.project.colorSchemes.dark.palette?.primary).toEqual({
      main: '#d0bcff',
      dark: '#111111',
    });
    expect(pinned.project.colorSchemes.light.palette?.primary).toBeUndefined();
  });

  it('clearing a pinned variant removes only that variant, as one undoable step', () => {
    const state = blackState();
    const pinned = editorReducer(state, {
      type: 'set-semantic-color',
      mode: 'light',
      role: 'primary',
      variant: 'light',
      color: '#aabbcc',
    });
    const cleared = editorReducer(pinned, {
      type: 'clear-semantic-color-variant',
      mode: 'light',
      role: 'primary',
      variant: 'light',
    });
    expect(cleared.project.colorSchemes.light.palette?.primary).toEqual({ main: '#171717' });
    expect(cleared.past).toHaveLength(2);
    const undone = editorReducer(cleared, { type: 'undo' });
    expect(undone.project.colorSchemes.light.palette?.primary).toEqual({
      main: '#171717',
      light: '#aabbcc',
    });
  });

  it('clearing an unpinned variant is a no-op', () => {
    const state = blackState();
    const next = editorReducer(state, {
      type: 'clear-semantic-color-variant',
      mode: 'light',
      role: 'primary',
      variant: 'light',
    });
    expect(next).toBe(state);
  });

  it('pinning a variant to its already stored value is a no-op, and undo unpins a fresh pin', () => {
    const state = blackState();
    const pinned = editorReducer(state, {
      type: 'set-semantic-color',
      mode: 'light',
      role: 'primary',
      variant: 'dark',
      color: '#445566',
    });
    const repinned = editorReducer(pinned, {
      type: 'set-semantic-color',
      mode: 'light',
      role: 'primary',
      variant: 'dark',
      color: '#445566',
    });
    expect(repinned).toBe(pinned);
    const undone = editorReducer(pinned, { type: 'undo' });
    expect(undone.project.colorSchemes.light.palette?.primary).toBeUndefined();
  });

  it('a typography textTransform edit stores the value, and clearing removes the key (task 1.5)', () => {
    const state = createInitialEditorState();
    const set = editorReducer(state, {
      type: 'set-typography-variant',
      variant: 'button',
      patch: { textTransform: 'uppercase' },
    });
    expect(set.project.foundations?.typography?.variants?.button?.textTransform).toBe('uppercase');
    expect(set.past).toHaveLength(1);
    // The panel's Auto choice patches the field with no value; the
    // stored variant must lose the key entirely, not carry an
    // undefined, so the emitted options omit it and MUI's defaults
    // apply. The set and the clear are the same action type inside
    // the coalescing window (task 9.3), so they share one undo step:
    // one undo returns to the project before the set.
    const cleared = editorReducer(set, {
      type: 'set-typography-variant',
      variant: 'button',
      patch: { textTransform: undefined },
    });
    const button = cleared.project.foundations?.typography?.variants?.button;
    expect(button?.textTransform).toBeUndefined();
    expect(button !== undefined && 'textTransform' in button).toBe(false);
    expect(cleared.past).toHaveLength(1);
    const undone = editorReducer(cleared, { type: 'undo' });
    // One undo returns to the project before the set, and the
    // startup preset already stores button uppercase there, so the
    // value reads the same as after the set; the step count above
    // is what proves the two edits merged.
    expect(undone.project.foundations?.typography?.variants?.button?.textTransform).toBe(
      'uppercase',
    );
    expect(undone.past).toHaveLength(0);
  });
});

// Batch A of Karl's Dec 4, 2026 video: Reset restores the active
// preset's factory defaults in place instead of jumping back to the
// startup preset (Default).
describe('editorReducer reset-project (Dec 4, 2026)', () => {
  it('reset on Black keeps Black active and restores Black values, recipe included', () => {
    const state = blackState();
    const edited = editorReducer(state, {
      type: 'set-semantic-color',
      mode: 'light',
      role: 'primary',
      color: '#ff0000',
    });
    expect(edited.project.colorSchemes.light.palette?.primary?.main).toBe('#ff0000');

    const reset = editorReducer(edited, { type: 'reset-project' });
    expect(reset.activePreset).toBe('black');
    // Black's factory stores no primary (the baseline supplies
    // #171717), so the stored edit is gone...
    expect(reset.project.colorSchemes.light.palette?.primary).toBeUndefined();
    // ...and the button recipe Karl's Black factory carries is back.
    expect(reset.project.components?.button?.containedPrimaryRecipe).toEqual(
      state.project.components?.button?.containedPrimaryRecipe,
    );
    expect(reset.project.components?.button?.containedPrimaryRecipe).toBeDefined();
  });

  it('reset on Default keeps Default active and restores Default values', () => {
    const state = createInitialEditorState();
    const edited = editorReducer(state, {
      type: 'set-semantic-color',
      mode: 'light',
      role: 'primary',
      color: '#ff0000',
    });
    const reset = editorReducer(edited, { type: 'reset-project' });
    expect(reset.activePreset).toBe('mui-default');
    expect(reset.project.colorSchemes.light.palette?.primary?.main).toBe('#1976d2');
  });

  it('a reset is a single history step: one undo returns the edited project', () => {
    const state = blackState();
    const edited = editorReducer(state, {
      type: 'set-semantic-color',
      mode: 'light',
      role: 'primary',
      color: '#ff0000',
    });
    expect(edited.past).toHaveLength(1);
    const reset = editorReducer(edited, { type: 'reset-project' });
    expect(reset.past).toHaveLength(2);
    const undone = editorReducer(reset, { type: 'undo' });
    expect(undone.project.colorSchemes.light.palette?.primary?.main).toBe('#ff0000');
    expect(undone.activePreset).toBe('black');
  });

  it('the reset project is pristine for the active preset, so Reset re-disables', () => {
    const state = blackState();
    const edited = editorReducer(state, { type: 'set-spacing', value: 12 });
    const reset = editorReducer(edited, { type: 'reset-project' });
    expect(isPristineProject(reset.project, reset.activePreset)).toBe(true);
  });
});

describe('editorReducer history coalescing (task 9.3)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('a burst of the same token edit shares one undo step', () => {
    const state = createInitialEditorState();
    const once = editorReducer(state, { type: 'set-border-radius', value: 12 });
    expect(once.past).toHaveLength(1);
    const twice = editorReducer(once, { type: 'set-border-radius', value: 14 });
    expect(twice.past).toHaveLength(1);
    expect(twice.project.foundations?.shape?.borderRadius).toBe(14);
    const undone = editorReducer(twice, { type: 'undo' });
    expect(undone.project.foundations?.shape?.borderRadius).toBe(4);
  });

  it('the same edit after the 500 ms window pushes a new step', () => {
    const state = createInitialEditorState();
    const once = editorReducer(state, { type: 'set-border-radius', value: 12 });
    vi.setSystemTime(1_000_000 + 600);
    const twice = editorReducer(once, { type: 'set-border-radius', value: 14 });
    expect(twice.past).toHaveLength(2);
  });

  it('a different edit inside the window pushes its own step', () => {
    const state = createInitialEditorState();
    const once = editorReducer(state, { type: 'set-border-radius', value: 12 });
    const twice = editorReducer(once, { type: 'set-spacing', value: 6 });
    expect(twice.past).toHaveLength(2);
  });

  it('a rename inside the window is its own step, never coalesced', () => {
    const state = createInitialEditorState();
    const once = editorReducer(state, { type: 'set-border-radius', value: 12 });
    const renamed = editorReducer(once, { type: 'rename-project', name: 'Renamed' });
    expect(renamed.past).toHaveLength(2);
    const renamedAgain = editorReducer(renamed, { type: 'rename-project', name: 'Again' });
    expect(renamedAgain.past).toHaveLength(3);
  });

  it('undo clears the tracker, so the next edit keeps its own step', () => {
    const state = createInitialEditorState();
    const once = editorReducer(state, { type: 'set-border-radius', value: 12 });
    const undone = editorReducer(once, { type: 'undo' });
    expect(undone.project.foundations?.shape?.borderRadius).toBe(4);
    const again = editorReducer(undone, { type: 'set-border-radius', value: 14 });
    expect(again.past).toHaveLength(1);
    const reundone = editorReducer(again, { type: 'undo' });
    expect(reundone.project.foundations?.shape?.borderRadius).toBe(4);
  });
});
