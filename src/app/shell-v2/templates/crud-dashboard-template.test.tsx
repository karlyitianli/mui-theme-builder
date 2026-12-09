import { cleanup, fireEvent, render, screen, waitForElementToBeRemoved, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  createDefaultProject,
  createMuiDefaultProject,
  type ThemeProject,
} from '../../../domain/project';
import { PreviewProvider } from '../../../preview/PreviewProvider';
import { CrudDashboardTemplate } from './CrudDashboardTemplate';

// Item 60: the ported MUI CRUD dashboard template mounts under the
// project theme (the same PreviewProvider arrangement the Templates
// tab uses) and shows its key regions: the sidebar nav, the
// employees data grid with its column headers, and the create
// affordance. The assertions read text, roles, and labels, not
// pixels.
//
// The template's hash router is created once, at module load, and
// the builder reads no hash state, so tests reset the hash to the
// list route before each render and the show-page tests set it to
// the employee route first. The employee data lives in
// localStorage under the source's key, employees-store, so the
// store is cleared before each test and every test starts from the
// seeded three employees.
//
// jsdom measures nothing, so the DataGrid renders its headers
// without a measured row viewport (the Dashboard port lesson):
// rows do not render, so row clicks and the per-row edit and
// delete buttons are untestable here. The edit and delete
// affordances are pinned through the show page instead, where they
// are plain buttons, and the delete confirmation dialog is pinned
// through the show page's Delete button.
function renderCrud(
  project: ThemeProject,
  mode: 'light' | 'dark' = 'light',
) {
  return render(
    <PreviewProvider mode={mode} project={project}>
      <CrudDashboardTemplate />
    </PreviewProvider>,
  );
}

function documentStyles(): string {
  return Array.from(document.querySelectorAll('style'))
    .map((element) => element.textContent ?? '')
    .join('\n');
}

function rulesFor(element: Element): string {
  const css = documentStyles();
  return (element.className?.split(' ') ?? [])
    .filter((cls) => cls.startsWith('css-'))
    .map((cls) => {
      const match = css.match(new RegExp(`\\.${cls}\\{[^}]*\\}`));
      return match?.[0] ?? '';
    })
    .join('\n');
}

function expectCrudListRegions(container: HTMLElement) {
  // The template carries no light/dark toggle of its own (the
  // source's ThemeSwitcher is not ported): the builder's toggle
  // governs, and it lives in the shell top bar, outside this
  // render tree. The toggle's absence is pinned by its aria-label,
  // not by combobox absence: the employee form has a Department
  // Select, so a combobox exists on the form pages.
  expect(screen.queryByLabelText(/Switch to.* mode/i)).toBeNull();
  expect(container.querySelector('[data-screenshot="toggle-mode"]')).toBeNull();
  // The Sitemark logo appears once, in the app bar.
  expect(
    container.querySelectorAll('svg[viewBox="0 0 86 19"]'),
  ).toHaveLength(1);
  // Sidebar: the nav renders three times in the DOM (phone
  // temporary Drawer, tablet and desktop permanent Drawers), so
  // scope to the desktop nav.
  const desktopNav = screen.getByRole('navigation', { name: 'Desktop' });
  expect(within(desktopNav).getByText('Employees')).toBeInTheDocument();
  expect(within(desktopNav).getByText('Reports')).toBeInTheDocument();
  expect(within(desktopNav).getByText('Integrations')).toBeInTheDocument();
  // List page: heading, create and refresh affordances, and the
  // grid's column headers. The rows themselves do not render in
  // jsdom (no measured row viewport), so nothing here waits on the
  // simulated API.
  expect(
    screen.getByRole('heading', { name: 'Employees' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'refresh' })).toBeInTheDocument();
  // No combobox-absence pin here: the grid's rows-per-page select
  // is a combobox, so the toggle's absence is pinned by its
  // aria-label above, not by combobox absence.
  for (const header of [
    'ID',
    'Name',
    'Age',
    'Join date',
    'Department',
    'Full-time',
  ]) {
    expect(
      screen.getByRole('columnheader', { name: header }),
    ).toBeInTheDocument();
  }
}

