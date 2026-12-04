import { describe, expect, it } from 'vitest';

import { DashboardTemplate } from './DashboardTemplate';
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

  it('wires only Dashboard to a component, as the default selection', () => {
    const dashboard = TEMPLATE_ENTRIES.find(
      (entry) => entry.id === DEFAULT_TEMPLATE_ID,
    );
    expect(dashboard?.name).toBe('Dashboard');
    expect(dashboard?.component).toBe(DashboardTemplate);
    for (const entry of TEMPLATE_ENTRIES) {
      if (entry.id !== DEFAULT_TEMPLATE_ID) {
        expect(entry.component).toBeUndefined();
      }
    }
  });
});
