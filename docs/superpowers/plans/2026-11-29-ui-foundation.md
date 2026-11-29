# UI Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the client onto Mantine with the "Midnight light · Vivid hero" theme, a 72px icon rail, a notifications bell on every page, and a new Home page at `/` (Spending moves to `/spending`).

**Architecture:** One `MantineProvider` (light by default, toggle to dark, remembered in local storage) wraps the app. The theme and custom CSS variables live in `client/src/ui/theme.ts`, and the old `styles.css` reads those variables so the existing pages recolor without being redesigned. Shared pieces live in `client/src/ui/`. Notifications are a pure `buildNotifications()` plus a `useNotifications()` hook over existing endpoints. There are no server changes.

**Tech Stack:** React 18.3, Vite, TypeScript, TanStack Query 5, react-router 6, Mantine 8 (`@mantine/core`, `@mantine/hooks`), `@tabler/icons-react`, Vitest + Testing Library + jsdom.

**Spec:** `docs/superpowers/specs/2026-11-29-ui-foundation-design.md`

## Global Constraints

- Work on a branch `ui-foundation`, not `master`.
- Mantine **8.x** (its peer deps accept React `^18.x`). Do **not** upgrade React.
- Install only `@mantine/core`, `@mantine/hooks` and `@tabler/icons-react` in this round. `@mantine/dates`, `@mantine/dropzone`, `@mantine/notifications` and `@mantine/charts` from the spec come with the page rounds that use them (YAGNI).
- No CDN assets; use the system font stack `"Segoe UI", system-ui, -apple-system, Roboto, sans-serif`.
- Light is the default, regardless of the OS: `defaultColorScheme="light"`, with `localStorageColorSchemeManager({ key: 'mm-color-scheme' })`.
- Money values are cents. Format with `formatEuros` from `client/src/format.ts`. Every money figure has `font-variant-numeric: tabular-nums`.
- Colors come from the theme or CSS variables only. No hex literals in components except via `ui/theme.ts`.
- Theme values (from the spec): body `#f5f6fb` / dark `#0b0d14`; card `#ffffff` / `#12162a`; border `#e7e9f3` / `#1f2440`; text `#151a2d` / `#e6e8f0`; muted `#6b7190` / `#8b91ab`; positive `#16a34a` / `#4ade80`; negative `#dc2626` / `#f87171`; warning bg `#fff7e6`, border `#fde3a7`, text `#9a5b00`; hero light `radial-gradient(120% 140% at 0% 0%, #8b6dff 0%, #5b5cf0 50%, #3b82f6 100%)`, hero dark `radial-gradient(120% 140% at 0% 0%, #3b2d8f 0%, #1a1f3a 55%, #12162a 100%)`; button gradient `{ from: '#7c5cff', to: '#5b8cff', deg: 135 }`; category palette `['#7c5cff', '#22d3ee', '#f472b6', '#fbbf24', '#34d399', '#fb7185', '#60a5fa', '#a78bfa']`; radius md `10px`, lg `14px`.
- Run all client tests with `npm test -w client` and typecheck/build with `npm run build -w client`, both from the repo root.

## Review Focus

1. **The API is down or a query fails while the bell loads.** No page may crash. The bell shows without a badge. Test in Task 3.
2. **Previous month's net worth is 0 (or there's only one month).** No `Infinity%` or `NaN%`. With prev 0, the badge shows only the € change; with one month there's no badge or sparkline. Test in Task 5.
3. **A recent import (≤ 30 days, including today or a future-dated row).** No "Last import 0 days ago" or negative days. Test in Task 3.
4. **An uncategorized row in `byCategory` (`categoryId: null`).** It gets the neutral color, never `undefined`. Test in Task 2.
5. **Existing page tests, now that every page header fires the bell's queries.** Mocks must default `listTransactions` and `listAccounts` to `[]` so the old tests stay green. Handled in Task 4.

---

### Task 1: Mantine foundation (deps, theme, provider, test harness, CSS bridge)

**Files:**
- Modify: `.gitignore` (add `.superpowers/`)
- Modify: `client/package.json` (deps)
- Create: `client/src/ui/theme.ts`
- Create: `client/src/test-utils.tsx`
- Modify: `client/src/test-setup.ts`
- Modify: `client/src/main.tsx`
- Modify: `client/src/styles.css`
- Test: `client/src/ui/theme.test.tsx`

