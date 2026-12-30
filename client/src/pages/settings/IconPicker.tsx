import { CATEGORY_ICON_KEYS, type CategoryIconKey } from '@mmm/shared/src/categoryIcons';
import { ActionIcon, Modal } from '@mantine/core';
import { CATEGORY_ICONS } from '../../ui/categoryIcons';
import { ErrorText } from '../../ui/ErrorText';

interface PickerProps { value: string | null; onPick: (key: CategoryIconKey) => void }

/** Every icon as a button; one click picks. */
export function IconPicker({ value, onPick }: PickerProps) {
  return (
    <div className="icon-picker" role="group" aria-label="Icons">
      {CATEGORY_ICON_KEYS.map((key) => {
        const { icon: Icon, label } = CATEGORY_ICONS[key];
        const current = key === value;
        return (
          <ActionIcon
            key={key}
            size={44}
            variant={current ? 'filled' : 'light'}
            aria-label={label}
            title={label}
            aria-pressed={current}
            onClick={() => onPick(key)}
          >
            <Icon size={22} stroke={1.8} />
          </ActionIcon>
        );
      })}
    </div>
  );
}

interface DialogProps extends PickerProps { opened: boolean; title: string; error?: unknown; onClose: () => void }

export function IconDialog({ opened, title, error, onClose, ...picker }: DialogProps) {
  return (
    <Modal opened={opened} onClose={onClose} title={title} centered closeButtonProps={{ 'aria-label': 'Close' }}>
      <ErrorText error={error} failed="Icon not saved" />
      <IconPicker {...picker} />
    </Modal>
  );
}
