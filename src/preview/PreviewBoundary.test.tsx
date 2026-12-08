import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PreviewBoundary } from './PreviewBoundary';

// Item 51, bug 1: a failed lazy-chunk import cannot be retried by
// re-rendering, because React.lazy caches the rejected import and the
// same component throws again. Only a full page reload fetches the
// new index and its chunks. The boundary therefore offers a page
// reload for that failure class and keeps the retry for ordinary
// render errors, which can recover on a re-render.
function Thrower({ error }: { error: Error }): never {
  throw error;
}

describe('PreviewBoundary', () => {
  // The shared test setup does not register Testing Library's
  // automatic cleanup, so unmount explicitly like the other suites.
  // componentDidCatch logs through console.error; silence it so the
  // failure output stays readable.
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('offers a page reload, not a retry, for a failed dynamic import', () => {
    render(
      <PreviewBoundary>
        <Thrower
          error={
            new Error(
              'Failed to fetch dynamically imported module: https://example.com/assets/DataGrid-abc.js',
            )
          }
        />
      </PreviewBoundary>,
    );
    expect(
      screen.getByRole('button', { name: 'Reload page' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Try preview again' }),
    ).toBeNull();
    expect(
      screen.getByText(/reload the page to load the latest version/i),
    ).toBeInTheDocument();
  });

  it('offers a page reload for a failed webpack chunk load', () => {
    const error = new Error('Loading chunk 42 failed');
    error.name = 'ChunkLoadError';
    render(
      <PreviewBoundary>
        <Thrower error={error} />
      </PreviewBoundary>,
    );
    expect(
      screen.getByRole('button', { name: 'Reload page' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Try preview again' }),
    ).toBeNull();
  });

  it('keeps the retry for an ordinary render error', () => {
    render(
      <PreviewBoundary>
        <Thrower error={new Error('boom')} />
      </PreviewBoundary>,
    );
    expect(
      screen.getByRole('button', { name: 'Try preview again' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Reload page' }),
    ).toBeNull();
  });
});