**Interfaces:**
- Produces:
  - `theme: MantineThemeOverride`
  - `cssVariablesResolver: CSSVariablesResolver`. It defines, per scheme: `--mm-body`, `--mm-card`, `--mm-border`, `--mm-text`, `--mm-muted`, `--mm-pos`, `--mm-neg`, `--mm-warn-bg`, `--mm-warn-border`, `--mm-warn-text`, `--mm-hero`, `--mm-accent-soft` (light `#efebff`, dark `#1b1f33`) and `--mm-accent-text` (light `#6d4cff`, dark `#a99bff`).
  - `colorSchemeManager`
  - `CATEGORY_PALETTE: readonly string[]`, all from `client/src/ui/theme.ts`.
  - `renderWithProviders(ui: ReactElement, opts?: { route?: string }): RenderResult & { queryClient: QueryClient }` from `client/src/test-utils.tsx`. It wraps in `MantineProvider` (same theme, `defaultColorScheme="light"`), a `QueryClientProvider` (retry false), and a `MemoryRouter` (`initialEntries=[route ?? '/']`, v7 future flags as in existing tests). Implement it with RTL's `wrapper` option so `rerender` keeps the providers.

- [ ] **Step 1:** Commit the approved spec and this plan on a new branch:
  `git checkout -b ui-foundation && git add docs/superpowers .gitignore && git commit -m "docs: UI foundation spec and plan"` (after adding `.superpowers/` to `.gitignore`).
- [ ] **Step 2:** From the repo root, run `npm install -w client @mantine/core@^8 @mantine/hooks@^8 @tabler/icons-react`. Expected: it installs with no peer-dependency errors for React 18.
- [ ] **Step 3: Write the failing test** `client/src/ui/theme.test.tsx`:

```tsx
test('defaults to the light color scheme even when the OS prefers dark', () => {
  window.matchMedia = ((q: string) => ({ matches: q.includes('dark'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
  renderWithProviders(<Button>Hi</Button>);
  expect(document.documentElement).toHaveAttribute('data-mantine-color-scheme', 'light');
});
test('primary color shade 6 is #6d4cff and radius lg is 14px', () => {
  expect(theme.primaryColor).toBe('violet');
  expect(theme.colors!.violet![6]).toBe('#6d4cff');
  expect(theme.radius!.lg).toBe('14px');
});
```

- [ ] **Step 4:** Run `npm test -w client -- src/ui/theme.test.tsx`. Expected: FAIL (module `./theme` not found).
- [ ] **Step 5:** Implement `client/src/ui/theme.ts`:
  - `createTheme` with `primaryColor: 'violet'` and a custom 10-shade violet `['#f3f0ff','#e5dbff','#d0bfff','#b197fc','#9775fa','#8a66ff','#6d4cff','#5b3ce0','#4c30c2','#3d26a3']`
  - `defaultGradient` and `radius` from Global Constraints, `defaultRadius: 'md'`, the font stack
  - `components.Card.defaultProps = { radius: 'lg', withBorder: true }`
  - `cssVariablesResolver` with the values above, setting Mantine's own `--mantine-color-body` to the body color per scheme
  - `colorSchemeManager = localStorageColorSchemeManager({ key: 'mm-color-scheme' })`
  - `CATEGORY_PALETTE`
- [ ] **Step 6:** Add `client/src/test-utils.tsx` as specified. Add to `test-setup.ts` a `window.matchMedia` stub (`matches: false`) and `Element.prototype.scrollIntoView ??= () => {}`.
- [ ] **Step 7:** In `main.tsx`, import `@mantine/core/styles.css` **before** `./styles.css`, and wrap `<App/>` in `<MantineProvider theme cssVariablesResolver colorSchemeManager defaultColorScheme="light">`.
- [ ] **Step 8:** In `styles.css`:
  - Delete the `:root` palette block, the `@media (prefers-color-scheme: dark)` block, and the `.shell`, `.nav` and `main` rules, along with their 760px media block.
  - Replace every `var(--bg|--surface|--text|--muted|--border|--accent|--danger|--positive)` with the matching `--mm-*` variable. `--accent` maps to `--mm-accent-text`; for `--accent-text` use `#fff`.
  - Keep `--series-1..8` as aliases of `CATEGORY_PALETTE`, defined under `:root` in the same order.
