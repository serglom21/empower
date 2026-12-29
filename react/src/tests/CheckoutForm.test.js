import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { BrowserRouter as Router } from 'react-router-dom';
import CheckoutForm from '../components/CheckoutForm';
import configureStore from 'redux-mock-store';
import * as Sentry from '@sentry/react';

jest.mock('react-loader-spinner', () => () => <div data-testid="loader" />);
jest.mock('../utils/statsig', () => ({
  updateStatsigUserAndEvaluate: jest.fn(() => Promise.resolve()),
}));
jest.mock('@sentry/react', () => ({
  ...jest.requireActual('@sentry/react'),
  captureException: jest.fn(),
  metrics: {
    increment: jest.fn(),
    count: jest.fn(),
    gauge: jest.fn(),
    distribution: jest.fn(),
  },
  startSpan: jest.fn((span, fn) => fn()),
}));

const mockStore = configureStore([]);

describe('CheckoutForm Component', () => {
  let store;

  beforeEach(() => {
    store = mockStore({
      cart: { items: [], total: 100 },
      products: [],
    });
    jest.clearAllMocks();
  });

  test('renders CheckoutForm', () => {
    render(
      <Provider store={store}>
        <Router>
          <CheckoutForm backend="/api" rageclick={false} />
        </Router>
      </Provider>
    );

    // expect(screen.getByText(/Checkout/i)).toBeInTheDocument();
    // expect(screen.getByPlaceholderText(/plant.lover@example.com/i)).toBeInTheDocument();
    // expect(screen.getByPlaceholderText(/123 Main Street/i)).toBeInTheDocument();
  });

  // Covers the checkout.outcome mapping of the backend's business status
  // ({status:'partial'} -> partial/out_of_stock), which cannot be exercised
  // end to end: with inventory validation on, checkout.process_order raises
  // first (see .agents/journeys/checkout-SPEC.md §7).
  test('maps a partial checkout response body to checkout.outcome=partial', async () => {
    const fakeSpan = {
      setAttribute: jest.fn(),
      setAttributes: jest.fn(),
      setStatus: jest.fn(),
    };
    Sentry.startSpan.mockImplementation((options, fn) => fn(fakeSpan));
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      clone: () => ({
        json: () => Promise.resolve({ status: 'partial', out_of_stock: ['Plant Mood'] }),
      }),
    });

    render(
      <Provider store={store}>
        <Router>
          <CheckoutForm backend="/api" rageclick={false} />
        </Router>
      </Provider>
    );

    fireEvent.submit(screen.getByRole('button', { name: /Complete order/i }));

    await waitFor(() => {
      expect(fakeSpan.setAttributes).toHaveBeenCalledWith({
        'checkout.outcome': 'partial',
        'checkout.failure_reason': 'out_of_stock',
      });
    });
  });

//   test('handles input change', () => {
//     render(
//       <Provider store={store}>
//         <Router>
//           <CheckoutForm backend="/api" rageclick={false} />
//         </Router>
//       </Provider>
//     );

//     const emailInput = screen.getByPlaceholderText(/plant.lover@example.com/i);
//     fireEvent.change(emailInput, { target: { value: 'new.email@example.com' } });

//     expect(emailInput.value).toBe('new.email@example.com');
//   });

//   test('submits the form and handles navigation on success', async () => {
//     const mockNavigate = jest.fn();
//     const mockCheckout = jest.fn().mockResolvedValue({ ok: true });

//     jest.spyOn(require('react-router-dom'), 'useNavigate').mockReturnValue(mockNavigate);
//     jest.spyOn(require('../components/CheckoutForm'), 'checkout').mockImplementation(mockCheckout);

//     render(
//       <Provider store={store}>
//         <Router>
//           <CheckoutForm backend="/api" rageclick={false} />
//         </Router>
//       </Provider>
//     );

//     fireEvent.submit(screen.getByRole('button', { name: /Complete order/i }));

//     await waitFor(() => {
//       expect(mockCheckout).toHaveBeenCalledTimes(1);
//       expect(mockNavigate).toHaveBeenCalledWith('/complete');
//       expect(Sentry.metrics.increment).toHaveBeenCalledWith('checkout_submit.success');
//     });
//   });

//   test('handles checkout error and navigates to error page', async () => {
//     const mockNavigate = jest.fn();
//     const mockCheckout = jest.fn().mockRejectedValue(new Error('Checkout failed'));

//     jest.spyOn(require('react-router-dom'), 'useNavigate').mockReturnValue(mockNavigate);
//     jest.spyOn(require('./CheckoutForm'), 'checkout').mockImplementation(mockCheckout);

//     render(
//       <Provider store={store}>
//         <Router>
//           <CheckoutForm backend="/api" rageclick={false} />
//         </Router>
//       </Provider>
//     );

//     fireEvent.submit(screen.getByRole('button', { name: /Complete order/i }));

//     await waitFor(() => {
//       expect(mockCheckout).toHaveBeenCalledTimes(1);
//       expect(mockNavigate).toHaveBeenCalledWith('/error');
//       expect(Sentry.captureException).toHaveBeenCalledWith(expect.any(Error));
//     });
//   });
});
