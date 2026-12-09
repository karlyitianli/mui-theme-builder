import { Suspense, type ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  createMuiDefaultProject,
  type ThemeProject,
} from '../../../domain/project';
import { PreviewProvider } from '../../../preview/PreviewProvider';
import {
  LazyBlogTemplate,
  LazyCheckoutTemplate,
  LazyCrudDashboardTemplate,
  LazyDashboardTemplate,
  LazyMarketingPageTemplate,
  LazySignInSideTemplate,
  LazySignInTemplate,
  LazySignUpTemplate,
  TemplateSkeleton,
} from './templates-lazy';

// Task 9.1: the template registry entries are React.lazy, so the
// Templates tab shows the full-area skeleton while a template chunk
// loads, then the template itself. The awaits carry a 15s findBy
// budget: the item 41 lesson was 10s, and the first full gate run
// timed out a 10s lazy await under load while the file passed in
// isolation, so the budget carries that extra headroom.
//
// Test order matters in this file: each lazy component shows its
// skeleton only on its first render in this file's module registry,
// so the Dashboard test runs before the token-flow test renders it
// again, and the Marketing page, Checkout, Sign-in, Sign-in side,
// Sign-up, Blog, and CRUD dashboard tests are each the first to
// render their component.
function renderLazy(template: ReactNode, project: ThemeProject) {
  return render(
    <PreviewProvider mode="light" project={project}>
      <Suspense fallback={<TemplateSkeleton />}>{template}</Suspense>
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

describe('lazy templates (task 9.1)', () => {
  // The shared test setup does not register Testing Library's
  // automatic cleanup, so unmount explicitly like the other suites.
  afterEach(() => cleanup());

  it('shows the skeleton while the Dashboard loads, then the dashboard', { timeout: 30000 }, async () => {
    renderLazy(
      <LazyDashboardTemplate />,
      createMuiDefaultProject(),
    );
    expect(screen.getByTestId('template-skeleton')).toBeInTheDocument();
    await screen.findByText('Plan about to expire', {}, { timeout: 15_000 });
    expect(screen.queryByTestId('template-skeleton')).not.toBeInTheDocument();
    expect(screen.getByText('Sitemark-web')).toBeInTheDocument();
  });

  it('shows the skeleton while the Marketing page loads, then the page', { timeout: 30000 }, async () => {
    renderLazy(
      <LazyMarketingPageTemplate />,
      createMuiDefaultProject(),
    );
    expect(screen.getByTestId('template-skeleton')).toBeInTheDocument();
    await screen.findByText(
      'Trusted by the best companies',
      {},
      { timeout: 15_000 },
    );
    expect(screen.queryByTestId('template-skeleton')).not.toBeInTheDocument();
    expect(screen.getByText('products')).toBeInTheDocument();
  });

  it('shows the skeleton while the Checkout loads, then the checkout', { timeout: 30000 }, async () => {
    renderLazy(
      <LazyCheckoutTemplate />,
      createMuiDefaultProject(),
    );
    expect(screen.getByTestId('template-skeleton')).toBeInTheDocument();
    await screen.findByText(
      'Use this address for payment details',
      {},
      { timeout: 15_000 },
    );
    expect(screen.queryByTestId('template-skeleton')).not.toBeInTheDocument();
    expect(screen.getByText('Professional plan')).toBeInTheDocument();
  });

  it('shows the skeleton while the Sign-in loads, then the sign-in', { timeout: 30000 }, async () => {
    renderLazy(
      <LazySignInTemplate />,
      createMuiDefaultProject(),
    );
    expect(screen.getByTestId('template-skeleton')).toBeInTheDocument();
    await screen.findByRole(
      'heading',
      { name: 'Sign in' },
      { timeout: 15_000 },
    );
    expect(screen.queryByTestId('template-skeleton')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });

  it('shows the skeleton while the Sign-in side loads, then the sign-in side', { timeout: 30000 }, async () => {
    renderLazy(
      <LazySignInSideTemplate />,
      createMuiDefaultProject(),
    );
    expect(screen.getByTestId('template-skeleton')).toBeInTheDocument();
    await screen.findByText(
      'Adaptable performance',
      {},
      { timeout: 15_000 },
    );
    expect(screen.queryByTestId('template-skeleton')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });

  it('shows the skeleton while the Sign-up loads, then the sign-up', { timeout: 30000 }, async () => {
    renderLazy(
      <LazySignUpTemplate />,
      createMuiDefaultProject(),
    );
    expect(screen.getByTestId('template-skeleton')).toBeInTheDocument();
    await screen.findByRole(
      'heading',
      { name: 'Sign up' },
      { timeout: 15_000 },
    );
    expect(screen.queryByTestId('template-skeleton')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Full name')).toBeInTheDocument();
  });

  it('shows the skeleton while the Blog loads, then the blog', { timeout: 30000 }, async () => {
    renderLazy(
      <LazyBlogTemplate />,
      createMuiDefaultProject(),
    );
    expect(screen.getByTestId('template-skeleton')).toBeInTheDocument();
    await screen.findByRole(
      'heading',
      { name: 'Blog' },
      { timeout: 15_000 },
    );
    expect(screen.queryByTestId('template-skeleton')).not.toBeInTheDocument();
    expect(screen.getByText('Latest')).toBeInTheDocument();
  });

  it('shows the skeleton while the CRUD dashboard loads, then the employees list', { timeout: 30000 }, async () => {
    renderLazy(
      <LazyCrudDashboardTemplate />,
      createMuiDefaultProject(),
    );
    expect(screen.getByTestId('template-skeleton')).toBeInTheDocument();
    await screen.findByRole(
      'heading',
      { name: 'Employees' },
      { timeout: 15_000 },
    );
    expect(screen.queryByTestId('template-skeleton')).not.toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: 'Name' }),
    ).toBeInTheDocument();
  });

  it('flows a changed primary token through the lazy boundary to the Dashboard', { timeout: 30000 }, async () => {
    // The Default preset carries no button recipe, so the dashboard's
    // contained primary button takes its background straight from the
    // primary token; a distinctive primary proves the token reaches
    // the template across the lazy boundary.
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
    renderLazy(<LazyDashboardTemplate />, project);
    await screen.findByText('Plan about to expire', {}, { timeout: 15_000 });
    expect(documentStyles()).toContain('--mui-palette-primary-main:#123456');
    const cta = screen.getByRole('button', { name: 'Get the discount' });
    expect(rulesFor(cta)).toContain('--mui-palette-primary-main');
  });
});