- [ ] **Step 9:** Run `npm test -w client`. Expected: all pass, including the new theme tests. Then run `npm run build -w client`. Expected: no type errors.
- [ ] **Step 10:** Commit: `feat(client): Mantine theme, provider and test harness`.

---

### Task 2: Display primitives (Money, categoryColor, ErrorText, EmptyState, HeroCard, Sparkline)

**Files:**
- Create: `client/src/ui/Money.tsx`, `client/src/ui/categoryColor.ts`, `client/src/ui/ErrorText.tsx`, `client/src/ui/EmptyState.tsx`, `client/src/ui/HeroCard.tsx`, `client/src/ui/Sparkline.tsx`
- Modify: `client/src/pages/Settings.tsx` (re-export `ErrorText` from `../ui/ErrorText` so existing imports keep working; move the definition)
- Test: `client/src/ui/primitives.test.tsx`

**Interfaces:**
- Consumes: `CATEGORY_PALETTE`, `renderWithProviders` (Task 1).
- Produces:
  - `Money({ cents, colorBySign = false, fw, size }: { cents: number; colorBySign?: boolean; fw?: number; size?: MantineSize | string })`. Renders a Mantine `Text` span with class `num`. With `colorBySign`, positive values are prefixed `+` and colored `var(--mm-pos)`, negative values are colored `var(--mm-neg)`, and zero is unchanged.
  - `categoryColor(categoryId: number | null): string`. Returns `CATEGORY_PALETTE[(id - 1) % 8]`, or `NEUTRAL = '#9ca3af'` for null.
  - `ErrorText({ error }: { error: unknown })`. Same behavior as today (`role="alert"`, red).
  - `EmptyState({ icon?, message, action? }: { icon?: ReactNode; message: string; action?: ReactNode })`.
  - `HeroCard({ label, cents, change, onClick, children }: { label: string; cents: number; change?: { cents: number; pct: number | null; vsLabel: string } | null; onClick?: () => void; children?: ReactNode })`. Background `var(--mm-hero)`, white text, radius lg, shadow `0 8px 24px rgba(91,92,240,.22)`. The badge reads `▲ 2,4% · +434,00 € vs October`; it uses `▼` and the negative amount when below zero, and omits the `x,x% · ` part when `pct` is null. Percentages are formatted `pt-PT` with 1 decimal, without a sign. With `onClick`, the card is a button (`role="button"`, `aria-label={label}`).
  - `Sparkline({ values, color = '#fff' }: { values: number[]; color?: string })`. Returns `null` when `values.length < 2`; otherwise an `<svg data-testid="sparkline">` line plus a 12% opacity area, scaled to min/max.

- [ ] **Step 1: Write the failing tests** in `primitives.test.tsx`:

```tsx
test('Money colors and signs by sign', () => {
  renderWithProviders(<><Money cents={500} colorBySign /><Money cents={-4800} colorBySign /><Money cents={0} colorBySign /></>);
  expect(screen.getByText(`+${formatEuros(500)}`)).toHaveStyle({ color: 'var(--mm-pos)' });
  expect(screen.getByText(formatEuros(-4800))).toHaveStyle({ color: 'var(--mm-neg)' });
  expect(screen.getByText(formatEuros(0)).textContent!.startsWith('+')).toBe(false);
});
test('categoryColor is stable by id and neutral for null', () => {
  expect(categoryColor(1)).toBe('#7c5cff');
  expect(categoryColor(9)).toBe('#7c5cff');
  expect(categoryColor(2)).toBe('#22d3ee');
  expect(categoryColor(null)).toBe('#9ca3af');
});
test('HeroCard badge: up, down, and no pct', () => {
  const { rerender } = renderWithProviders(<HeroCard label="Net worth" cents={1852900} change={{ cents: 43400, pct: 2.4, vsLabel: 'October' }} />);
  expect(norm(screen.getByText(/vs October/).textContent)).toBe(`▲ 2,4% · +${norm(formatEuros(43400))} vs October`);
  // rerender with { cents: -12000, pct: -1.2 } → starts with '▼ 1,2% · ' and contains formatEuros(-12000)
  // rerender with { cents: 50000, pct: null } → text is `▲ +${formatEuros(50000)} vs October`
  // rerender with change={null} → queryByText(/vs /) is null
});
test('Sparkline renders nothing for fewer than 2 points', () => {
  const { rerender } = renderWithProviders(<Sparkline values={[5]} />);
  expect(screen.queryByTestId('sparkline')).toBeNull();
  rerender(<Sparkline values={[1, 3, 2]} />); // (re-wrap via renderWithProviders' wrapper)
  expect(screen.getByTestId('sparkline')).toBeInTheDocument();
});
```

