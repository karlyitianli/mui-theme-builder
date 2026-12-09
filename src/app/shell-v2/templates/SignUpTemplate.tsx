import SignUp from './sign-up/SignUp';

// The MUI Sign-up template port (item 58): the official
// template from mui/material-ui v9.6.0, ported under sign-up/
// in a folder tree mirroring the source (components/). It renders
// inside the Templates view's PreviewProvider, under the selected
// project theme alone: the source's AppTheme, CssBaseline, and
// ColorModeSelect were not ported, and the template carries no
// light/dark toggle of its own. Containment adaptations (the
// pane-height container instead of the source's viewport height,
// and the container's position: relative scoping its gradient)
// are marked in the ported files themselves. The source references
// no image asset, only the inline-SVG icons in
// components/CustomIcons.tsx, so none is added.
export function SignUpTemplate() {
  return <SignUp />;
}
