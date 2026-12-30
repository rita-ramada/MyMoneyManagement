import { ActionIcon, AppShell, Box, Menu, UnstyledButton, useMantineColorScheme } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconDots, IconMoon, IconSun } from '@tabler/icons-react';
import { useRef, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Backdrop } from './Backdrop';
import { PHONE_QUERY } from './breakpoints';
import { NAV_BOTTOM, NAV_MAIN, type NavItem } from './nav';

/** Shown in the phone tab bar; the rest go under "More". */
const TAB_BAR = ['/', '/spending', '/transactions', '/net-worth'];

function RailLink({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <NavLink to={item.to} end={item.to === '/'} className="rail-item">
      <span className="rail-icon"><Icon size={18} stroke={1.8} aria-hidden="true" /></span>
      <span className="rail-label">{item.label}</span>
    </NavLink>
  );
}

function ColorSchemeToggle() {
  const { colorScheme, toggleColorScheme } = useMantineColorScheme();
  const dark = colorScheme === 'dark';
  return (
    <ActionIcon variant="subtle" color="gray" size={40} className="rail-toggle" onClick={toggleColorScheme} aria-label={dark ? 'Switch to light' : 'Switch to dark'}>
      {dark ? <IconSun size={18} stroke={1.8} /> : <IconMoon size={18} stroke={1.8} />}
    </ActionIcon>
  );
}

function MoreMenu() {
  const navigate = useNavigate();
  const { colorScheme, toggleColorScheme } = useMantineColorScheme();
  const extra = [...NAV_MAIN, ...NAV_BOTTOM].filter((i) => !TAB_BAR.includes(i.to));
  return (
    <Menu position="top-end" width={200}>
      <Menu.Target>
        <UnstyledButton className="rail-item">
          <span className="rail-icon"><IconDots size={18} stroke={1.8} aria-hidden="true" /></span>
          <span className="rail-label">More</span>
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        {extra.map((i) => (
          <Menu.Item key={i.to} leftSection={<i.icon size={16} />} onClick={() => navigate(i.to)}>{i.label}</Menu.Item>
        ))}
        <Menu.Divider />
        <Menu.Item leftSection={colorScheme === 'dark' ? <IconSun size={16} /> : <IconMoon size={16} />} onClick={toggleColorScheme}>
          {colorScheme === 'dark' ? 'Light mode' : 'Dark mode'}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

export function AppLayout({ children }: { children: ReactNode }) {
  const isPhone = useMediaQuery(PHONE_QUERY) ?? false;
  const main = useRef<HTMLElement>(null);
  return (
    <>
      {/* Focused by hand: following "#content" would add a step to Back. */}
      <a href="#content" className="skip-link" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>Skip to content</a>
      <Backdrop />
      <AppShell
        navbar={{ width: 136, breakpoint: 'sm', collapsed: { mobile: true } }}
        footer={{ height: 88, collapsed: !isPhone }}
        padding="lg"
      >
        <AppShell.Navbar aria-label="Main" className="rail-shell" withBorder={false}>
          <div className="rail glass">
            <Box className="rail-logo" aria-hidden="true" />
            {NAV_MAIN.map((i) => <RailLink key={i.to} item={i} />)}
            <Box style={{ flex: 1 }} />
            {NAV_BOTTOM.map((i) => <RailLink key={i.to} item={i} />)}
            <ColorSchemeToggle />
          </div>
        </AppShell.Navbar>
        {isPhone && (
          <AppShell.Footer aria-label="Mobile" component="nav" className="tabbar-shell" withBorder={false}>
            <div className="tabbar">
              {NAV_MAIN.filter((i) => TAB_BAR.includes(i.to)).map((i) => <RailLink key={i.to} item={i} />)}
              <MoreMenu />
            </div>
          </AppShell.Footer>
        )}
        <AppShell.Main id="content" ref={main} tabIndex={-1} style={{ outline: 'none' }}>
          {/* One centered column for every page; pages don't set their own width. */}
          <Box data-testid="page-column" style={{ maxWidth: 1200, marginLeft: 'auto', marginRight: 'auto' }}>{children}</Box>
        </AppShell.Main>
      </AppShell>
    </>
  );
}
