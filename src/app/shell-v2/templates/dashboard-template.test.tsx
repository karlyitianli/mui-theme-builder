import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  createDefaultProject,
  createMuiDefaultProject,
  type ThemeProject,
} from '../../../domain/project';
import { PreviewProvider } from '../../../preview/PreviewProvider';
import { DashboardTemplate } from './DashboardTemplate';

// Task 2.3: the ported MUI Dashboard template mounts under the
// project theme (the same PreviewProvider arrangement the Templates
// tab uses) and shows its major regions. The assertions read text
// and roles, not pixels: MUI X charts and the data grid measure
// their containers through ResizeObserver, which jsdom does not
// provide, so in this environment the charts mount as empty SVGs and
// the grid renders its headers without a measured row viewport. The
// region text (titles, values, column headers) is laid out by React
// regardless, which is what these tests pin.
function renderDashboard(
  project: ThemeProject,
  mode: 'light' | 'dark' = 'light',
) {
  return render(
    <PreviewProvider mode={mode} project={project}>
      <DashboardTemplate />
    </PreviewProvider>,
  );
}

function expectDashboardRegions(container: HTMLElement) {
  // Side menu: the company select, the nav lists, the plan card, and
  // the user footer.
  expect(screen.getByText('Sitemark-web')).toBeInTheDocument();
  for (const item of [
    'Analytics',
    'Clients',
    'Tasks',
    'Settings',
    'About',
    'Feedback',
  ]) {
    expect(screen.getByText(item)).toBeInTheDocument();
  }
  expect(screen.getByText('Plan about to expire')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Get the discount' }),
  ).toBeInTheDocument();
  expect(screen.getByText('Riley Carter')).toBeInTheDocument();
  expect(screen.getByText('riley@email.com')).toBeInTheDocument();

  // Header: breadcrumbs, search, and the date picker button.
  const breadcrumbs = screen.getByRole('navigation', { name: 'breadcrumb' });
  expect(within(breadcrumbs).getByText('Home')).toBeInTheDocument();
  expect(screen.getByPlaceholderText('Search…')).toBeInTheDocument();
  expect(screen.getByText('Apr 17, 2023')).toBeInTheDocument();

  // Stat cards and the highlighted card.
  expect(screen.getByText('Overview')).toBeInTheDocument();
  expect(screen.getByText('14k')).toBeInTheDocument();
  expect(screen.getByText('325')).toBeInTheDocument();
  expect(screen.getByText('200k')).toBeInTheDocument();
  expect(screen.getByText('Explore your data')).toBeInTheDocument();

  // Charts region: the sessions and page views cards, the product
  // tree, and users by country.
  expect(screen.getByText('Sessions')).toBeInTheDocument();
  expect(screen.getByText('13,277')).toBeInTheDocument();
  expect(screen.getByText('Page views and downloads')).toBeInTheDocument();
  expect(screen.getByText('Product tree')).toBeInTheDocument();
  expect(screen.getByText('Website')).toBeInTheDocument();
  expect(screen.getByText('Users by country')).toBeInTheDocument();

  // Data grid: the grid itself and its column headers.
  expect(screen.getByRole('grid')).toBeInTheDocument();
  for (const header of [
    'Page Title',
    'Status',
    'Users',
    'Event Count',
    'Daily Conversions',
  ]) {
    expect(
      screen.getByRole('columnheader', { name: header }),
    ).toBeInTheDocument();
  }

  // The template carries no mode toggle of its own (task 2.3): the
  // source's color mode dropdown is the one element marked
  // data-screenshot="toggle-mode", and the port never renders it.
  expect(container.querySelector('[data-screenshot="toggle-mode"]')).toBeNull();
}

describe('DashboardTemplate (task 2.3)', () => {
  // The shared test setup does not register Testing Library's
  // automatic cleanup, so unmount explicitly like the other suites.
  afterEach(() => cleanup());

  it(
    'renders the dashboard regions under the Black preset',
    { timeout: 30000 },
    () => {
      const { container } = renderDashboard(createDefaultProject());
      expectDashboardRegions(container);
    },
  );

  it(
    'renders the dashboard regions under the Default (MUI) preset',
    { timeout: 30000 },
    () => {
      const { container } = renderDashboard(createMuiDefaultProject());
      expectDashboardRegions(container);
    },
  );

  it(
    'renders the dashboard regions in dark mode',
    { timeout: 30000 },
    () => {
      const { container } = renderDashboard(createDefaultProject(), 'dark');
      expectDashboardRegions(container);
    },
  );
});