(`norm` = replace all whitespace incl. NBSP with a single space, as in `Spending.test.tsx`.)

- [ ] **Step 2:** Run `npm test -w client -- src/ui/primitives.test.tsx`. Expected: FAIL (modules not found).
- [ ] **Step 3:** Implement the six files per the Interfaces block. Move `ErrorText` and re-export it from `Settings.tsx`.
- [ ] **Step 4:** Run `npm test -w client`. Expected: all pass.
- [ ] **Step 5:** Commit: `feat(client): money, category color, hero card and sparkline primitives`.

---

### Task 3: Notifications (rules, hook, bell)

**Files:**
- Create: `client/src/ui/notifications.ts`, `client/src/ui/NotificationsBell.tsx`
- Test: `client/src/ui/notifications.test.ts`, `client/src/ui/NotificationsBell.test.tsx`

**Interfaces:**
- Consumes: `api.listTransactions`, `api.listAccounts` (existing `client/src/api.ts`); `renderWithProviders`.
- Produces:
  - `type AppNotification = { id: 'uncategorized' | 'stale-import' | 'no-imports' | 'no-accounts'; title: string; detail: string; actionLabel: string; to: string; tone: 'violet' | 'amber' }`
  - `buildNotifications(input: { uncategorized: Transaction[]; all: Transaction[]; accounts: Account[]; today: string }): AppNotification[]`. This is pure, and `today` is `YYYY-MM-DD`.
  - `useNotifications(): { items: AppNotification[]; isLoading: boolean }`. It uses the query keys `['transactions', { categoryId: 'none' }]`, `['transactions', {}]` and `['accounts']`, so the existing `invalidate('transactions')` refreshes it. If any query errors, it returns `items: []`.
  - `NotificationsBell()`. A Mantine `ActionIcon variant="default" size="lg" aria-label="Notifications"` with `IconBell`, wrapped in an `Indicator` (red, `label={n}`, `disabled={n === 0}`). It opens a `Popover` (`position="bottom-end"`, width 300) titled "Notifications". Each row shows a tinted icon square (violet `IconTag` for uncategorized, amber `IconClock` for imports, violet `IconBuildingBank` for accounts), the bold title, the muted detail, and a `Button variant="subtle"` with `actionLabel`. Clicking the button navigates to `to` and closes the popover. With zero items it shows `IconCircleCheck` and "All caught up".

**Rules (exact copy), in this order:**
1. `accounts.length === 0` → `no-accounts`: "No accounts yet" / "Add your bank account to start" / "Set up" → `/settings` (amber). When this fires, skip the import rules.
2. `uncategorized.length > 0` → `uncategorized`: `` `${n} uncategorized transaction${n === 1 ? '' : 's'}` `` / "Pick a category so reports are right" / "Review" → `/transactions?categoryId=none` (violet).
3. The latest import is the first row of `all` with `origin === 'import'` (`all` comes sorted date desc from the server).
   - If there's none → `no-imports`: "No imports yet" / "Import a bank CSV to get started" / "Import" → `/import` (amber).
   - Else `days` = whole days from that row's `date` to `today`. If `days > 30` → `stale-import`: `` `Last import ${days} days ago` `` / `` `${accountName} · latest row ${d MMM}` `` (en-GB, e.g. "29 Aug") / "Import" → `/import` (amber).

