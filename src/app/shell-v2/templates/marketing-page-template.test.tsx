import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  createDefaultProject,
  createMuiDefaultProject,
  type ThemeProject,
} from '../../../domain/project';
import { PreviewProvider } from '../../../preview/PreviewProvider';
import { MarketingPageTemplate } from './MarketingPageTemplate';

// Task 2.3 follow-up: the ported MUI Marketing page template mounts
// under the project theme (the same PreviewProvider arrangement the
// Templates tab uses) and shows its key sections. The assertions read
// text, roles, and image sources, not pixels: the remote hero and
// feature images do not load in jsdom, so the image boxes render
// empty, which is what the content call expects (an asset the builder
// does not serve renders its empty fallback). The testimonial
// avatars point at /static/images/avatar/N.jpg, also unserved, the
// same call as the Dashboard port's avatar.
function renderMarketing(
  project: ThemeProject,
  mode: 'light' | 'dark' = 'light',
) {
  return render(
    <PreviewProvider mode={mode} project={project}>
      <MarketingPageTemplate />
    </PreviewProvider>,
  );
}

function documentStyles(): string {
  return Array.from(document.querySelectorAll('style'))
    .map((element) => element.textContent ?? '')
    .join('\n');
}

function rulesFor(element: Element): string {
  const css = documentStyles();
  return (element.className?.split(' ') ?? [])
    .filter((cls) => cls.startsWith('css-'))
    .map((cls) => {
      const match = css.match(new RegExp(`\\.${cls}\\{[^}]*\\}`));
      return match?.[0] ?? '';
    })
    .join('\n');
}

