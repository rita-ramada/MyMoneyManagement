import {
  IconChartPie, IconHome, IconListDetails, IconSettings, IconTrendingUp, IconUpload, IconWallet, type Icon,
} from '@tabler/icons-react';

export interface NavItem { to: string; label: string; icon: Icon }

export const NAV_MAIN: NavItem[] = [
  { to: '/', label: 'Home', icon: IconHome },
  { to: '/spending', label: 'Spending', icon: IconChartPie },
  { to: '/transactions', label: 'Transactions', icon: IconListDetails },
  { to: '/investments', label: 'Investments', icon: IconTrendingUp },
  { to: '/net-worth', label: 'Net worth', icon: IconWallet },
];

export const NAV_BOTTOM: NavItem[] = [
  { to: '/import', label: 'Import', icon: IconUpload },
  { to: '/settings', label: 'Settings', icon: IconSettings },
];
