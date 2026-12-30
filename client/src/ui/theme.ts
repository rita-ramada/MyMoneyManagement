import {
  createTheme, defaultVariantColorsResolver, getRadius, localStorageColorSchemeManager,
  type CSSVariablesResolver, type MantineColorsTuple, type MantineRadius, type VariantColorsResolver,
} from '@mantine/core';

const brand: MantineColorsTuple = [
  '#eff3f9', '#dde6f3', '#bccde8', '#9bb5dc', '#7392c2', '#4f74af', '#34568b', '#2c4d80', '#28467a', '#1f3862',
];

/** Dark mode's main color is pale, so its buttons need dark text; Mantine would keep white. */
const variantColorResolver: VariantColorsResolver = (input) => {
  const isBrand = !input.color || input.color === 'brand';
  if (input.variant !== 'filled' || !isBrand) return defaultVariantColorsResolver(input);
  return { background: 'var(--mm-btn)', hover: 'var(--mm-btn-hover)', color: 'var(--mm-on-btn)', border: '1px solid transparent' };
};

const FONT = '"Outfit Variable", "Segoe UI", system-ui, sans-serif';

const surface = { backgroundColor: 'var(--mm-card)', borderColor: 'var(--mm-border)' };

export const theme = createTheme({
  primaryColor: 'brand',
  colors: { brand },
  variantColorResolver,
  defaultRadius: 'md',
  radius: { md: '14px', lg: '34px', xl: '99px' },
  fontFamily: FONT,
  headings: { fontFamily: FONT },
  // Surfaces read our variables, so dark mode is slate blue rather than Mantine's grey.
  components: {
    // Mantine only asks variantColorResolver when the variant is spelled out.
    Button: { defaultProps: { variant: 'filled', radius: 'xl' }, styles: { label: { fontWeight: 500 } } },
    ActionIcon: { defaultProps: { variant: 'filled', radius: 'xl' } },
    // Not defaultProps: TextInput, Select and the rest work out the corners from their own props, not Input's.
    Input: { vars: (_: unknown, props: { radius?: MantineRadius }) => ({ wrapper: { '--input-radius': getRadius(props.radius ?? 'xl') } }) },
    Badge: { defaultProps: { radius: 'xl' } },
    Card: {
      // Size and corners shrink on a phone, so styles.css has them.
      defaultProps: { radius: 'var(--mm-card-radius)', padding: 'var(--mm-card-padding)', withBorder: true },
      styles: { root: { ...surface, boxShadow: 'var(--mm-shadow)' } },
    },
    Popover: { defaultProps: { radius: 20 }, styles: { dropdown: surface } },
    Menu: { defaultProps: { radius: 20 }, styles: { dropdown: surface } },
    Modal: { defaultProps: { radius: 28 }, styles: { content: { backgroundColor: 'var(--mm-card)' }, header: { backgroundColor: 'var(--mm-card)' }, title: { fontWeight: 500, fontSize: 18 } } },
  },
});

/** Text colors keep 4.5:1 on the card and the page in both schemes (checked in theme.test.tsx). */
const light = {
  '--mm-body': '#eef1f5',
  '--mm-hover': '#f0f3f8',
  '--mm-card': '#ffffff',
  '--mm-border': '#e4e8ef',
  '--mm-shadow': '0 14px 40px rgba(40,55,90,.08)',
  '--mm-glass': 'rgba(255,255,255,.42)',
  '--mm-glass-border': 'rgba(255,255,255,.9)',
  '--mm-glass-muted': '#3d4759',
  '--mm-shape-1': '#f5b796',
  '--mm-shape-2': '#a9c1e6',
  '--mm-shape-3': '#c3d4ee',
  '--mm-text': '#1c2433',
  '--mm-muted': '#4a5466',
  '--mm-pos': '#2c4d80',
  '--mm-neg': '#b01e1e',
  '--mm-warn-bg': '#fff7e6',
  '--mm-warn-border': '#fde3a7',
  '--mm-warn-text': '#8a5200',
  '--mm-accent-soft': '#e7edf6',
  '--mm-accent-text': '#2c4d80',
  '--mm-btn': '#34568b',
  '--mm-btn-hover': '#2c4d80',
  '--mm-on-btn': '#ffffff',
  '--mm-chart-main': '#34568b',
  '--mm-chart-soft': '#7392c2',
  '--mm-chart-accent': '#e9895b',
  '--rank-1': '#e9895b',
  '--rank-2': '#28467a',
  '--rank-3': '#4f74af',
  '--rank-4': '#86a3d0',
  '--rank-5': '#bccde8',
  '--rank-6': '#f3b695',
  '--rank-on-1': '#1c2433',
  '--rank-on-2': '#ffffff',
  '--rank-on-3': '#ffffff',
  '--rank-on-4': '#1c2433',
  '--rank-on-5': '#1c2433',
  '--rank-on-6': '#1c2433',
};

