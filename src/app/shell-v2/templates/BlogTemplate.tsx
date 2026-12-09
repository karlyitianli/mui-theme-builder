import Blog from './blog/Blog';

// The MUI Blog template port (item 59): the official template
// from mui/material-ui v9.6.0, ported under blog/ in a folder tree
// mirroring the source (components/). It renders inside the
// Templates view's PreviewProvider, under the selected project
// theme alone: the source's AppTheme, CssBaseline, and
// ColorModeIconDropdown were not ported, and the template carries no
// light/dark toggle of its own. Containment adaptations (the
// absolute app bar scoped to the relative Blog root, and the plain
// theme-colored blocks in place of the source's picsum.photos
// hotlinks) are marked in the ported files themselves.
export function BlogTemplate() {
  return <Blog />;
}
