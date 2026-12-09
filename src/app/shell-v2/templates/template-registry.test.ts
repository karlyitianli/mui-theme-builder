import { describe, expect, it } from 'vitest';

import {
  LazyBlogTemplate,
  LazyCheckoutTemplate,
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

  it('wires Dashboard, Marketing page, Checkout, Sign-in, Sign-in side, Sign-up, and Blog to components, Dashboard as the default selection', () => {
    const dashboard = TEMPLATE_ENTRIES.find(
      (entry) => entry.id === DEFAULT_TEMPLATE_ID,
    );
    expect(dashboard?.name).toBe('Dashboard');
    expect(dashboard?.component).toBe(LazyDashboardTemplate);
    // The Marketing page port (task 2.3 follow-up) wires the second
    // entry, the Checkout port (item 55) the third, the Sign-in
    // port (item 56) the fourth, the Sign-in side port (item 57)
    // the fifth, the Sign-up port (item 58) the sixth, and the Blog
    // port (item 59) the seventh; the other one stays unbuilt. All
    // built entries are the lazy components (task 9.1), not the
    // static wrappers, so the template code stays out of the main
    // chunk.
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
    for (const entry of TEMPLATE_ENTRIES) {
      if (
        entry.id !== DEFAULT_TEMPLATE_ID &&
        entry.id !== 'marketing-page' &&
        entry.id !== 'checkout' &&
        entry.id !== 'sign-in' &&
        entry.id !== 'sign-in-side' &&
        entry.id !== 'sign-up' &&
        entry.id !== 'blog'
      ) {
        expect(entry.component).toBeUndefined();
      }
    }
  });
});
