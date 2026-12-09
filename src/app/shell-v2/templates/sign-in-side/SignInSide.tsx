import Stack from '@mui/material/Stack';
import SignInCard from './components/SignInCard';
import Content from './components/Content';

// Port of the official MUI Sign-in side template (mui/material-ui
// v9.6.0, docs/data/material/getting-started/templates/sign-in-side),
// item 57. The folder mirrors the source tree (components/), the
// same shape as the Dashboard, Marketing page, Checkout, and Sign-in
// ports.
//
// Karl's decisions shape the frame, as for the earlier ports: the
// template renders under the selected project theme alone, so the
// source's AppTheme wrapper, its CssBaseline (the preview context
// already provides the baseline), and its ColorModeSelect are not
// ported, and the template carries no light/dark toggle of its own;
// the builder's toggle governs. The source's disableCustomTheme
// prop only fed AppTheme, so it is gone too.
//
// Containment adaptations, marked below: the outer stack sizes to
// the preview pane instead of the viewport (100% in place of the
// source's calc((1 - var(--template-frame-height, 0)) * 100%);
// the var is inert outside the mui.com frame and resolves to 0, so
// the calc already equals 100% there), and its 40px top margin,
// which clears the mui.com docs frame, is 0 in the pane, so the
// stack fits the pane instead of overflowing it by 40px. The stack
// is position: relative so its ::before radial gradient is scoped
// to the stack instead of the nearest positioned ancestor up the
// shell, as item 56 does for the Sign-in container.
//
// No background image: the v9.6.0 source's side panel is the
// Content component, a text-only list of four feature items; it
// references no image, so nothing is invented or substituted.
// Content and mock data are as-is, including the validation
// messages, the social sign-in buttons, and the "Sign up" link to
// the mui.com docs page.

export default function SignInSide() {
  return (
    <Stack
      direction="column"
      component="main"
      sx={[
        {
          justifyContent: 'center',
          // Containment: the source sizes the stack to the viewport
          // and leaves a 40px top margin to clear the mui.com docs
          // frame; neither has meaning inside the preview pane, so
          // the stack is 100% tall with no top margin and fits the
          // pane. position: relative scopes the ::before gradient
          // below to this stack; the source has no positioned
          // ancestor of its own, so on mui.com the gradient fills
          // the page, and here it fills the pane.
          position: 'relative',
          height: '100%',
          marginTop: 0,
          minHeight: '100%',
        },
        (theme) => ({
          '&::before': {
            content: '""',
            display: 'block',
            position: 'absolute',
            zIndex: -1,
            inset: 0,
            backgroundImage:
              'radial-gradient(ellipse at 50% 50%, hsl(210, 100%, 97%), hsl(0, 0%, 100%))',
            backgroundRepeat: 'no-repeat',
            ...theme.applyStyles('dark', {
              backgroundImage:
                'radial-gradient(at 50% 50%, hsla(210, 100%, 16%, 0.5), hsl(220, 30%, 5%))',
            }),
          },
        }),
      ]}
    >
      <Stack
        direction={{ xs: 'column-reverse', md: 'row' }}
        sx={{
          justifyContent: 'center',
          gap: { xs: 6, sm: 12 },
          p: 2,
          mx: 'auto',
        }}
      >
        <Stack
          direction={{ xs: 'column-reverse', md: 'row' }}
          sx={{
            justifyContent: 'center',
            gap: { xs: 6, sm: 12 },
            p: { xs: 2, sm: 4 },
            m: 'auto',
          }}
        >
          <Content />
          <SignInCard />
        </Stack>
      </Stack>
    </Stack>
  );
}