const dark: typeof light = {
  '--mm-body': '#14171d',
  '--mm-hover': '#2b323e',
  '--mm-card': '#1f252f',
  '--mm-border': '#323a47',
  '--mm-shadow': 'none',
  '--mm-glass': 'rgba(28,34,45,.48)',
  '--mm-glass-border': 'rgba(255,255,255,.16)',
  '--mm-glass-muted': '#c6cedb',
  '--mm-shape-1': '#8a4f33',
  '--mm-shape-2': '#2f4f82',
  '--mm-shape-3': '#26406b',
  '--mm-text': '#f1f4fa',
  '--mm-muted': '#b0b9ca',
  '--mm-pos': '#b5cbf0',
  '--mm-neg': '#ff8a8a',
  '--mm-warn-bg': '#2a1f0a',
  '--mm-warn-border': '#5c4211',
  '--mm-warn-text': '#fbbf24',
  '--mm-accent-soft': '#2b3850',
  '--mm-accent-text': '#b5cbf0',
  '--mm-btn': '#a9c2ea',
  '--mm-btn-hover': '#bfd2f1',
  '--mm-on-btn': '#16181d',
  '--mm-chart-main': '#9db9e6',
  '--mm-chart-soft': '#5d79a8',
  '--mm-chart-accent': '#f0a07a',
  '--rank-1': '#f0a07a',
  '--rank-2': '#dbe6f8',
  '--rank-3': '#a3bfe9',
  '--rank-4': '#7090c4',
  '--rank-5': '#48618c',
  '--rank-6': '#8a4f33',
  '--rank-on-1': '#16181d',
  '--rank-on-2': '#16181d',
  '--rank-on-3': '#16181d',
  '--rank-on-4': '#16181d',
  '--rank-on-5': '#ffffff',
  '--rank-on-6': '#ffffff',
};

const mantineSurface = (v: typeof light) => ({
  '--mantine-color-body': v['--mm-body'],
  '--mantine-color-text': v['--mm-text'],
  '--mantine-color-dimmed': v['--mm-muted'],
  '--mantine-color-placeholder': v['--mm-muted'],
  '--mantine-color-error': v['--mm-neg'],
  '--mantine-color-brand-light-color': v['--mm-accent-text'],
  '--mantine-color-anchor': v['--mm-accent-text'],
  '--mantine-color-red-light-color': v['--mm-neg'],
  '--mantine-color-gray-light-color': v['--mm-muted'],
  '--mantine-color-default': v['--mm-card'],
  '--mantine-color-disabled': v['--mm-hover'],
  '--mantine-color-disabled-border': v['--mm-border'],
  '--mantine-color-default-hover': v['--mm-hover'],
  '--mantine-color-default-border': v['--mm-border'],
});

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  // Mantine's light red is too pale behind white text; its dark one is fine.
  light: { ...light, ...mantineSurface(light), '--mantine-color-red-filled': '#d02020', '--mantine-color-red-filled-hover': '#b81c1c' },
  dark: {
    ...dark, ...mantineSurface(dark),
    // Selected dates, page numbers and switches: Mantine puts white on these.
    '--mantine-color-brand-filled': '#4a6ea8', '--mantine-color-brand-filled-hover': '#426499',
  },
});

export const colorSchemeManager = localStorageColorSchemeManager({ key: 'mm-color-scheme' });
