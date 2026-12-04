import { alpha } from '@mui/material/styles';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import AppNavbar from './components/AppNavbar';
import Header from './components/Header';
import MainGrid from './components/MainGrid';
import SideMenu from './components/SideMenu';

// Port of the official MUI Dashboard template (mui/material-ui
// v9.6.0, docs/data/material/getting-started/templates/dashboard),
// task 2.3. The folder mirrors the source tree (components/,
// internals/) so future template ports follow the same shape.
//
// Karl's decisions shape the frame: the template renders under the
// selected project theme, so the source's AppTheme wrapper, its
// themePrimitives, its CssBaseline (the preview context already
// provides the baseline), and its MUI X theme customizations are not
// ported; the project theme alone styles it. Containment adaptations
// live in AppNavbar (absolute instead of fixed, scoped to this root)
// and SideMenu (an in-flow sidebar instead of the fixed-paper
// permanent drawer), so nothing positions against the viewport or
// escapes the preview pane.
export default function Dashboard() {
  return (
    <Box sx={{ display: 'flex', position: 'relative' }}>
      <SideMenu />
      <AppNavbar />
      {/* Main content */}
      <Box
        component="main"
        sx={(theme) => ({
          flexGrow: 1,
          backgroundColor: theme.vars
            ? `rgba(${theme.vars.palette.background.defaultChannel} / 1)`
            : alpha(theme.palette.background.default, 1),
          overflow: 'auto',
        })}
      >
        <Stack
          spacing={2}
          sx={{
            alignItems: 'center',
            mx: 3,
            pb: 5,
            mt: { xs: 8, md: 0 },
          }}
        >
          <Header />
          <MainGrid />
        </Stack>
      </Box>
    </Box>
  );
}
