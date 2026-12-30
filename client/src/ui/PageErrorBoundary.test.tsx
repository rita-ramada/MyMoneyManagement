import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { api, AppNotRunningError } from '../api';
import { renderWithProviders } from '../test-utils';
import { useNotifications } from './notifications';
import { PageErrorBoundary } from './PageErrorBoundary';

vi.mock('./notifications', () => ({ useNotifications: vi.fn() }));
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(useNotifications).mockReturnValue({ items: [], isLoading: false, failed: false });
});
afterEach(() => vi.restoreAllMocks());

const open = (error: Error, route = '/spending') => {
  const Broken = () => { throw error; };
  renderWithProviders(
    <>
      <Link to="/ok">MENU</Link>
      <PageErrorBoundary>
        <Routes><Route path="/ok" element={<p>FINE</p>} /><Route path="*" element={<Broken />} /></Routes>
      </PageErrorBoundary>
    </>,
    { route },
  );
};
const missingFile = new TypeError('Failed to fetch dynamically imported module: http://x/assets/Spending-1.js');

test('a crash says so, keeps the menu, and other pages still open', async () => {
  open(new Error('boom'));
  expect(screen.getByRole('alert')).toHaveTextContent("This page couldn't be shown");
  expect(screen.getByRole('heading', { level: 1, name: 'Spending' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Reload this page' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '/');
  await userEvent.click(screen.getByRole('link', { name: 'MENU' }));
  expect(await screen.findByText('FINE')).toBeInTheDocument();
});

test('on Home there is no way back to Home', () => {
  open(new Error('boom'), '/');
  expect(screen.getByRole('button', { name: 'Reload this page' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Go to Home' })).toBeNull();
});

test('a top bar that crashes too does not blank the app', () => {
  vi.mocked(useNotifications).mockImplementation(() => { throw new Error('bell'); });
  open(new Error('boom'));
  expect(screen.getByRole('alert')).toHaveTextContent("This page couldn't be shown");
});

test('a page file that gets no answer: the app is not running', async () => {
  vi.spyOn(api, 'health').mockRejectedValue(new AppNotRunningError());
  open(missingFile);
  expect(await screen.findByText("The app isn't running")).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText(/^Still no answer\./)).toBeInTheDocument();
});

test('a page file that is gone while the app runs: it needs a reload', async () => {
  vi.spyOn(api, 'health').mockResolvedValue({ ok: true });
  open(missingFile);
  expect(await screen.findByText('This page needs a reload')).toBeInTheDocument();
});
