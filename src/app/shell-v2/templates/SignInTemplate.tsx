import SignIn from './sign-in/SignIn';

// The MUI Sign-in template port (task 2.3 follow-up, item 56): the
// official template from mui/material-ui v9.6.0, ported under
// sign-in/ in a folder tree mirroring the source (components/). It
// renders inside the Templates view's PreviewProvider, under the
// selected project theme alone: the source's AppTheme, CssBaseline,
// and ColorModeSelect were not ported, and the template carries no
// light/dark toggle of its own. Containment adaptations (the
// pane-height container instead of the source's viewport height,
// and the container's position: relative scoping its gradient)
// are marked in the ported files themselves.
export function SignInTemplate() {
  return <SignIn />;
}
