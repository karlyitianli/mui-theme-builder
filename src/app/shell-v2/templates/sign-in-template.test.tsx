import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  createDefaultProject,
  createMuiDefaultProject,
  type ThemeProject,
} from '../../../domain/project';
import { PreviewProvider } from '../../../preview/PreviewProvider';
import { SignInTemplate } from './SignInTemplate';

// Item 56: the ported MUI Sign-in template mounts under the project
// theme (the same PreviewProvider arrangement the Templates tab
// uses) and shows its key regions. The assertions read text, roles,
// and labels, not pixels. Validation is driven through the Sign in
// button, the same path a user takes, and the forgot-password flow
// through its link and the dialog's Cancel button.
function renderSignIn(
  project: ThemeProject,
  mode: 'light' | 'dark' = 'light',
) {
  return render(
    <PreviewProvider mode={mode} project={project}>
      <SignInTemplate />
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

function expectSignInRegions(container: HTMLElement) {
  // The template carries no light/dark toggle of its own (the
  // source's ColorModeSelect is not ported): the builder's toggle
  // governs, and it lives in the shell top bar, outside this render
  // tree. The template has no other select, so the absence of any
  // combobox pins the toggle's absence.
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(container.querySelector('[data-screenshot="toggle-mode"]')).toBeNull();
  // The Sitemark logo: the inner svg carries its own viewBox,
  // distinct from the outer SvgIcon's 24-unit one.
  expect(
    container.querySelector('svg[viewBox="0 0 86 19"]'),
  ).not.toBeNull();
  expect(
    screen.getByRole('heading', { name: 'Sign in' }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText('Email')).toBeInTheDocument();
  expect(screen.getByLabelText('Password')).toBeInTheDocument();
  expect(
    screen.getByRole('checkbox', { name: 'Remember me' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Sign in' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Forgot your password?' }),
  ).toBeInTheDocument();
  expect(screen.getByText('or')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Sign in with Google' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Sign in with Facebook' }),
  ).toBeInTheDocument();
  expect(screen.getByText(/Don't have an account/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Sign up' })).toBeInTheDocument();
}

describe('SignInTemplate (item 56)', () => {
  // The shared test setup does not register Testing Library's
  // automatic cleanup, so unmount explicitly like the other suites.
  afterEach(() => cleanup());

  it(
    'renders the sign-in regions under the Black preset, validates, and opens and closes the forgot-password dialog',
    { timeout: 30000 },
    async () => {
      const { container } = renderSignIn(createDefaultProject());
      expectSignInRegions(container);
      // Empty submit: both fields fail validation.
      fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
      expect(
        screen.getByText('Please enter a valid email address.'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Password must be at least 6 characters long.'),
      ).toBeInTheDocument();
      // A valid email clears only the email error; a short password
      // still fails.
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'karl@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Password'), {
        target: { value: '123' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
      expect(
        screen.queryByText('Please enter a valid email address.'),
      ).toBeNull();
      expect(
        screen.getByText('Password must be at least 6 characters long.'),
      ).toBeInTheDocument();
      // The forgot-password dialog opens from its link and closes
      // from Cancel. The dialog carries a second email input, so no
      // label query runs while it is open.
      fireEvent.click(
        screen.getByRole('button', { name: 'Forgot your password?' }),
      );
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Reset password')).toBeInTheDocument();
      expect(
        screen.getByText(
          "Enter your account's email address, and we'll send you a link to reset your password.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Continue' }),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      // The dialog unmounts after its exit transition, so the
      // absence is awaited rather than read synchronously.
      await waitFor(
        () => {
          expect(screen.queryByRole('dialog')).toBeNull();
          expect(screen.queryByText('Reset password')).toBeNull();
        },
        { timeout: 5000 },
      );
    },
  );

  it(
    'renders the sign-in regions under the Default (MUI) preset',
    { timeout: 30000 },
    () => {
      const { container } = renderSignIn(createMuiDefaultProject());
      expectSignInRegions(container);
    },
  );

  it(
    'renders the sign-in regions in dark mode',
    { timeout: 30000 },
    () => {
      const { container } = renderSignIn(createDefaultProject(), 'dark');
      expectSignInRegions(container);
    },
  );

  it(
    'flows a changed primary token through to the Sign in button',
    { timeout: 30000 },
    () => {
      // The Default preset carries no button recipe, so the submit
      // button's contained primary takes its background straight
      // from the primary token; a distinctive primary proves the
      // token reaches the template.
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
      renderSignIn(project);
      expect(documentStyles()).toContain('--mui-palette-primary-main:#123456');
      const signIn = screen.getByRole('button', { name: 'Sign in' });
      expect(rulesFor(signIn)).toContain('--mui-palette-primary-main');
    },
  );
});
