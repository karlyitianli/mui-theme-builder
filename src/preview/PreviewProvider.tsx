import { useEffect, useMemo, type ReactNode } from 'react';
import { ThemeProvider, useColorScheme } from '@mui/material/styles';

import type { ThemeProject } from '../domain/project';
import { usePreviewFont } from '../fonts/use-preview-font';
import { createRuntimeTheme } from '../theme/create-runtime-theme';

interface PreviewProviderProps {
  children: ReactNode;
  mode: 'light' | 'dark';
  project: ThemeProject;
}

// Why there is no key={mode} here (item 52, task 9.2): the old key
// remounted the whole preview tree on every mode toggle, a 531 ms
// long task against 64 to 69 ms for a token commit. It existed because
// ThemeProvider's defaultMode is initial-only, MUI v9 exposes no
// controlled mode prop, so a new defaultMode only took effect through
// a remount. The MUI-native switch is useColorScheme().setMode(),
// which flips the CSS variables in place without remounting. The key
// was also compensating for a real behaviour: with CSS variables and
// forceThemeRerender off, MUI builds the JS theme object from the
// default (light) scheme only, so components reading literal palette
// values in JS (StatCard's theme.palette.mode, SessionsChart's
// theme.palette.primary.*) would go stale in dark mode. forceThemeRerender
// regenerates that object with the active scheme merged on a mode
// change, a re-render of the consumers, not a remount.
function ModeSync({ mode }: { mode: 'light' | 'dark' }) {
  const { mode: currentMode, setMode } = useColorScheme();
  useEffect(() => {
    if (currentMode !== mode) setMode(mode);
  }, [mode, currentMode, setMode]);
  return null;
}

export function PreviewProvider({ children, mode, project }: PreviewProviderProps) {
  const theme = useMemo(() => createRuntimeTheme(project), [project]);
  const font = project.foundations?.typography?.font;
  usePreviewFont(font);

  return (
    <ThemeProvider
      defaultMode={mode}
      disableNestedContext
      disableTransitionOnChange
      forceThemeRerender
      storageManager={null}
      theme={theme}
    >
      <ModeSync mode={mode} />
      {children}
    </ThemeProvider>
  );
}
