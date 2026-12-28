import { ActionIcon, Button, Group, Menu, TextInput } from '@mantine/core';
import { IconDots } from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';

/** The "…" button at the end of a row; children are Menu.Items. */
export function RowMenu({ name, children }: { name: string; children: ReactNode }) {
  return (
    <Menu position="bottom-end">
      <Menu.Target>
        <ActionIcon variant="subtle" color="gray" aria-label={`Actions for ${name}`}><IconDots size={18} /></ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>{children}</Menu.Dropdown>
    </Menu>
  );
}

interface RenameProps { name: string; saving?: boolean; onSave: (name: string) => void; onCancel: () => void }

/** Edits a name in place of its row. Enter saves, Escape cancels. */
export function InlineRename({ name, saving, onSave, onCancel }: RenameProps) {
  const [value, setValue] = useState(name);
  const next = value.trim();
  const submit = () => {
    if (!next) return;
    if (next === name) onCancel();
    else onSave(next);
  };
  return (
    <form style={{ flex: 1 }} onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Group gap="xs">
        <TextInput
          aria-label={`New name for ${name}`}
          autoFocus
          size="xs"
          style={{ flex: 1, minWidth: 140 }}
          value={value}
          onChange={(e) => setValue(e.currentTarget.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }}
        />
        <Button type="submit" variant="gradient" size="xs" disabled={!next || saving}>Save</Button>
        <Button variant="default" size="xs" onClick={onCancel}>Cancel</Button>
      </Group>
    </form>
  );
}
