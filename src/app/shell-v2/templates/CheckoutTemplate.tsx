import Checkout from './checkout/Checkout';

// The MUI Checkout template port (task 2.3 follow-up, item 55): the
// official template from mui/material-ui v9.6.0, ported under
// checkout/ in a folder tree mirroring the source (components/). It
// renders inside the Templates view's PreviewProvider, under the
// selected project theme alone: the source's AppTheme, CssBaseline,
// and ColorModeIconDropdown were not ported, and the template
// carries no light/dark toggle of its own. Containment adaptations
// (the pane-height grid instead of the source's viewport height)
// are marked in the ported files themselves.
export function CheckoutTemplate() {
  return <Checkout />;
}
