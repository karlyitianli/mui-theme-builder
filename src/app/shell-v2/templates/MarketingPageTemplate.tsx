import MarketingPage from './marketing-page/MarketingPage';

// The MUI Marketing page template port (task 2.3 follow-up): the
// official template from mui/material-ui v9.6.0, ported under
// marketing-page/ in a folder tree mirroring the source
// (components/). It renders inside the Templates view's
// PreviewProvider, under the selected project theme alone: the
// source's AppTheme, themePrimitives, and CssBaseline were not
// ported, and the template carries no light/dark toggle of its own.
// Containment adaptations (the relative root, the absolute app bar)
// are marked in the ported files themselves.
export function MarketingPageTemplate() {
  return <MarketingPage />;
}
