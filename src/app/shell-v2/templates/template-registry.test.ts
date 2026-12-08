import { describe, expect, it } from 'vitest';

import { DashboardTemplate } from './DashboardTemplate';
import { MarketingPageTemplate } from './MarketingPageTemplate';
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

  it('wires Dashboard and Marketing page to components, Dashboard as the default selection', () => {
    const dashboard = TEMPLATE_ENTRIES.find(
      (entry) => entry.id === DEFAULT_TEMPLATE_ID,
    );
    expect(dashboard?.name).toBe('Dashboard');
    expect(dashboard?.component).toBe(DashboardTemplate);
    // The Marketing page port (task 2.3 follow-up) wires the second
    // entry; the other six stay unbuilt.
    expect(
      TEMPLATE_ENTRIES.find((entry) => entry.id === 'marketing-page')
        ?.component,
    ).toBe(MarketingPageTemplate);
    for (const entry of TEMPLATE_ENTRIES) {
      if (entry.id !== DEFAULT_TEMPLATE_ID && entry.id !== 'marketing-page') {
        expect(entry.component).toBeUndefined();
      }
    }
  });
});
