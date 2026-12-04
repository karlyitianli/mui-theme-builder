import { useState } from 'react';

import { findThemePreset, type ThemePresetId } from '../../domain/project';
import { useEditorDispatch, useEditorState } from '../../state/editor-hooks';

// Shared reset flow for the v2 shell (Phase 4), used by both the top bar
// Reset button and the preset selector: resetting restores the active
// preset's factory project through the reducer's 'reset-project'
// action (the active preset does not change), and choosing a preset
// loads that preset's project through 'load-preset'. Both go through
// the same flow, so a switch stays undoable.
//
// Dirty signal: the reducer's history. A non-empty past stack means the
// user has edits the action would bury, so the caller shows the confirm
// dialog (reset-project-dialog.tsx) first. With an empty history there
// is nothing to lose and the request applies immediately.
export function useProjectReset(): {
  cancelReset: () => void;
  confirmOpen: boolean;
  confirmPresetName: string;
  confirmReset: () => void;
  requestPreset: (preset: ThemePresetId) => void;
  requestReset: () => void;
} {
  const { activePreset, past } = useEditorState();
  const dispatch = useEditorDispatch();
  const [pending, setPending] = useState<
    { kind: 'reset' } | { kind: 'preset'; preset: ThemePresetId } | null
  >(null);

  const apply = (target: NonNullable<typeof pending>) => {
    if (target.kind === 'reset') {
      dispatch({ type: 'reset-project' });
    } else {
      dispatch({ type: 'load-preset', preset: target.preset });
    }
  };

  const request = (target: NonNullable<typeof pending>) => {
    if (past.length === 0) {
      apply(target);
    } else {
      setPending(target);
    }
  };

  const requestReset = () => request({ kind: 'reset' });
  const requestPreset = (preset: ThemePresetId) => request({ kind: 'preset', preset });

  const cancelReset = () => setPending(null);

  const confirmReset = () => {
    if (pending) apply(pending);
    setPending(null);
  };

  // The preset the confirm dialog names: the target of the pending
  // action (the active preset for a reset, the chosen preset for a
  // switch). With nothing pending it falls back to the active preset;
  // the dialog is closed then, so the name is never read.
  const confirmPresetName = findThemePreset(
    pending === null || pending.kind === 'reset' ? activePreset : pending.preset,
  ).name;

  return {
    cancelReset,
    confirmOpen: pending !== null,
    confirmPresetName,
    confirmReset,
    requestPreset,
    requestReset,
  };
}
