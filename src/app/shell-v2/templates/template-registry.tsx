import type { ComponentType } from 'react';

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

// The Templates tab's registry (task 2.6): MUI's free templates in
// the order the mui.com templates page lists them
// (https://mui.com/material-ui/getting-started/templates/#free-templates).
// An entry with a component renders beneath the picker; an entry
// without one is listed as coming soon and cannot be selected.
// All eight free templates are built as of item 60, so no entry is
// coming soon. Adding a template is one new entry plus its
// component; the picker and the render area need no changes.
//
// The built entries point at the lazy components (task 9.1), so the
// template code loads on demand instead of riding in the main chunk;
// the Suspense boundary at the Templates render site shows the
// full-area skeleton while a chunk loads.
export interface TemplateEntry {
  component?: ComponentType;
  id: string;
  name: string;
}

export const TEMPLATE_ENTRIES: TemplateEntry[] = [
  { id: 'dashboard', name: 'Dashboard', component: LazyDashboardTemplate },
  { id: 'marketing-page', name: 'Marketing page', component: LazyMarketingPageTemplate },
  { id: 'checkout', name: 'Checkout', component: LazyCheckoutTemplate },
  { id: 'sign-in', name: 'Sign-in', component: LazySignInTemplate },
  { id: 'sign-in-side', name: 'Sign-in side', component: LazySignInSideTemplate },
  { id: 'sign-up', name: 'Sign-up', component: LazySignUpTemplate },
  { id: 'blog', name: 'Blog', component: LazyBlogTemplate },
  { id: 'crud-dashboard', name: 'CRUD dashboard', component: LazyCrudDashboardTemplate },
];

export const DEFAULT_TEMPLATE_ID = 'dashboard';
