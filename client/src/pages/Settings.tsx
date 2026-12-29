import { Card, NavLink, Select } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconBuildingBank, IconDatabase, IconFileSpreadsheet, IconShieldLock, IconTags, IconWand, type Icon } from '@tabler/icons-react';
import type { ComponentType } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PHONE_QUERY } from '../ui/breakpoints';
import { PageHeader } from '../ui/PageHeader';
import { Accounts } from './settings/Accounts';
import { AiAndPrivacy } from './settings/AiAndPrivacy';
import { BankFormats } from './settings/BankFormats';
import { Backup } from './settings/Backup';
import { Categories } from './settings/Categories';
import { LearnedRules } from './settings/LearnedRules';

const SECTIONS: { id: string; label: string; icon: Icon; Section: ComponentType }[] = [
  { id: 'accounts', label: 'Accounts', icon: IconBuildingBank, Section: Accounts },
  { id: 'formats', label: 'Bank formats', icon: IconFileSpreadsheet, Section: BankFormats },
  { id: 'categories', label: 'Categories', icon: IconTags, Section: Categories },
  { id: 'rules', label: 'Learned rules', icon: IconWand, Section: LearnedRules },
  { id: 'ai', label: 'AI and privacy', icon: IconShieldLock, Section: AiAndPrivacy },
  { id: 'backup', label: 'Backup', icon: IconDatabase, Section: Backup },
];

export default function Settings() {
  // In the URL, so reload and the back button return to the same section.
  const [params, setParams] = useSearchParams();
  const current = SECTIONS.find((s) => s.id === params.get('section')) ?? SECTIONS[0];
  const isPhone = useMediaQuery(PHONE_QUERY, false, { getInitialValueInEffect: false });
  return (
    <div className="page">
      <PageHeader title="Settings" />
      <div className="settings-grid">
        {isPhone ? (
          <Select
            aria-label="Settings section"
            allowDeselect={false}
            data={SECTIONS.map((s) => ({ value: s.id, label: s.label }))}
            value={current.id}
            onChange={(v) => { if (v) setParams({ section: v }); }}
          />
        ) : (
          <Card padding={6} component="nav" aria-label="Settings sections">
            {SECTIONS.map((s) => (
              <NavLink
                key={s.id}
                component={Link}
                to={`?section=${s.id}`}
                label={s.label}
                leftSection={<s.icon size={18} stroke={1.8} aria-hidden="true" />}
                active={s.id === current.id}
                aria-current={s.id === current.id ? 'page' : undefined}
                style={{ borderRadius: 'var(--mantine-radius-md)' }}
              />
            ))}
          </Card>
        )}
        <current.Section />
      </div>
    </div>
  );
}
