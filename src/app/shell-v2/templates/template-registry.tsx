import type { ComponentType } from 'react';

import { DashboardTemplate } from './DashboardTemplate';
import { MarketingPageTemplate } from './MarketingPageTemplate';

// The Templates tab's registry (task 2.6): MUI's free templates in
// the order the mui.com templates page lists them
// (https://mui.com/material-ui/getting-started/templates/#free-templates).
// An entry with a component renders beneath the picker; an entry
// without one is listed as coming soon and cannot be selected.
// Adding a template is one new entry plus its component; the picker
// and the render area need no changes.
export interface TemplateEntry {
  component?: ComponentType;
  id: string;
  name: string;
}

export const TEMPLATE_ENTRIES: TemplateEntry[] = [
  { id: 'dashboard', name: 'Dashboard', component: DashboardTemplate },
  { id: 'marketing-page', name: 'Marketing page', component: MarketingPageTemplate },
  { id: 'checkout', name: 'Checkout' },
  { id: 'sign-in', name: 'Sign-in' },
  { id: 'sign-in-side', name: 'Sign-in side' },
  { id: 'sign-up', name: 'Sign-up' },
  { id: 'blog', name: 'Blog' },
  { id: 'crud-dashboard', name: 'CRUD dashboard' },
];

export const DEFAULT_TEMPLATE_ID = 'dashboard';
