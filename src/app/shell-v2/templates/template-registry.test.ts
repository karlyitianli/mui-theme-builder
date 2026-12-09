import { describe, expect, it } from 'vitest';

import {
  LazyCheckoutTemplate,
  LazyDashboardTemplate,
  LazyMarketingPageTemplate,
  LazySignInTemplate,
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

  it('wires Dashboard, Marketing page, Checkout, and Sign-in to components, Dashboard as the default selection', () => {
    const dashboard = TEMPLATE_ENTRIES.find(
      (entry) => entry.id === DEFAULT_TEMPLATE_ID,
    );
    expect(dashboard?.name).toBe('Dashboard');
    expect(dashboard?.component).toBe(LazyDashboardTemplate);
    // The Marketing page port (task 2.3 follow-up) wires the second
    // entry, the Checkout port (item 55) the third, and the Sign-in
    // port (item 56) the fourth; the other four stay unbuilt. All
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
    for (const entry of TEMPLATE_ENTRIES) {
      if (
        entry.id !== DEFAULT_TEMPLATE_ID &&
        entry.id !== 'marketing-page' &&
        entry.id !== 'checkout' &&
        entry.id !== 'sign-in'
      ) {
        expect(entry.component).toBeUndefined();
      }
    }
  });
});
