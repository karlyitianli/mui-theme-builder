import { useEffect, useReducer, useRef, type ReactNode } from 'react';

import { indexedDbProjectRepository } from '../persistence/indexed-db-repository';
import { EditorDispatchContext, EditorStateContext } from './editor-context-value';
import { createInitialEditorState, editorReducer } from './editor-reducer';
import type { SaveStatus } from './editor-state.types';

export function EditorProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(editorReducer, undefined, createInitialEditorState);
  // The autosave status lives here, in a ref, not in the editor state
  // (task 9.3): no component renders it yet, and when it rode in the
  // editor context every save flipped it twice (saving, then saved),
  // each flip re-rendering the whole tree for about 115 ms on this VM
  // while changing nothing on screen. The ref keeps the lifecycle
  // (in-memory, saving, saved, error) for the future save indicator
  // at zero render cost; when that indicator is built it reads this
  // through its own context, never the editor one.
  const saveStatusRef = useRef<SaveStatus>('in-memory');

  useEffect(() => {
    let active = true;
    indexedDbProjectRepository
      .load()
      .then((project) => {
        if (!active) return;
        saveStatusRef.current = project ? 'saved' : 'in-memory';
        dispatch({ type: 'restore-project', project });
      })
      .catch(() => active && dispatch({ type: 'restore-project' }));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!state.hydrated) return;
    saveStatusRef.current = 'in-memory';
    let active = true;
    const timer = window.setTimeout(() => {
      saveStatusRef.current = 'saving';
      const savedProject = state.project;
      indexedDbProjectRepository
        .save(savedProject)
        .then(() => {
          // A newer commit restarts this effect and clears active, so
          // a stale save never reports saved while edits are pending.
          if (active) saveStatusRef.current = 'saved';
        })
        .catch(() => {
          if (active) saveStatusRef.current = 'error';
        });
    }, 500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [state.hydrated, state.project]);

  return (
    <EditorStateContext value={state}>
      <EditorDispatchContext value={dispatch}>{children}</EditorDispatchContext>
    </EditorStateContext>
  );
}
