import { createHashRouter, RouterProvider } from 'react-router';
import DashboardLayout from './components/DashboardLayout';
import EmployeeList from './components/EmployeeList';
import EmployeeShow from './components/EmployeeShow';
import EmployeeCreate from './components/EmployeeCreate';
import EmployeeEdit from './components/EmployeeEdit';
import NotificationsProvider from './hooks/useNotifications/NotificationsProvider';
import DialogsProvider from './hooks/useDialogs/DialogsProvider';

// Port of the official MUI CRUD dashboard template
// (mui/material-ui v9.6.0,
// docs/data/material/getting-started/templates/crud-dashboard).
// The folder mirrors the source tree (components/, context/, data/,
// hooks/), the same shape as the Dashboard port (task 2.3) and the
// Blog port (item 59). One new dependency the template requires:
// react-router, installed at 7.18.7 (the README's required list is
// @mui/material, @mui/icons-material, @emotion/styled,
// @emotion/react, react-router; everything else was already in the
// bundle). The template's other X imports, @mui/x-data-grid and
// @mui/x-date-pickers plus dayjs, were already dependencies from the
// Dashboard port.
//
// Karl's decisions shape the frame, as for the other template ports:
// the template renders under the selected project theme alone, so the
// source's AppTheme wrapper, its themePrimitives, and its CssBaseline
// (the preview context already provides the baseline) are not
// ported, and the template carries no light/dark toggle of its own
// (ThemeSwitcher is not ported; see DashboardHeader). The source's
// theme/customizations are not ported either: they are styleOverrides
// only, and they import from shared-theme/themePrimitives, which is
// not ported, so no customization pieces were kept, as item 24 does
// for the Dashboard template's customizations. The disableCustomTheme
// prop only fed AppTheme, so it is gone too.
//
// The hash router is kept as the source has it: the template's list,
// show, create, and edit pages are router routes, and the sidebar,
// breadcrumbs, and grid all navigate through it. While the template
// is mounted its routes write the app's URL hash (#/employees and
// the like); the builder itself reads no hash state, so the hash is
// inert outside the template.
const router = createHashRouter([
  {
    Component: DashboardLayout,
    children: [
      {
        path: '/employees',
        Component: EmployeeList,
      },
      {
        path: '/employees/:employeeId',
        Component: EmployeeShow,
      },
      {
        path: '/employees/new',
        Component: EmployeeCreate,
      },
      {
        path: '/employees/:employeeId/edit',
        Component: EmployeeEdit,
      },
      // Fallback route for the example routes in dashboard sidebar items
      {
        path: '*',
        Component: EmployeeList,
      },
    ],
  },
]);

export default function CrudDashboard() {
  return (
    <NotificationsProvider>
      <DialogsProvider>
        <RouterProvider router={router} />
      </DialogsProvider>
    </NotificationsProvider>
  );
}
