import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { renderWithProviders } from '../test-utils';
import App from '../App';

test('an unknown address says so, and leads Home', async () => {
  renderWithProviders(<App />, { route: '/nope' });
  expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '/');
  expect(document.title).toContain('Page not found');
});
