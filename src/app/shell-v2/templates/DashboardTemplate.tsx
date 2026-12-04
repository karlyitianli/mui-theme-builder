import Dashboard from './dashboard/Dashboard';

// The MUI Dashboard template port (task 2.3): the official template
// from mui/material-ui v9.6.0, ported under dashboard/ in a folder
// tree mirroring the source (components/, internals/). It renders
// inside the Templates view's PreviewProvider, under the selected
// project theme alone: the source's AppTheme, themePrimitives,
// CssBaseline, and MUI X theme customizations were not ported, and
// the template carries no light/dark toggle of its own. Containment
// adaptations (the in-flow sidebar, the absolute app bar) are marked
// in the ported files themselves.
export function DashboardTemplate() {
  return <Dashboard />;
}
