import { useState } from 'react';
import {
  DataGrid,
  type GridColDef,
  type GridRowSelectionModel,
} from '@mui/x-data-grid';

// MUI X preview demos, kept in their own module so the Components
// tab can load them lazily (see the MUI X entry in
// component-registry.tsx and the wrapper in mui-x-lazy.tsx): this
// module is the lazy chunk, imported only when the MUI X section is
// first opened. It is small on its own: the @mui/x-data-grid
// package code already ships in the main bundle, because the
// Dashboard template statically imports the grid, so splitting the
// package out of the main bundle would mean lazy-loading the
// Dashboard template too, a separate change.
//
// The Data Grid card (first wave, Karl, Dec 6, 2026): the Community
// DataGrid (MIT) on a small static dataset. No Pro or Premium
// features. One row starts selected so the theme's action.selected
// treatment is visible alongside the hover, divider, and text
// colors; selection is local card state, like the other demos.
// autoHeight renders every row instead of a virtualized viewport,
// which suits a preview card of five rows and keeps the card a
// fixed natural height.
// The columns flex instead of fixing widths, so the grid fits
// its card at the preview's two-column width (about 510px of
// content) without a horizontal scroll hiding the last column;
// text truncates with an ellipsis when a column runs short.
const columns: GridColDef[] = [
  { field: 'name', headerName: 'Name', flex: 1.4, minWidth: 120 },
  { field: 'title', headerName: 'Title', flex: 1, minWidth: 80 },
  { field: 'department', headerName: 'Department', flex: 1, minWidth: 90 },
  { field: 'status', headerName: 'Status', flex: 0.8, minWidth: 70 },
  { field: 'projects', headerName: 'Projects', type: 'number', flex: 0.6, minWidth: 60 },
];

const rows = [
  {
    id: 1,
    name: 'Ada Lovelace',
    title: 'Engineer',
    department: 'Engineering',
    status: 'Active',
    projects: 4,
  },
  {
    id: 2,
    name: 'Grace Hopper',
    title: 'Engineer',
    department: 'Engineering',
    status: 'Active',
    projects: 7,
  },
  {
    id: 3,
    name: 'Alan Turing',
    title: 'Designer',
    department: 'Design',
    status: 'On leave',
    projects: 2,
  },
  {
    id: 4,
    name: 'Margaret Hamilton',
    title: 'Manager',
    department: 'Product',
    status: 'Active',
    projects: 5,
  },
  {
    id: 5,
    name: 'Tim Berners-Lee',
    title: 'Engineer',
    department: 'Research',
    status: 'Active',
    projects: 3,
  },
];

export function DataGridDemo() {
  const [selection, setSelection] = useState<GridRowSelectionModel>({
    type: 'include',
    ids: new Set([2]),
  });
  return (
    <DataGrid
      autoHeight
      checkboxSelection
      columns={columns}
      onRowSelectionModelChange={setSelection}
      rows={rows}
      rowSelectionModel={selection}
    />
  );
}
