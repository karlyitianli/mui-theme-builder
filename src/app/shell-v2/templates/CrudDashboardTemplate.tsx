import CrudDashboard from './crud-dashboard/CrudDashboard';

// The MUI CRUD dashboard template port (item 60): the official
// template from mui/material-ui v9.6.0, ported under crud-dashboard/
// in a folder tree mirroring the source (components/, context/,
// data/, hooks/). It renders inside the Templates view's
// PreviewProvider, under the selected project theme alone: the
// source's AppTheme, CssBaseline, and ThemeSwitcher were not
// ported, and the template carries no light/dark toggle of its own.
// The source's theme/customizations were not ported either (they
// are styleOverrides importing shared-theme/themePrimitives, which
// is not ported). Containment and lint adaptations (the callback-ref
// layout element, the timeout-only drawer flags, the microtask
// mount loads, the unknown-typed dialog stack) are marked in the
// ported files themselves.
//
// The template's hash router stays as the source has it, so while
// the template is mounted its routes write the app's URL hash
// (#/employees and the like); the builder reads no hash state, so
// the hash is inert outside the template. The employee data lives
// in localStorage under the source's key, employees-store.
export function CrudDashboardTemplate() {
  return <CrudDashboard />;
}