- [ ] **Step 1: Write the failing tests** in `notifications.test.ts` (fixtures built with a small `tx({...})` helper):
  - no accounts → exactly `[no-accounts]`, even with no imports
  - 1 uncategorized → title `'1 uncategorized transaction'`; 3 → `'3 uncategorized transactions'`
  - import dated `2026-08-29`, today `2026-11-29` → `stale-import` with title `'Last import 92 days ago'` and detail `'Santander · latest row 29 Aug'`
  - import dated `2026-11-28` → no import item; import dated `2026-12-05` (future) → no import item; import dated exactly 30 days ago → no import item
  - accounts but only manual rows → `no-imports`
  - nothing to report → `[]`
- [ ] **Step 2: Write the failing tests** in `NotificationsBell.test.tsx` (mock `../api` as `Spending.test.tsx` does):
  - With 3 uncategorized and a stale import: the badge shows `2`. Clicking `Notifications` shows both titles. Clicking `Review` navigates (assert with a `<Routes>` that renders "TX PAGE" at `/transactions`).
  - All empty but one account and a recent import: no badge text. Opening shows "All caught up".
  - `listTransactions` rejects: the bell still renders, there's no badge, and nothing throws.
- [ ] **Step 3:** Run `npm test -w client -- src/ui/notifications src/ui/NotificationsBell`. Expected: FAIL.
- [ ] **Step 4:** Implement `notifications.ts` and `NotificationsBell.tsx`.
- [ ] **Step 5:** Run `npm test -w client`. Expected: all pass.
- [ ] **Step 6:** Commit: `feat(client): notifications bell with uncategorized and import reminders`.

---

### Task 4: PageHeader on every existing page

**Files:**
- Create: `client/src/ui/PageHeader.tsx`
- Modify: the `<h1>` in `client/src/pages/Spending.tsx:39`, `Transactions.tsx:47`, `Import.tsx:118`, `Investments.tsx:275` (also move its "Export CSV" + "Add holding" into `actions`), `NetWorth.tsx:16` and `Settings.tsx:228`
- Modify tests: `client/src/pages/Spending.test.tsx`, `Investments.test.tsx`, `Settings.test.tsx`
- Test: `client/src/ui/PageHeader.test.tsx`

**Interfaces:**
- Consumes: `NotificationsBell` (Task 3), `renderWithProviders`.
- Produces: `PageHeader({ title, actions }: { title: string; actions?: ReactNode })`. A `Group justify="space-between" mb="lg"` containing `Title order={1}` (size 1.6rem) and a right-hand `Group gap="sm"` with `<NotificationsBell />` **first**, then `actions`.

- [ ] **Step 1: Write the failing test:** `PageHeader` renders the heading `title` (role heading, level 1), a `Notifications` button, and the actions after the bell in DOM order.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement `PageHeader` and swap each page's `<h1>` for it.
- [ ] **Step 4:** In the three page tests:
  - Render through `renderWithProviders`, keeping each test's own route where it has one.
  - In `beforeEach`, add `m.listTransactions.mockResolvedValue([])` (keep `listAccounts` defaults), so the bell's queries resolve (Review Focus 5).
  - Where a test already sets `listTransactions` per case, leave that.
- [ ] **Step 5:** Run `npm test -w client`. Expected: all pass, and none of the pre-existing assertions changed.
- [ ] **Step 6:** Commit: `feat(client): shared page header with notifications bell`.

---

### Task 5: Home page

**Files:**
- Create: `client/src/pages/Home.tsx`
- Test: `client/src/pages/Home.test.tsx`

