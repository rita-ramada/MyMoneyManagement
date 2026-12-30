import { useQuery } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { ApiError, AppNotRunningError } from '../api';
import { renderWithProviders } from '../test-utils';
import { ErrorText } from './ErrorText';

const alertText = () => screen.getByRole('alert').textContent;

test('nothing without an error', () => {
  renderWithProviders(<ErrorText error={null} />);
  expect(screen.queryByRole('alert')).toBeNull();
});

test('a stopped app: says so and how to start it', () => {
  renderWithProviders(<ErrorText error={new AppNotRunningError()} />);
  expect(alertText()).toBe("The app isn't runningOpen start.bat again and keep its window open, then try again.");
});

test('a save while stopped: names the button and says nothing is lost', () => {
  renderWithProviders(<ErrorText error={new AppNotRunningError()} save="Save rule" />);
  expect(alertText()).toBe("Not saved: the app isn't runningOpen start.bat again, then press Save rule. What you typed stays here.");
});

test('a delete while stopped', () => {
  renderWithProviders(<ErrorText error={new AppNotRunningError()} failed="Not deleted" />);
  expect(alertText()).toMatch(/^Not deleted: the app isn't running/);
});

test("the app's own explanation is shown as it is", () => {
  renderWithProviders(<ErrorText error={new ApiError(409, 'That name is taken')} save="Save rule" />);
  expect(alertText()).toBe('That name is taken');
});

test('an unexpected failure is in plain words, with the technical text below', () => {
  renderWithProviders(<ErrorText error={new ApiError(500, '500 Internal Server Error', false)} />);
  expect(alertText()).toMatch(/^Something went wrong in the app/);
  expect(screen.getByText('500 Internal Server Error')).toBeInTheDocument();
});

test('Try again reloads everything that failed, and leaves focus on the page', async () => {
  const a = vi.fn().mockRejectedValueOnce(new AppNotRunningError()).mockResolvedValue('A');
  const b = vi.fn().mockRejectedValueOnce(new AppNotRunningError()).mockResolvedValue('B');
  const fine = vi.fn().mockResolvedValue('C');
  function Page() {
    const qa = useQuery({ queryKey: ['a'], queryFn: a });
    const qb = useQuery({ queryKey: ['b'], queryFn: b });
    useQuery({ queryKey: ['c'], queryFn: fine });
    return <main id="content" tabIndex={-1}><ErrorText error={qa.error ?? qb.error} retry />{qa.data as string}{qb.data as string}</main>;
  }
  renderWithProviders(<Page />);
  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('AB')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(fine).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
});

test('Try again leaves focus alone when the user has moved on', async () => {
  let finish!: (v: string) => void;
  const q = vi.fn().mockRejectedValueOnce(new AppNotRunningError()).mockReturnValue(new Promise((r) => { finish = r; }));
  function Page() {
    const r = useQuery({ queryKey: ['a'], queryFn: q });
    return <><button type="button">ELSEWHERE</button><main id="content" tabIndex={-1}><ErrorText error={r.error} retry />{r.data as string}</main></>;
  }
  renderWithProviders(<Page />);
  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  await userEvent.click(screen.getByRole('button', { name: 'ELSEWHERE' }));
  finish('DONE');
  await screen.findByText('DONE');
  expect(screen.getByRole('button', { name: 'ELSEWHERE' })).toHaveFocus();
});

test('Try again can run something else', async () => {
  const again = vi.fn();
  renderWithProviders(<ErrorText error={new AppNotRunningError()} retry={again} />);
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(again).toHaveBeenCalledTimes(1);
});
