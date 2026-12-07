import { lazy, Suspense } from 'react';
import { Skeleton } from '@mui/material';

// The lazy entry point for the MUI X preview cards. The registry
// imports this module statically, but the module itself only holds
// the React.lazy call, so the @mui/x-data-grid code in mui-x-demos
// still splits into its own chunk, fetched when the MUI X section
// is first opened. It lives apart from the registry because the
// registry file exports data, not components, and the linter
// (react-refresh/only-export-components) keeps it that way.
//
// The fallback is a fixed-height block close to the grid's own
// height (header, five rows, footer), so the card does not jump
// while the chunk loads.
const DataGridDemo = lazy(() =>
  import('./mui-x-demos').then((module) => ({ default: module.DataGridDemo })),
);

export function LazyDataGridDemo() {
  return (
    <Suspense fallback={<Skeleton variant="rectangular" height={360} />}>
      <DataGridDemo />
    </Suspense>
  );
}