**Interfaces:**
- Consumes: `api.netWorth()` (key `['netWorth']`), `api.spendingReport(month)` (key `['spending', month, undefined]`, matching Spending's key shape), `api.listTransactions({})` (key `['transactions', {}]`), plus `HeroCard`, `Sparkline`, `Money`, `categoryColor`, `EmptyState`, `ErrorText`, `PageHeader` and `currentMonthIso`.
- Produces: `default function Home()`.

**Behavior** (values from the spec):
- **Header:** `PageHeader title="Overview"`. Its action is a `Button variant="gradient"` with the text "+ Import CSV", which navigates to `/import`.
- **Layout:** a `SimpleGrid`/CSS grid with columns `1.4fr 1fr` above 900px, one column below. Net worth and This month go in row 1; Recent spans both columns in row 2. The page wrapper has `maxWidth: 1200, mx: 'auto'`.
- **Net worth:** `HeroCard label="Net worth"` with `cents` = last point's `totalCents`.
  - `change` is null when there's only one point. Otherwise `cents = last − prev` and `pct = prev === 0 ? null : (last − prev) / |prev| × 100`. `vsLabel` = the prev month's English long name (e.g. "October").
  - Children: `<Sparkline values={totals} />`, then "Bank accounts" and "Investments" sub-figures (`Money`, fw 700).
  - With exactly one point, show the line "The trend appears once there's a second month." instead of a sparkline.
  - `onClick` navigates to `/net-worth`.
  - With an empty series, show `EmptyState message="Add an account with an opening balance in Settings to start."`.
- **This month:** a `Card` titled "This month" with the month label (en-GB `{ month: 'long', year: 'numeric' }`) and a "See all →" link to `/spending`. `month` is state, initially `currentMonthIso()`.
  - Show three figures: Spent (`totalExpenseCents`), Income (`totalIncomeCents`) and Invested (`investedCents`).
  - Below them, a 10px stacked bar: one segment per `byCategory` row, width ∝ cents, colored `categoryColor(categoryId)`.
  - Then the top 4 `byCategory` rows, each with a dot, the name and `Money`.
  - The month counts as **empty** when all three totals are 0 and `byCategory` is empty. Then show `EmptyState` with the message `` `No transactions in ${monthLabel} yet.` ``. Its action button reads `` `Show ${fallbackLabel} instead` `` and sets `month` to the latest transaction's `date.slice(0, 7)` (first row of `listTransactions({})`). Omit the button when there are no transactions or that month equals the current one.
- **Recent:** a full-width `Card` with the title "Recent" and a "See all →" link to `/transactions`. It lists the first 6 transactions as date (en-GB `{ day: 'numeric', month: 'short' }`), description (`Text truncate`) and `Money colorBySign`. With none, show `EmptyState message="No transactions yet."`.
- **Loading and errors:** each card shows a Mantine `Skeleton` (height ≈ the card) while its query loads, and `ErrorText` on error.

- [ ] **Step 1: Write the failing tests** in `Home.test.tsx` (mock `../api`, fake the system time to `2026-11-29`):
  - With the net worth series `[Oct total 1 809 500, Nov total 1 852 900]`: the badge text matches `/▲ 2,4% · \+434,00\s€ vs October/` and `getByTestId('sparkline')` exists.
  - A one-point series shows no badge (`queryByText(/vs /)` null), no sparkline, and the "The trend appears once there's a second month." text.
  - A series with prev total `0` and last `50000` shows a badge with no `%` (Review Focus 2).
  - A spending report for `2026-11` with the `Spending.test.tsx` fixture values shows "November 2026", the Spent figure `formatEuros(47000)`, and Groceries before Travel.
  - With an empty November report and a latest transaction dated `2026-08-29`: the text "No transactions in November 2026 yet." appears, and clicking "Show August 2026 instead" calls `spendingReport` with `'2026-08'`.
  - Recent shows at most 6 rows, and a `+500` row renders `+5,00 €`.
  - Clicking "+ Import CSV" navigates to `/import`.
- [ ] **Step 2:** Run `npm test -w client -- src/pages/Home.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement `Home.tsx`.
- [ ] **Step 4:** Run `npm test -w client`. Expected: all pass.
- [ ] **Step 5:** Commit: `feat(client): Home overview page`.

---

### Task 6: App shell, icon rail, routes, color-scheme toggle

**Files:**
- Create: `client/src/ui/AppLayout.tsx`
- Modify: `client/src/App.tsx`
- Test: `client/src/ui/AppLayout.test.tsx`

**Interfaces:**
- Consumes: `Home` (Task 5) and the existing pages.
- Produces:
  - `AppLayout({ children }: { children: ReactNode })`
  - `NAV_MAIN` and `NAV_BOTTOM`, both arrays of `{ to: string; label: string; icon: TablerIcon }`:
    - Main: Home `/` `IconHome`; Spending `/spending` `IconChartPie`; Transactions `/transactions` `IconListDetails`; Investments `/investments` `IconTrendingUp`; Net worth `/net-worth` `IconWallet`.
    - Bottom: Import `/import` `IconUpload`; Settings `/settings` `IconSettings`.

**Behavior:**
- **Desktop rail.** Mantine `AppShell` with `navbar={{ width: 72, breakpoint: 'sm', collapsed: { mobile: true } }}` and `padding="lg"`.
  - The rail is a column: a 30px gradient logo square (`#7c5cff → #22d3ee`), then `NAV_MAIN`, a flexible spacer, `NAV_BOTTOM`, a divider, and the color toggle.
  - Each item is a react-router `NavLink` (`end` for `/`): an 18px icon above a 10px label, 10px radius. Items are 64px wide with 4px side padding; labels use `white-space: nowrap`, no `text-overflow: ellipsis`, `letter-spacing: -0.01em`, so "Transactions" (the longest label) shows in full. Never abbreviate labels.
  - The active item gets `background: var(--mm-accent-soft)`, `color: var(--mm-accent-text)`, weight 600, and `aria-current="page"` (NavLink's default).
- **Toggle.** An `ActionIcon variant="subtle"` using `useMantineColorScheme()`. It shows `IconMoon` with `aria-label="Switch to dark"` in light, and `IconSun` with `aria-label="Switch to light"` in dark.
- **Phone width.** Below `sm`, an `AppShell.Footer` (`hiddenFrom="sm"`, height 60) acts as the tab bar: Home, Spending, Transactions, Net worth, and a "More" `Menu` (`IconDots`) holding Investments, Import, Settings and the color toggle.
- **Routes in `App.tsx`:**
  - `/` → `Home`
  - `/spending` → `Spending`
  - the other routes unchanged
  - all wrapped in `AppLayout`

  Delete the old `NAV` array and `.shell` markup.

- [ ] **Step 1: Write the failing tests** in `AppLayout.test.tsx` (render `<App/>` via `renderWithProviders` with the api mocked to `[]`/empty reports):
  - At route `/spending`, the `Spending` rail link has `aria-current="page"` and `Home` doesn't.
  - At `/`, the heading "Overview" renders.
  - Clicking `Switch to dark` sets `document.documentElement` to `data-mantine-color-scheme="dark"`, and the button becomes `Switch to light`.
  - Every `NAV_MAIN` and `NAV_BOTTOM` label is present as a link.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement `AppLayout.tsx` and update `App.tsx`.
- [ ] **Step 4:** Run `npm test -w client`, then `npm run build -w client`. Expected: all pass and a clean build.
- [ ] **Step 5:** Commit: `feat(client): icon rail app shell, Home at /, Spending at /spending`.

---

### Task 7: Visual check in the running app

**Files:** none unless fixes are needed.

- [ ] **Step 1:** Run `npm run dev` and open `http://localhost:5173`.
  - Check Home in light against the mocks in `.superpowers/brainstorm/*/content/bell-placement.html` (option B) and `implementation-mocks.html` (sections 3 and 5).
  - Toggle to dark, reload, and confirm dark persists. Clear `mm-color-scheme` in local storage, reload, and confirm it's light even with Windows in dark mode.
- [ ] **Step 2:** Confirm "Transactions" and "Investments" in the rail show in full, not clipped or wrapped (measure: the label's `scrollWidth` ≤ `clientWidth` in devtools). If clipped, reduce letter-spacing or the label to 9.5px; don't widen the rail beyond 72px or abbreviate.
- [ ] **Step 2b:** Visit every page. Each should show the rail with the right active item, the bell top-right, and readable tables, inputs and modals in both schemes (no white-on-white, no lost borders). Resize to under 768px and check the bottom tab bar and its "More" menu.
- [ ] **Step 3:** Fix anything found, in `styles.css` or the owning `ui/` file. Run `npm test -w client` and `npm run build -w client` again. Expected: pass.
- [ ] **Step 4:** Commit any fixes: `fix(client): visual polish after shell migration`.
