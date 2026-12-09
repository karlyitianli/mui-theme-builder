import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import AppAppBar from './components/AppAppBar';
import MainContent from './components/MainContent';
import Latest from './components/Latest';
import Footer from './components/Footer';

// Port of the official MUI Blog template (mui/material-ui v9.6.0,
// docs/data/material/getting-started/templates/blog). The folder
// mirrors the source tree (components/), the same shape as the
// Dashboard port (task 2.3) and the Marketing page port.
//
// Karl's decisions shape the frame, as for the other template ports:
// the template renders under the selected project theme alone, so the
// source's AppTheme wrapper, its themePrimitives, and its CssBaseline
// (the preview context already provides the baseline) are not
// ported, and the template carries no light/dark toggle of its own.
// The root is position: relative, so the app bar's absolute
// positioning (AppAppBar) scopes to this template instead of the
// viewport; nothing escapes the preview pane. The root is a column
// flex container, not just a relative box: the main Container's
// my: 16 top margin would otherwise collapse through the relative
// root and the absolute app bar would overlap the "Blog" heading,
// so the flex formatting context keeps the margin inside the root
// and the 128px gap clears the bar, as the source intends. The post
// images are plain theme-colored blocks instead of the source's
// picsum.photos hotlinks; see MainContent.tsx.
export default function Blog() {
  return (
    <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column' }}>
      <AppAppBar />
      <Container
        maxWidth="lg"
        component="main"
        sx={{ display: 'flex', flexDirection: 'column', my: 16, gap: 4 }}
      >
        <MainContent />
        <Latest />
      </Container>
      <Footer />
    </Box>
  );
}
