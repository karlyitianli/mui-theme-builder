import SignInSide from './sign-in-side/SignInSide';

// The MUI Sign-in side template port (item 57): the official
// template from mui/material-ui v9.6.0, ported under sign-in-side/
// in a folder tree mirroring the source (components/). It renders
// inside the Templates view's PreviewProvider, under the selected
// project theme alone: the source's AppTheme, CssBaseline, and
// ColorModeSelect were not ported, and the template carries no
// light/dark toggle of its own. Containment adaptations (the
// pane-height stack instead of the source's viewport height and
// docs-frame top margin, and the stack's position: relative scoping
// its gradient) are marked in the ported files themselves. The side
// panel is the source's text-only Content component; it references
// no background image, so none is added.
export function SignInSideTemplate() {
  return <SignInSide />;
}
