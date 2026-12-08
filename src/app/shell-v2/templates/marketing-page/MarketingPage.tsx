import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import AppAppBar from './components/AppAppBar';
import Hero from './components/Hero';
import LogoCollection from './components/LogoCollection';
import Highlights from './components/Highlights';
import Pricing from './components/Pricing';
import Features from './components/Features';
import Testimonials from './components/Testimonials';
import FAQ from './components/FAQ';
import Footer from './components/Footer';

// Port of the official MUI Marketing page template (mui/material-ui
// v9.6.0, docs/data/material/getting-started/templates/marketing-page;
// upstream it is called landing-page, the picker calls it Marketing
// page). The folder mirrors the source tree (components/), the same
// shape as the Dashboard port (task 2.3).
//
// Karl's decisions shape the frame, as for the Dashboard port: the
// template renders under the selected project theme alone, so the
// source's AppTheme wrapper, its themePrimitives, and its CssBaseline
// (the preview context already provides the baseline) are not
// ported, and the template carries no light/dark toggle of its own.
// The root is position: relative, so the app bar's absolute
// positioning (AppAppBar) scopes to this template instead of the
// viewport; nothing escapes the preview pane.
export default function MarketingPage() {
  return (
    <Box sx={{ position: 'relative' }}>
      <AppAppBar />
      <Hero />
      <div>
        <LogoCollection />
        <Features />
        <Divider />
        <Testimonials />
        <Divider />
        <Highlights />
        <Divider />
        <Pricing />
        <Divider />
        <FAQ />
        <Divider />
        <Footer />
      </div>
    </Box>
  );
}
