import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, Route, Routes } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import { renderWithProviders } from '../test-utils';
import { PageErrorBoundary } from './PageErrorBoundary';

test('a page that fails leaves the menu working, and other pages still open', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const Broken = () => { throw new Error('boom'); };
  renderWithProviders(
    <>
      <Link to="/ok">MENU</Link>
      <PageErrorBoundary>
        <Routes><Route path="/" element={<Broken />} /><Route path="/ok" element={<p>FINE</p>} /></Routes>
      </PageErrorBoundary>
    </>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent("This page couldn't be shown");
  expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('link', { name: 'MENU' }));
  expect(await screen.findByText('FINE')).toBeInTheDocument();
  log.mockRestore();
});
