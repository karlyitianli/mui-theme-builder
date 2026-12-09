import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  createDefaultProject,
  createMuiDefaultProject,
  type ThemeProject,
} from '../../../domain/project';
import { PreviewProvider } from '../../../preview/PreviewProvider';
import { BlogTemplate } from './BlogTemplate';

// Item 59: the ported MUI Blog template mounts under the project
// theme (the same PreviewProvider arrangement the Templates tab
// uses) and shows its key regions: the app bar with its nav and
// sign-in/sign-up buttons, the featured post grid with its plain
// image blocks, the Latest article list, and the footer with its
// newsletter signup. The assertions read text, roles, and labels,
// not pixels.
function renderBlog(
  project: ThemeProject,
  mode: 'light' | 'dark' = 'light',
) {
  return render(
    <PreviewProvider mode={mode} project={project}>
      <BlogTemplate />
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

function expectBlogRegions(container: HTMLElement) {
  // The template carries no light/dark toggle of its own (the
  // source's ColorModeIconDropdown is not ported): the builder's
  // toggle governs, and it lives in the shell top bar, outside this
  // render tree. The template has no other select, so the absence
  // of any combobox pins the toggle's absence.
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(container.querySelector('[data-screenshot="toggle-mode"]')).toBeNull();
  // The Sitemark logo appears twice, in the app bar and the footer.
  expect(
    container.querySelectorAll('svg[viewBox="0 0 86 19"]'),
  ).toHaveLength(2);
  // App bar: nav links and the sign-in/sign-up buttons.
  expect(screen.getByRole('button', { name: 'Features' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sign up' })).toBeInTheDocument();
  // Featured posts: heading, category chips, and the first card's
  // title. Both search inputs render (mobile and desktop): jsdom
  // applies no CSS, so the sx display rules hide neither.
  expect(screen.getByRole('heading', { name: 'Blog' })).toBeInTheDocument();
  expect(screen.getByText('All categories')).toBeInTheDocument();
  expect(
    screen.getByText(
      'Revolutionizing software development with cutting-edge tools',
    ),
  ).toBeInTheDocument();
  expect(screen.getAllByLabelText('search')).toHaveLength(2);
  // The four post images are plain theme-colored blocks, not the
  // source's picsum.photos hotlinks: four CardMedia roots and no
  // picsum img anywhere in the tree.
  expect(
    container.querySelectorAll('.MuiCardMedia-root'),
  ).toHaveLength(4);
  expect(container.querySelector('img[src*="picsum"]')).toBeNull();
  // Latest articles and pagination.
  expect(screen.getByRole('heading', { name: 'Latest' })).toBeInTheDocument();
  expect(
    screen.getByText('The future of AI in software engineering'),
  ).toBeInTheDocument();
  expect(
    screen.getByLabelText('pagination navigation'),
  ).toBeInTheDocument();
  // Footer: newsletter signup and the legal links.
  expect(screen.getByText('Join the newsletter')).toBeInTheDocument();
  expect(screen.getByLabelText('Email')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Subscribe' }),
  ).toBeInTheDocument();
  expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  expect(screen.getByText('Terms of Service')).toBeInTheDocument();
}

describe('BlogTemplate (item 59)', () => {
  // The shared test setup does not register Testing Library's
  // automatic cleanup, so unmount explicitly like the other suites.
  afterEach(() => cleanup());

  it(
    'renders the blog regions under the Black preset',
    { timeout: 30000 },
    () => {
      const { container } = renderBlog(createDefaultProject());
      expectBlogRegions(container);
    },
  );

  it(
    'renders the blog regions under the Default (MUI) preset',
    { timeout: 30000 },
    () => {
      const { container } = renderBlog(createMuiDefaultProject());
      expectBlogRegions(container);
    },
  );

  it(
    'renders the blog regions in dark mode',
    { timeout: 30000 },
    () => {
      const { container } = renderBlog(createDefaultProject(), 'dark');
      expectBlogRegions(container);
    },
  );

  it(
    'flows a changed primary token through to the app bar Sign up button',
    { timeout: 30000 },
    () => {
      // The Default preset carries no button recipe, so the app
      // bar's contained primary takes its background straight from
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
      renderBlog(project);
      expect(documentStyles()).toContain('--mui-palette-primary-main:#123456');
      const signUp = screen.getByRole('button', { name: 'Sign up' });
      expect(rulesFor(signUp)).toContain('--mui-palette-primary-main');
    },
  );
});