function expectMarketingRegions(container: HTMLElement) {
  // App bar: the nav buttons, the sign-in and sign-up actions, and
  // the mobile menu button. The bar carries no mode toggle of its
  // own (task 2.3 pattern): the source's color mode dropdown is the
  // one element marked data-screenshot="toggle-mode", and the port
  // never renders it.
  expect(screen.getByRole('button', { name: 'Features' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sign up' })).toBeInTheDocument();
  // The mobile menu button is display: none at the md breakpoint
  // and up, which is jsdom's viewport, so the role query excludes
  // it as hidden; read it from the DOM instead.
  expect(
    container.querySelector('button[aria-label="Menu button"]'),
  ).not.toBeNull();
  expect(container.querySelector('[data-screenshot="toggle-mode"]')).toBeNull();

  // Hero: the headline, the subcopy, the email capture, and the
  // call to action (a second "Start now" lives on the Professional
  // pricing tier, so the hero's is read from the pair).
  expect(screen.getByText('products')).toBeInTheDocument();
  expect(
    screen.getByText('Explore our cutting-edge dashboard, delivering high-quality solutions tailored to your needs. Elevate your experience with top-tier features and services.'),
  ).toBeInTheDocument();
  expect(
    screen.getAllByPlaceholderText('Your email address'),
  ).toHaveLength(2);
  expect(screen.getAllByRole('button', { name: 'Start now' })).toHaveLength(2);

  // Logo collection, features, and testimonials.
  expect(
    screen.getByText('Trusted by the best companies'),
  ).toBeInTheDocument();
  expect(screen.getByText('Product features')).toBeInTheDocument();
  // Each feature title renders twice: once in the desktop list and
  // once in the mobile layout's chips, both present in the DOM.
  // 'Dashboard' renders a third time, in the mobile layout's
  // selected-feature card, because it is selected by default.
  expect(screen.getAllByText('Dashboard')).toHaveLength(3);
  for (const title of ['Mobile integration', 'Available on all platforms']) {
    expect(screen.getAllByText(title)).toHaveLength(2);
  }
  expect(
    screen.getByRole('heading', { name: 'Testimonials' }),
  ).toBeInTheDocument();
  expect(screen.getByText('Remy Sharp')).toBeInTheDocument();
  expect(screen.getByText('Daniel Wolf')).toBeInTheDocument();

  // Highlights, pricing, FAQ, and footer.
  expect(
    screen.getByRole('heading', { name: 'Highlights' }),
  ).toBeInTheDocument();
  expect(screen.getByText('Adaptable performance')).toBeInTheDocument();
  expect(screen.getByText('Precision in every detail')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Pricing' })).toBeInTheDocument();
  expect(screen.getByText('Professional')).toBeInTheDocument();
  expect(screen.getByText('$15')).toBeInTheDocument();
  expect(screen.getByText('Sign up for free')).toBeInTheDocument();
  expect(screen.getByText('Contact us')).toBeInTheDocument();
  expect(screen.getByText('Frequently asked questions')).toBeInTheDocument();
  expect(
    screen.getByText(
      'How do I contact customer support if I have a question or issue?',
    ),
  ).toBeInTheDocument();
  expect(screen.getByText('Join the newsletter')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Subscribe' })).toBeInTheDocument();
  expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
}

describe('MarketingPageTemplate (task 2.3 follow-up)', () => {
  // The shared test setup does not register Testing Library's
  // automatic cleanup, so unmount explicitly like the other suites.
  afterEach(() => cleanup());

  it(
    'renders the marketing regions under the Black preset',
    { timeout: 30000 },
    () => {
      const { container } = renderMarketing(createDefaultProject());
      expectMarketingRegions(container);
      // The logo collection follows the scheme through
      // useColorScheme: the light logos in light mode.
      const logo = screen.getByAltText('Fake company number 1');
      expect(logo.getAttribute('src')).toContain('Sydney-black.svg');
    },
  );

  it(
    'renders the marketing regions under the Default (MUI) preset',
    { timeout: 30000 },
    () => {
      const { container } = renderMarketing(createMuiDefaultProject());
      expectMarketingRegions(container);
      const logo = screen.getByAltText('Fake company number 1');
      expect(logo.getAttribute('src')).toContain('Sydney-black.svg');
    },
  );

  it(
    'renders the marketing regions in dark mode, with the dark logos',
    { timeout: 30000 },
    () => {
      const { container } = renderMarketing(createDefaultProject(), 'dark');
      expectMarketingRegions(container);
      const logo = screen.getByAltText('Fake company number 1');
      expect(logo.getAttribute('src')).toContain('Sydney-white.svg');
    },
  );

  it(
    'flows a changed primary token through to the hero call to action',
    { timeout: 30000 },
    () => {
      // The Default preset carries no button recipe, so the hero's
      // contained primary button takes its background straight from
      // the primary token; a distinctive primary proves the token
      // reaches the template.
      const base = createMuiDefaultProject();
      const project: ThemeProject = {
        ...base,
        colorSchemes: {
          ...base.colorSchemes,
          light: {
            ...base.colorSchemes.light,
            palette: {
              ...base.colorSchemes.light?.palette,
              primary: {
                ...base.colorSchemes.light?.palette?.primary,
                main: '#123456',
              },
            },
          },
        },
      };
      renderMarketing(project);
      expect(documentStyles()).toContain('--mui-palette-primary-main:#123456');
      const cta = screen.getAllByRole('button', { name: 'Start now' })[0];
      expect(rulesFor(cta)).toContain('--mui-palette-primary-main');
    },
  );

  it(
    'keeps the testimonial logos inside their cards',
    { timeout: 30000 },
    () => {
      // Item 51, bug 2a: the footer row had no right inset, so each
      // logo's rightmost glyphs touched the card border and read as
      // cut off (the logos themselves render their full 64px width;
      // the defect is the flush edge, not an overflow). The row now
      // pads 2 spacing units on the right, the same 16px inset the
      // CardContent text and the CardHeader carry on the left, and
      // the logo never shrinks below its 64px width. jsdom has no
      // layout, so the pin reads the generated rules and the inline
      // style, not pixels; the screenshot is the visual check. The
      // runtime theme emits spacing as a calc over --mui-spacing
      // (2 units, 16px at the 8px default), not a literal.
      renderMarketing(createDefaultProject());
      const logo = screen.getByAltText('Logo 1');
      expect(logo.style.flexShrink).toBe('0');
      const footer = logo.parentElement;
      expect(footer).not.toBeNull();
      expect(rulesFor(footer!)).toContain(
        'padding-right:calc(2 * var(--mui-spacing))',
      );
    },
  );

  it(
    'gives the Recommended badge a light surface on the dark Professional tier',
    { timeout: 30000 },
    () => {
      // Item 51, bug 2b: the default Chip draws near-black text on a
      // black 8% wash, about 2.6:1 contrast on the Professional
      // card's dark gradient in either mode, nearly unreadable. The
      // badge now carries an explicit white surface with dark text
      // and icon. The runtime theme emits palette values as CSS
      // variables (common.white is #fff, grey.900 is #212121), so
      // the pin reads the variable references. The icon rule is a
      // descendant selector, which rulesFor does not capture, so it
      // is read from the document styles directly.
      renderMarketing(createDefaultProject());
      const chip = screen.getByText('Recommended').closest('.MuiChip-root');
      expect(chip).not.toBeNull();
      const chipRules = rulesFor(chip!);
      expect(chipRules).toContain(
        'background-color:var(--mui-palette-common-white)',
      );
      expect(chipRules).toContain('color:var(--mui-palette-grey-900)');
      expect(documentStyles()).toMatch(
        /\.MuiChip-icon\{color:var\(--mui-palette-grey-900\)/,
      );
    },
  );
});
