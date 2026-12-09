import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  createDefaultProject,
  createMuiDefaultProject,
  type ThemeProject,
} from '../../../domain/project';
import { PreviewProvider } from '../../../preview/PreviewProvider';
import { SignUpTemplate } from './SignUpTemplate';

// Item 58: the ported MUI Sign-up template mounts under the
// project theme (the same PreviewProvider arrangement the Templates
// tab uses) and shows its key regions: the sign-up card with its
// name, email, and password fields, the newsletter checkbox, and
// the social sign-up buttons. The assertions read text, roles,
// and labels, not pixels. Validation is driven through the Sign up
// button, the same path a user takes.
function renderSignUp(
  project: ThemeProject,
  mode: 'light' | 'dark' = 'light',
) {
  return render(
    <PreviewProvider mode={mode} project={project}>
      <SignUpTemplate />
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

function expectSignUpRegions(container: HTMLElement) {
  // The template carries no light/dark toggle of its own (the
  // source's ColorModeSelect is not ported): the builder's toggle
  // governs, and it lives in the shell top bar, outside this render
  // tree. The template has no other select, so the absence of any
  // combobox pins the toggle's absence.
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(container.querySelector('[data-screenshot="toggle-mode"]')).toBeNull();
  // The Sitemark logo appears once, in the card.
  expect(
    container.querySelectorAll('svg[viewBox="0 0 86 19"]'),
  ).toHaveLength(1);
  expect(
    screen.getByRole('heading', { name: 'Sign up' }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText('Full name')).toBeInTheDocument();
  expect(screen.getByLabelText('Email')).toBeInTheDocument();
  expect(screen.getByLabelText('Password')).toBeInTheDocument();
  expect(
    screen.getByRole('checkbox', {
      name: 'I want to receive updates via email.',
    }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Sign up' }),
  ).toBeInTheDocument();
  expect(screen.getByText('or')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Sign up with Google' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Sign up with Facebook' }),
  ).toBeInTheDocument();
  expect(screen.getByText(/Already have an account/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument();
}

describe('SignUpTemplate (item 58)', () => {
  // The shared test setup does not register Testing Library's
  // automatic cleanup, so unmount explicitly like the other suites.
  afterEach(() => cleanup());

  it(
    'renders the sign-up regions under the Black preset and validates all three fields',
    { timeout: 30000 },
    () => {
      const { container } = renderSignUp(createDefaultProject());
      expectSignUpRegions(container);
      // Empty submit: all three fields fail validation.
      fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
      expect(screen.getByText('Name is required.')).toBeInTheDocument();
      expect(
        screen.getByText('Please enter a valid email address.'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Password must be at least 6 characters long.'),
      ).toBeInTheDocument();
      // A valid name and email clear only their errors; a short
      // password still fails.
      fireEvent.change(screen.getByLabelText('Full name'), {
        target: { value: 'Jon Snow' },
      });
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'karl@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Password'), {
        target: { value: '123' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
      expect(screen.queryByText('Name is required.')).toBeNull();
      expect(
        screen.queryByText('Please enter a valid email address.'),
      ).toBeNull();
      expect(
        screen.getByText('Password must be at least 6 characters long.'),
      ).toBeInTheDocument();
    },
  );

  it(
    'renders the sign-up regions under the Default (MUI) preset',
    { timeout: 30000 },
    () => {
      const { container } = renderSignUp(createMuiDefaultProject());
      expectSignUpRegions(container);
    },
  );

  it(
    'renders the sign-up regions in dark mode',
    { timeout: 30000 },
    () => {
      const { container } = renderSignUp(createDefaultProject(), 'dark');
      expectSignUpRegions(container);
    },
  );

  it(
    'flows a changed primary token through to the Sign up button',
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
      renderSignUp(project);
      expect(documentStyles()).toContain('--mui-palette-primary-main:#123456');
      const signUp = screen.getByRole('button', { name: 'Sign up' });
      expect(rulesFor(signUp)).toContain('--mui-palette-primary-main');
    },
  );
});
