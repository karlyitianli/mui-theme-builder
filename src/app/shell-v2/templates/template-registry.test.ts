import { describe, expect, it } from 'vitest';

import {
  LazyBlogTemplate,
  LazyCheckoutTemplate,
  LazyCrudDashboardTemplate,
  LazyDashboardTemplate,
  LazyMarketingPageTemplate,
  LazySignInSideTemplate,
  LazySignInTemplate,
  LazySignUpTemplate,
} from './templates-lazy';
import { DEFAULT_TEMPLATE_ID, TEMPLATE_ENTRIES } from './template-registry';

// Task 2.6: the registry is the picker's source of truth, so its
// order and wiring are pinned here, not only through the dropdown.
describe('template registry (task 2.6)', () => {
  it('lists the eight free templates in the order mui.com lists them', () => {
    expect(TEMPLATE_ENTRIES.map((entry) => entry.name)).toEqual([
      'Dashboard',
      'Marketing page',
      'Checkout',
      'Sign-in',
      'Sign-in side',
      'Sign-up',
      'Blog',
      'CRUD dashboard',
    ]);
  });

  it('wires all eight templates to components, Dashboard as the default selection', () => {
    const dashboard = TEMPLATE_ENTRIES.find(
      (entry) => entry.id === DEFAULT_TEMPLATE_ID,
    );
    expect(dashboard?.name).toBe('Dashboard');
    expect(dashboard?.component).toBe(LazyDashboardTemplate);
    // The Marketing page port (task 2.3 follow-up) wires the second
    // entry, the Checkout port (item 55) the third, the Sign-in
    // port (item 56) the fourth, the Sign-in side port (item 57)
    // the fifth, the Sign-up port (item 58) the sixth, the Blog
    // port (item 59) the seventh, and the CRUD dashboard port
    // (item 60) the eighth; no entry is coming soon. All entries
    // are the lazy components (task 9.1), not the static wrappers,
    // so the template code stays out of the main chunk.
    expect(
      TEMPLATE_ENTRIES.find((entry) => entry.id === 'marketing-page')
        ?.component,
    ).toBe(LazyMarketingPageTemplate);
    expect(
      TEMPLATE_ENTRIES.find((entry) => entry.id === 'checkout')?.component,
    ).toBe(LazyCheckoutTemplate);
    expect(
      TEMPLATE_ENTRIES.find((entry) => entry.id === 'sign-in')?.component,
    ).toBe(LazySignInTemplate);
    expect(
      TEMPLATE_ENTRIES.find((entry) => entry.id === 'sign-in-side')
        ?.component,
    ).toBe(LazySignInSideTemplate);
    expect(
      TEMPLATE_ENTRIES.find((entry) => entry.id === 'sign-up')?.component,
    ).toBe(LazySignUpTemplate);
    expect(
      TEMPLATE_ENTRIES.find((entry) => entry.id === 'blog')?.component,
    ).toBe(LazyBlogTemplate);
    expect(
      TEMPLATE_ENTRIES.find((entry) => entry.id === 'crud-dashboard')
        ?.component,
    ).toBe(LazyCrudDashboardTemplate);
    for (const entry of TEMPLATE_ENTRIES) {
      expect(entry.component).toBeDefined();
    }
  });
});
