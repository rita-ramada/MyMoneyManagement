import {
  createTheme, localStorageColorSchemeManager, type CSSVariablesResolver, type MantineColorsTuple,
} from '@mantine/core';

/** Category colors, assigned by category id (see categoryColor). */
export const CATEGORY_PALETTE = ['#7c5cff', '#22d3ee', '#f472b6', '#fbbf24', '#34d399', '#fb7185', '#60a5fa', '#a78bfa'] as const;
/** Rows without a category. */
export const NEUTRAL = '#9ca3af';

const violet: MantineColorsTuple = [
  '#f3f0ff', '#e5dbff', '#d0bfff', '#b197fc', '#9775fa', '#8a66ff', '#6d4cff', '#5b3ce0', '#4c30c2', '#3d26a3',
];

const surface = { backgroundColor: 'var(--mm-card)', borderColor: 'var(--mm-border)' };

export const theme = createTheme({
  primaryColor: 'violet',
  colors: { violet },
  defaultGradient: { from: '#7c5cff', to: '#5b8cff', deg: 135 },
  defaultRadius: 'md',
  radius: { md: '10px', lg: '14px' },
  fontFamily: '"Segoe UI", system-ui, -apple-system, Roboto, sans-serif',
  headings: { fontFamily: '"Segoe UI", system-ui, -apple-system, Roboto, sans-serif' },
  // Surfaces read our variables, so dark mode is Midnight navy rather than Mantine's grey.
  components: {
    Card: {
      defaultProps: { radius: 'lg', withBorder: true },
      styles: { root: { ...surface, boxShadow: '0 1px 3px rgba(21,26,45,.05)' } },
    },
    Popover: { styles: { dropdown: surface } },
    Menu: { styles: { dropdown: surface } },
    Modal: { styles: { content: { backgroundColor: 'var(--mm-card)' }, header: { backgroundColor: 'var(--mm-card)' }, title: { fontWeight: 700 } } },
  },
});

/** Text colors keep 4.5:1 on the card and the page in both schemes (checked in theme.test.tsx). */
const light = {
  '--mm-body': '#f5f6fb',
  '--mm-hover': '#f5f6fb',
  '--mm-card': '#ffffff',
  '--mm-border': '#e7e9f3',
  '--mm-text': '#151a2d',
  '--mm-muted': '#646a88',
  '--mm-pos': '#15803d',
  '--mm-neg': '#d02020',
  '--mm-warn-bg': '#fff7e6',
  '--mm-warn-border': '#fde3a7',
  '--mm-warn-text': '#9a5b00',
  '--mm-hero': 'radial-gradient(120% 140% at 0% 0%, #8b6dff 0%, #5b5cf0 50%, #3b82f6 100%)',
  '--mm-accent-soft': '#efebff',
  '--mm-accent-text': '#5b3ce0',
};

const dark: typeof light = {
  '--mm-body': '#0b0d14',
  '--mm-hover': '#1b1f33',
  '--mm-card': '#12162a',
  '--mm-border': '#1f2440',
  '--mm-text': '#e6e8f0',
  '--mm-muted': '#8b91ab',
  '--mm-pos': '#4ade80',
  '--mm-neg': '#f87171',
  '--mm-warn-bg': '#2a1f0a',
  '--mm-warn-border': '#5c4211',
  '--mm-warn-text': '#fbbf24',
  '--mm-hero': 'radial-gradient(120% 140% at 0% 0%, #3b2d8f 0%, #1a1f3a 55%, #12162a 100%)',
  '--mm-accent-soft': '#1b1f33',
  '--mm-accent-text': '#a99bff',
};

/** The same in both color schemes. */
const shared: Record<string, string> = {
  ...Object.fromEntries(CATEGORY_PALETTE.map((color, i) => [`--series-${i + 1}`, color])),
  '--mm-logo': `linear-gradient(135deg, ${CATEGORY_PALETTE[0]}, ${CATEGORY_PALETTE[1]})`,
  '--mm-on-hero': '#ffffff',
  '--mm-on-hero-soft': 'rgba(255,255,255,.8)',
  '--mm-hero-badge': 'rgba(255,255,255,.2)',
};

const mantineSurface = (v: typeof light) => ({
  '--mantine-color-body': v['--mm-body'],
  '--mantine-color-text': v['--mm-text'],
  '--mantine-color-dimmed': v['--mm-muted'],
  '--mantine-color-placeholder': v['--mm-muted'],
  '--mantine-color-error': v['--mm-neg'],
  '--mantine-color-violet-light-color': v['--mm-accent-text'],
  '--mantine-color-red-light-color': v['--mm-neg'],
  '--mantine-color-gray-light-color': v['--mm-muted'],
  '--mantine-color-default': v['--mm-card'],
  '--mantine-color-disabled': v['--mm-hover'],
  '--mantine-color-disabled-border': v['--mm-border'],
  '--mantine-color-default-hover': v['--mm-hover'],
  '--mantine-color-default-border': v['--mm-border'],
});

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: shared,
  // Mantine's light red is too pale behind white text; its dark one is fine.
  light: { ...light, ...mantineSurface(light), '--mantine-color-red-filled': '#d02020', '--mantine-color-red-filled-hover': '#b81c1c' },
  dark: { ...dark, ...mantineSurface(dark) },
});

export const colorSchemeManager = localStorageColorSchemeManager({ key: 'mm-color-scheme' });
