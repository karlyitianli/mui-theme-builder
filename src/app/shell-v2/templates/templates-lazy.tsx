import { lazy } from 'react';
import { Box, Skeleton } from '@mui/material';

// The lazy entry points for the template registry (task 9.1). The
// registry imports this module statically, but the module itself only
// holds the React.lazy calls, so the Dashboard, Marketing page,
// Checkout, Sign-in, Sign-in side, Sign-up, Blog, and CRUD dashboard
// code, and the @mui/x-* packages only the
// Dashboard imports, split into their own chunks, fetched when the
// Templates tab first mounts a template. It lives apart from the
// registry
// because the registry file exports data, not components, and the
// linter (react-refresh/only-export-components) keeps it that way,
// the same split mui-x-lazy.tsx makes for the Data Grid demo.
//
// The fallback is a full-area skeleton for the Templates tab: an app
// bar bar plus a large content block, the MUI X section's 360px
// Skeleton pattern scaled up, since a template chunk is about 1 MB
// and takes seconds on a slow connection. It carries a test id so
// the loading state is assertable.
export const LazyDashboardTemplate = lazy(() =>
  import('./DashboardTemplate').then((module) => ({
    default: module.DashboardTemplate,
  })),
);

export const LazyMarketingPageTemplate = lazy(() =>
  import('./MarketingPageTemplate').then((module) => ({
    default: module.MarketingPageTemplate,
  })),
);

export const LazyCheckoutTemplate = lazy(() =>
  import('./CheckoutTemplate').then((module) => ({
    default: module.CheckoutTemplate,
  })),
);

export const LazySignInTemplate = lazy(() =>
  import('./SignInTemplate').then((module) => ({
    default: module.SignInTemplate,
  })),
);

export const LazySignInSideTemplate = lazy(() =>
  import('./SignInSideTemplate').then((module) => ({
    default: module.SignInSideTemplate,
  })),
);

export const LazySignUpTemplate = lazy(() =>
  import('./SignUpTemplate').then((module) => ({
    default: module.SignUpTemplate,
  })),
);

export const LazyBlogTemplate = lazy(() =>
  import('./BlogTemplate').then((module) => ({
    default: module.BlogTemplate,
  })),
);

export const LazyCrudDashboardTemplate = lazy(() =>
  import('./CrudDashboardTemplate').then((module) => ({
    default: module.CrudDashboardTemplate,
  })),
);

export function TemplateSkeleton() {
  return (
    <Box
      data-testid="template-skeleton"
      sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
    >
      <Skeleton variant="rectangular" height={56} />
      <Skeleton variant="rectangular" height={600} />
    </Box>
  );
}