describe('CrudDashboardTemplate (item 60)', () => {
  // The shared test setup does not register Testing Library's
  // automatic cleanup, so unmount explicitly like the other suites.
  afterEach(() => cleanup());

  beforeEach(() => {
    window.localStorage.removeItem('employees-store');
    window.location.hash = '#/employees';
  });

  it(
    'renders the list regions under the Black preset',
    { timeout: 30000 },
    () => {
      const { container } = renderCrud(createDefaultProject());
      expectCrudListRegions(container);
    },
  );

  it(
    'renders the list regions under the Default (MUI) preset',
    { timeout: 30000 },
    () => {
      const { container } = renderCrud(createMuiDefaultProject());
      expectCrudListRegions(container);
    },
  );

  it(
    'renders the list regions in dark mode',
    { timeout: 30000 },
    () => {
      const { container } = renderCrud(createDefaultProject(), 'dark');
      expectCrudListRegions(container);
    },
  );

  it(
    'navigates to the create page and shows the employee form',
    { timeout: 30000 },
    () => {
      const { container } = renderCrud(createDefaultProject());
      fireEvent.click(screen.getByRole('button', { name: 'Create' }));
      expect(
        screen.getByRole('heading', { name: 'New Employee' }),
      ).toBeInTheDocument();
      expect(screen.getByLabelText('Name')).toBeInTheDocument();
      expect(screen.getByLabelText('Age')).toBeInTheDocument();
      // The Join date DatePicker labels both its section group and
      // its hidden input, so getByLabelText matches twice; pin the
      // group instead.
      expect(
        screen.getByRole('group', { name: 'Join date' }),
      ).toBeInTheDocument();
      // The Department Select is a combobox; the template still
      // carries no mode toggle of its own.
      expect(
        screen.getByRole('combobox', { name: 'Department' }),
      ).toBeInTheDocument();
      expect(screen.queryByLabelText(/Switch to.* mode/i)).toBeNull();
      expect(screen.getByLabelText('Full-time')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();
      expect(container.querySelector('[data-screenshot="toggle-mode"]')).toBeNull();
    },
  );

  it(
    'navigates to the show page and shows the employee with edit and delete affordances',
    { timeout: 30000 },
    async () => {
      window.location.hash = '#/employees/1';
      renderCrud(createDefaultProject());
      await screen.findByRole(
        'heading',
        { name: 'Employee 1' },
        { timeout: 10_000 },
      );
      // The show page loads its employee from the simulated API
      // (750ms), so the name arrives after the heading.
      await screen.findByText('Edward Perry', {}, { timeout: 10_000 });
      expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    },
  );

  it(
    'opens the delete confirmation dialog from the show page and cancels',
    { timeout: 30000 },
    async () => {
      window.location.hash = '#/employees/1';
      renderCrud(createDefaultProject());
      await screen.findByText('Edward Perry', {}, { timeout: 10_000 });
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      await screen.findByText('Delete employee?', {}, { timeout: 10_000 });
      // The show page and the dialog both have a Delete button, so
      // scope to the dialog.
      const dialog = screen.getByRole('dialog');
      expect(
        within(dialog).getByRole('button', { name: 'Cancel' }),
      ).toBeInTheDocument();
      expect(
        within(dialog).getByRole('button', { name: 'Delete' }),
      ).toBeInTheDocument();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await waitForElementToBeRemoved(
        () => screen.queryByText('Delete employee?'),
        { timeout: 10_000 },
      );
      // Cancelling stays on the show page.
      expect(
        screen.getByRole('heading', { name: 'Employee 1' }),
      ).toBeInTheDocument();
    },
  );

  it(
    'flows a changed primary token through to the list Create button',
    { timeout: 30000 },
    async () => {
      // The Default preset carries no button recipe, so the list's
      // contained primary takes its background straight from the
      // primary token; a distinctive primary proves the token
      // reaches the template.
      const base = createMuiDefaultProject();
      const project: ThemeProject = {
        ...base,
        colorSchemes: {
          ...base.colorSchemes,
          light: {
            ...base.colorSchemes.light,
            palette: {
              ...base.colorSchemes.light?.palette,
              primary: {
                ...base.colorSchemes.light?.palette?.primary,
                main: '#123456',
              },
            },
          },
        },
      };
      renderCrud(project);
      // The previous test left the hash on the show route, and the
      // beforeEach reset to the list route lands through an async
      // hashchange, so wait for the list before reading the button.
      await screen.findByRole(
        'heading',
        { name: 'Employees' },
        { timeout: 10_000 },
      );
      expect(documentStyles()).toContain('--mui-palette-primary-main:#123456');
      const create = screen.getByRole('button', { name: 'Create' });
      expect(rulesFor(create)).toContain('--mui-palette-primary-main');
    },
  );
});
