import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MantineProvider, TextInput } from '@mantine/core';
import { render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { renderWithProviders } from '../test-utils';
import { FormDialog, useCloseGuard, useConfirm, useDirty } from './dialogs';

function NameForm() {
  const [name, setName] = useState('Old');
  const { dirty, markSaved } = useDirty({ name });
  const close = useCloseGuard(dirty);
  const { ask, dialog } = useConfirm();
  return (
    <>
      <TextInput label="Name" value={name} onChange={(e) => setName(e.currentTarget.value)} />
      <button type="button" onClick={close}>Cancel</button>
      <button type="button" onClick={markSaved}>Save</button>
      <button type="button" onClick={() => ask({ title: 'Delete it?', message: 'Gone for good.', onConfirm: () => {} })}>Delete it</button>
      {dialog}
    </>
  );
}
const open = () => {
  const onClose = vi.fn();
  renderWithProviders(<FormDialog opened title="Edit" onClose={onClose}><NameForm /></FormDialog>);
  return onClose;
};
const user = userEvent.setup();
const overlay = () => document.querySelector('.mantine-Modal-overlay')!;
const discard = () => screen.queryByRole('dialog', { name: 'Discard changes?' });

const waysOut: [string, () => Promise<void>][] = [
  ['Escape', () => user.keyboard('{Escape}')],
  ['Cancel', () => user.click(screen.getByRole('button', { name: 'Cancel' }))],
  ['the X', () => user.click(screen.getByRole('button', { name: 'Close' }))],
  ['a click outside', () => user.click(overlay())],
];

test.each(waysOut)('an unchanged form closes straight away with %s', async (_n, leave) => {
  const onClose = open();
  await leave();
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(discard()).toBeNull();
});

test.each(waysOut)('a changed form asks before closing with %s', async (_n, leave) => {
  const onClose = open();
  await user.type(screen.getByLabelText('Name'), ' name');
  await leave();
  expect(discard()).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Discard' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('Keep editing, or Escape on the question, returns to the form with its text', async () => {
  const onClose = open();
  await user.type(screen.getByLabelText('Name'), ' name');
  await user.keyboard('{Escape}');
  await user.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(discard()).toBeNull();
  await user.keyboard('{Escape}');
  expect(discard()).toBeInTheDocument();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(discard()).toBeNull());
  expect(screen.getByLabelText('Name')).toHaveValue('Old name');
  expect(onClose).not.toHaveBeenCalled();
});

test('typing the old value back, or saving, leaves nothing to discard', async () => {
  const onClose = open();
  await user.type(screen.getByLabelText('Name'), 'x{Backspace}');
  await user.keyboard('{Escape}');
  expect(onClose).toHaveBeenCalledTimes(1);
  await user.type(screen.getByLabelText('Name'), 'x');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await user.keyboard('{Escape}');
  expect(onClose).toHaveBeenCalledTimes(2);
});

test('Escape on a question inside a form closes only the question', async () => {
  const onClose = open();
  await user.click(screen.getByRole('button', { name: 'Delete it' }));
  expect(screen.getByRole('dialog', { name: 'Delete it?' })).toHaveTextContent('Gone for good.');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Delete it?' })).toBeNull());
  expect(onClose).not.toHaveBeenCalled();
});

test.each([['kept mounted', true], ['removed', false]])('closing returns focus to the button that opened it (dialog %s)', async (_n, keep) => {
  function Page() {
    const [opened, setOpened] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpened(true)}>Open</button>
        {(keep || opened) && <FormDialog opened={opened} title="Edit" onClose={() => setOpened(false)}><NameForm /></FormDialog>}
      </>
    );
  }
  renderWithProviders(<Page />);
  await user.click(screen.getByRole('button', { name: 'Open' }));
  await user.type(screen.getByLabelText('Name'), ' name');
  await user.keyboard('{Escape}');
  await user.click(screen.getByRole('button', { name: 'Discard' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus());
});

test('a question left open when the form closes by itself does not come back', async () => {
  const view = (opened: boolean) => <FormDialog opened={opened} title="Edit" onClose={() => {}}>{opened && <NameForm />}</FormDialog>;
  const { rerender } = renderWithProviders(view(true));
  await user.type(screen.getByLabelText('Name'), ' name');
  await user.keyboard('{Escape}');
  expect(discard()).toBeInTheDocument();
  rerender(view(false)); // the save finished meanwhile
  rerender(view(true));
  expect(screen.getByLabelText('Name')).toHaveValue('Old');
  expect(discard()).toBeNull();
});

test('a double click on Delete deletes once', async () => {
  const onConfirm = vi.fn();
  function Page() {
    const { ask, dialog } = useConfirm();
    return <><button type="button" onClick={() => ask({ title: 'Delete it?', message: '', onConfirm })}>Ask</button>{dialog}</>;
  }
  render(<MantineProvider><Page /></MantineProvider>); // with transitions, so the button is still there while fading
  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await user.dblClick(await screen.findByRole('button', { name: 'Delete', hidden: true }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
});
