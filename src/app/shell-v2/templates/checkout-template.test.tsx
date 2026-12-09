import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  createDefaultProject,
  createMuiDefaultProject,
  type ThemeProject,
} from '../../../domain/project';
import { PreviewProvider } from '../../../preview/PreviewProvider';
import { CheckoutTemplate } from './CheckoutTemplate';

// Item 55: the ported MUI Checkout template mounts under the project
// theme (the same PreviewProvider arrangement the Templates tab
// uses) and shows its key regions. The assertions read text, roles,
// and labels, not pixels. The step flow is driven through the Next
// and Place order buttons, the same path a user takes.
//
// jsdom idioms, as the Marketing page test records them: the
// viewport is the md breakpoint and up, so the desktop stepper, the
// left info column, and the text Previous button are visible, while
// the mobile stepper, the mobile Selected products card, and the
// outlined Previous button are hidden from role queries. The
// InfoMobile drawer starts closed, so its Info list does not render
// a second copy of the order summary.
function renderCheckout(
  project: ThemeProject,
  mode: 'light' | 'dark' = 'light',
) {
  return render(
    <PreviewProvider mode={mode} project={project}>
      <CheckoutTemplate />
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

function expectStepLabels(container: HTMLElement) {
  // Both steppers render the same three labels, so the desktop one
  // is read through its id; the mobile stepper is in the DOM but
  // hidden at this viewport, as is the Selected products card.
  const desktop = container.querySelector('#desktop-stepper');
  expect(desktop).not.toBeNull();
  for (const label of ['Shipping address', 'Payment details', 'Review your order']) {
    expect(desktop!.textContent).toContain(label);
  }
  // The mobile stepper renders the same labels in the DOM, so its
  // hiddenness is read off its own element, not a text query.
  const mobile = container.querySelector('#mobile-stepper');
  expect(mobile).not.toBeNull();
  expect(mobile).not.toBeVisible();
  expect(screen.getByText('Selected products')).not.toBeVisible();
}

function expectAddressForm() {
  // The labels carry a required asterisk ("First name *"), so the
  // queries match on the label stem, not the exact string.
  expect(screen.getByLabelText(/First name/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Last name/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Address line 1/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Address line 2/)).toBeInTheDocument();
  expect(screen.getByLabelText(/City/)).toBeInTheDocument();
  expect(screen.getByLabelText(/State/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Zip \/ Postal code/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Country/)).toBeInTheDocument();
  expect(
    screen.getByRole('checkbox', {
      name: 'Use this address for payment details',
    }),
  ).toBeInTheDocument();
}

function expectOrderSummary(total: string) {
  // The left info column: the total and the four products. The
  // mobile summary card renders the same total in the DOM (hidden
  // at this viewport), so the total reads twice.
  expect(screen.getAllByText(total)).toHaveLength(2);
  for (const name of [
    'Professional plan',
    'Dedicated support',
    'Hardware',
    'Landing page template',
  ]) {
    expect(screen.getByText(name)).toBeInTheDocument();
  }
  expect(screen.getByText('$15.00')).toBeInTheDocument();
  expect(screen.getByText('Free')).toBeInTheDocument();
  expect(screen.getByText('$69.99')).toBeInTheDocument();
  expect(screen.getByText('$49.99')).toBeInTheDocument();
}

function expectPaymentForm() {
  expect(screen.getByText('Card')).toBeInTheDocument();
  expect(screen.getByText('Bank account')).toBeInTheDocument();
  // As in the address form, the labels carry a required asterisk.
  expect(screen.getByLabelText(/Card number/)).toBeInTheDocument();
  expect(screen.getByLabelText(/CVV/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Name/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Expiration date/)).toBeInTheDocument();
  expect(
    screen.getByText('Remember credit card details for next time'),
  ).toBeInTheDocument();
}

function expectReview() {
  // Products, shipping, and total. The $144.97 total reads three
  // times: the left info column, the hidden mobile summary card,
  // and the review's own total row; $134.98 reads once, on the
  // products row. 'Payment details' reads three times: both
  // steppers' labels (the mobile one hidden) and the review's
  // payment heading.
  expect(screen.getByText('4 selected')).toBeInTheDocument();
  expect(screen.getByText('$9.99')).toBeInTheDocument();
  expect(screen.getAllByText('$144.97')).toHaveLength(3);
  expect(screen.getAllByText('$134.98')).toHaveLength(1);
  expect(screen.getByText('Shipment details')).toBeInTheDocument();
  expect(screen.getByText('John Smith')).toBeInTheDocument();
  expect(screen.getByText('1 MUI Drive, Reactville, Anytown, 99999, USA')).toBeInTheDocument();
  expect(screen.getAllByText('Payment details')).toHaveLength(3);
  expect(screen.getByText('Visa')).toBeInTheDocument();
  expect(screen.getByText('Mr. John Smith')).toBeInTheDocument();
  expect(screen.getByText('xxxx-xxxx-xxxx-1234')).toBeInTheDocument();
  expect(screen.getByText('04/2024')).toBeInTheDocument();
}

function advanceThroughSteps() {
  // Step 0 to step 1 to step 2 to the thank-you screen, the path
  // the Next and Place order buttons offer.
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expectPaymentForm();
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expectReview();
  fireEvent.click(screen.getByRole('button', { name: 'Place order' }));
  expect(screen.getByText('Thank you for your order!')).toBeInTheDocument();
  expect(screen.getByText('#140396')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Go to my orders' }),
  ).toBeInTheDocument();
}

describe('CheckoutTemplate (item 55)', () => {
  // The shared test setup does not register Testing Library's
  // automatic cleanup, so unmount explicitly like the other suites.
  afterEach(() => cleanup());

  it(
    'renders the checkout regions under the Black preset, through the whole step flow',
    { timeout: 30000 },
    () => {
      const { container } = renderCheckout(createDefaultProject());
      // The template carries no light/dark toggle of its own (the
      // source's ColorModeIconDropdown is not ported): the builder's
      // toggle governs, and it lives in the shell top bar, outside
      // this render tree.
      expect(screen.queryByLabelText(/color mode/i)).toBeNull();
      expect(container.querySelector('[data-screenshot="toggle-mode"]')).toBeNull();
      // The Sitemark logo: the inner svg carries its own viewBox,
      // distinct from the outer SvgIcon's 24-unit one.
      expect(
        container.querySelector('svg[viewBox="0 0 86 19"]'),
      ).not.toBeNull();
      expectStepLabels(container);
      expectAddressForm();
      expectOrderSummary('$134.98');
      advanceThroughSteps();
    },
  );

  it(
    'renders the checkout regions under the Default (MUI) preset',
    { timeout: 30000 },
    () => {
      const { container } = renderCheckout(createMuiDefaultProject());
      expectStepLabels(container);
      expectAddressForm();
      expectOrderSummary('$134.98');
      advanceThroughSteps();
    },
  );

  it(
    'renders the checkout regions in dark mode, through the whole step flow',
    { timeout: 30000 },
    () => {
      const { container } = renderCheckout(createDefaultProject(), 'dark');
      expectStepLabels(container);
      expectAddressForm();
      expectOrderSummary('$134.98');
      advanceThroughSteps();
    },
  );

  it(
    'switches the payment form to bank transfer and back',
    { timeout: 30000 },
    () => {
      renderCheckout(createDefaultProject());
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      expectPaymentForm();
      fireEvent.click(screen.getByText('Bank account'));
      expect(
        screen.getByText(
          'Your order will be processed once we receive the funds.',
        ),
      ).toBeInTheDocument();
      expect(screen.getByText('Mastercredit')).toBeInTheDocument();
      expect(screen.getByText('123456789')).toBeInTheDocument();
      expect(screen.getByText('987654321')).toBeInTheDocument();
      expect(screen.queryByLabelText(/Card number/)).toBeNull();
      fireEvent.click(screen.getByText('Card'));
      expectPaymentForm();
    },
  );

  it(
    'flows a changed primary token through to the Next button',
    { timeout: 30000 },
    () => {
      // The Default preset carries no button recipe, so the step
      // navigation's contained primary button takes its background
      // straight from the primary token; a distinctive primary
      // proves the token reaches the template.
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
      renderCheckout(project);
      expect(documentStyles()).toContain('--mui-palette-primary-main:#123456');
      const next = screen.getByRole('button', { name: 'Next' });
      expect(rulesFor(next)).toContain('--mui-palette-primary-main');
    },
  );
});
