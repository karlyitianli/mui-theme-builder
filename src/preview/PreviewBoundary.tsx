import type { ErrorInfo, ReactNode } from 'react';
import { Component } from 'react';
import { Alert, Button, Stack } from '@mui/material';

interface PreviewBoundaryProps {
  children: ReactNode;
}

interface PreviewBoundaryState {
  hasError: boolean;
  isChunkLoadError: boolean;
}

// A failed dynamic import (a lazy chunk that 404s, most often because
// the app was redeployed between the page load and the chunk fetch)
// cannot be retried by re-rendering: React.lazy caches the rejected
// import, so the same component throws again. Only a full page reload
// fetches the new index and its chunks. Detect that failure class by
// its error message so the boundary offers a reload instead of a
// retry that can never succeed.
function isChunkLoadError(error: Error): boolean {
  return (
    /failed to fetch dynamically imported module/i.test(error.message) ||
    /error loading dynamically imported module/i.test(error.message) ||
    /loading chunk [\w-]+ failed/i.test(error.message) ||
    /chunkloaderror/i.test(error.name) ||
    /importing a module script failed/i.test(error.message)
  );
}

export class PreviewBoundary extends Component<PreviewBoundaryProps, PreviewBoundaryState> {
  state: PreviewBoundaryState = { hasError: false, isChunkLoadError: false };

  static getDerivedStateFromError(error: Error): PreviewBoundaryState {
    return { hasError: true, isChunkLoadError: isChunkLoadError(error) };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Theme preview failed to render.', error, info);
  }

  private retry = () =>
    this.setState({ hasError: false, isChunkLoadError: false });

  private reload = () => window.location.reload();

  render() {
    if (this.state.hasError) {
      if (this.state.isChunkLoadError) {
        return (
          <Stack spacing={2} sx={{ p: 3 }}>
            <Alert severity="error">
              The preview could not be loaded. The app may have just been
              updated, so reload the page to load the latest version.
            </Alert>
            <Button onClick={this.reload} variant="outlined">
              Reload page
            </Button>
          </Stack>
        );
      }
      return (
        <Stack spacing={2} sx={{ p: 3 }}>
          <Alert severity="error">The theme preview could not be rendered.</Alert>
          <Button onClick={this.retry} variant="outlined">
            Try preview again
          </Button>
        </Stack>
      );
    }

    return this.props.children;
  }
}
