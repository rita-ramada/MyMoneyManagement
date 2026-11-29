# UI foundation: Mantine, "Midnight light" look, new navigation and Home

Date: 2026-11-29 · Status: draft for approval

## Why

The owner (the only user) finds the app unpleasant to look at and too bare. Screenshots of the current screens are in `docs/Design_1.0.0/`. Today each page is hand-styled with about 113 lines of global CSS. All cards look alike, KPI tiles don't show sign (−142,28 € isn't red), primary and secondary buttons look different on every page, the browser's native date and file controls show in Portuguese while the UI is in English, and charts with one data point look broken.

The owner wants:
1. Navigation and the home screen first.
2. A small shared design system on a real component library.
3. Only after that, page-by-page redesigns. Those are separate later rounds and **out of scope here**.

## Decisions made with the owner

- **Look: "Midnight light · Vivid hero"** (picked from mockups in `.superpowers/brainstorm/`). Light page (`#f5f6fb`) with white cards: 14px radius, a 1px `#e7e9f3` border and a very soft shadow. A violet-to-blue gradient accent (`#7c5cff → #5b8cff`). The **net worth hero card is the one loud element**: a radial gradient `#8b6dff → #5b5cf0 → #3b82f6` with white text and a white trend line. The category palette is vivid (violet `#7c5cff`, cyan `#22d3ee`, pink `#f472b6`, amber `#fbbf24`, …). The owner said some specifics aren't right yet. Those get tuned in later page rounds and don't block this one.
- **Navigation: slim icon rail, 72px wide**, with an icon and a small label under it. Labels are never cut off or abbreviated: "Transactions" must show in full (10px label, no wrapping, no ellipsis). Order from top: Home, Spending, Transactions, Investments, Net worth. Import and Settings are pinned to the bottom; Settings uses the standard gear icon (Tabler `IconSettings`). The active item gets a pale violet background with violet icon and text.
- **Notifications: a bell, top-right of every page** (owner's pick, from the mocks, over a bell in the rail). It replaces the "Needs attention" card that was first proposed for Home. The owner didn't like it as a card.
- **Component library: Mantine** (`@mantine/core`, `@mantine/hooks`, `@mantine/dates`, `@mantine/dropzone`, `@mantine/notifications`, `@mantine/charts`), with `@tabler/icons-react` for icons. Chosen over shadcn/ui + Tailwind (more to assemble, changes how all styling is written) and Radix Themes (no date picker, file drop or data table).

## Approaches considered

| Option | Trade-off | Outcome |
|---|---|---|
| Mantine | Full kit (tables, month picker, dropzone, notifications, Recharts-based charts, English controls). Bigger dependency; the look is shaped through the theme | **Picked** |
| shadcn/ui + Tailwind | Most control over every pixel; adds Tailwind and more hand assembly | Rejected |
| Radix Themes | Polished but missing date, file and table pieces | Rejected |
| MUI | Material look fights the chosen style | Ruled out early |

## Goals

1. Install Mantine and set up a theme that encodes the Midnight-light tokens (below), including a dark variant.
2. A small component set in `client/src/ui/` that later page rounds reuse.
3. A new app shell with the icon rail and a notifications bell on every page.
4. A new **Home** page at `/` that answers "how am I doing, and is there anything I need to do?"
5. **Spending** moves from `/` to `/spending`.

## Non-goals

- Redesigning Spending, Transactions, Import, Investments, Net worth or Settings beyond what's needed to sit cleanly in the new shell.
- Server or API changes. Home is built from existing endpoints.
- New features: budgets, goals, alerts.

## Anti-goals (would count as failure even if it "works")

- Existing pages broken or visibly mangled by Mantine's global styles, e.g. lost table borders or unreadable inputs.
- A Home page full of fake or placeholder numbers, or one that looks broken with little data (one month of history, no investments).
- Locking us into hard-coded colors scattered in components. Colors must come from the theme so later tuning happens in one place.

## Constraints

- React 18.3, Vite, TypeScript, TanStack Query, react-router 6, Recharts 2 (already present). Pick a Mantine major version whose peer deps accept React 18; if the newest one needs React 19, use the latest that doesn't, and don't upgrade React in this round.
- Fully local app. No fonts or assets from CDNs; bundle anything needed. Use the system font stack (`"Segoe UI", system-ui, …`) or bundle Inter via `@fontsource`. **Builder's call.**
- Existing client tests (Vitest + Testing Library + jsdom) must keep passing. Mantine components need `MantineProvider` in the test render wrapper, and jsdom needs `matchMedia` / `ResizeObserver` stubs per Mantine's testing guide.
- Money is in cents throughout. Use the existing `formatEuros` in `client/src/format.ts`.

## Design tokens (Mantine theme)

Put these in `client/src/ui/theme.ts`:

- **primaryColor**: a custom 10-shade `violet` scale centred on `#7c5cff` (index 6 ≈ `#6d4cff` for text on light).
- **Gradient**: `defaultGradient: { from: '#7c5cff', to: '#5b8cff', deg: 135 }`, used by primary buttons. Primary buttons use `variant="gradient"`; secondary buttons `variant="default"`; destructive buttons `color="red" variant="light"`.
- **Surfaces (light)**: body `#f5f6fb`, card `#ffffff`, border `#e7e9f3`, text `#151a2d`, muted `#6b7190`.
- **Surfaces (dark)**: the original Midnight colors: body `#0b0d14`, card `#12162a`, border `#1f2440`, text `#e6e8f0`, muted `#8b91ab`. The hero gradient becomes `#3b2d8f → #1a1f3a → #12162a`.
- **Semantic**: positive `#16a34a` (dark `#4ade80`), negative `#dc2626` (dark `#f87171`), warning background `#fff7e6` / border `#fde3a7` / text `#9a5b00`.
- **Category palette** (8, in order): `#7c5cff, #22d3ee, #f472b6, #fbbf24, #34d399, #fb7185, #60a5fa, #a78bfa`. Exported as an array, and assigned to categories by stable order (category id) so a category keeps its color across pages.
- **Radius**: default `md` = 10px; cards `lg` = 14px. **Spacing**: Mantine defaults. **Numbers**: `font-variant-numeric: tabular-nums` on every money figure.
- **Color scheme**: **light by default, regardless of the system setting** (`defaultColorScheme="light"`; decided by the owner, whose Windows is in dark mode). A sun/moon toggle at the bottom of the rail switches to dark. The choice is remembered with Mantine's built-in local-storage color scheme manager.

## Component set (`client/src/ui/`)

Keep it small. Only what Home and the shell need, plus the obvious shared pieces later rounds will want:

- **`AppShell` / `NavRail`**: wraps Mantine `AppShell` with a 72px navbar. Items are `NavLink`s from react-router with a Tabler icon and a small label. Active state as above. Below 760px the rail becomes a bottom tab bar with the same items; Import and Settings move into a "More" menu. **Builder's call** on the exact mobile treatment. It's a local desktop app first.
- **`PageHeader`**: title on the left, then on the right the page's optional actions (e.g. "+ Import CSV") and **always** the `NotificationsBell`, placed before the actions. Every page uses it, existing pages included, so the bell shows everywhere.
- **`HeroCard`**: the gradient card. Takes a label, an amount, an optional change badge, optional children (sparkline, sub-figures).
- **`StatCard`**: label + amount + optional change. Used for small KPI figures.
- **`Money`**: renders cents via `formatEuros`, tabular figures. Optional `colorBySign` makes negatives red and positives green, with an explicit `+` sign.
- **`NotificationsBell`**: an outlined icon button (Tabler `IconBell`) with a red count badge when there are items. Clicking opens a Mantine `Popover` titled "Notifications" listing each item: a tinted icon square, a bold line, a muted sub-line, and an action link ("Review", "Import", "Set up") that navigates and closes the popover. With zero items the badge is hidden and the popover shows "All caught up" with a check icon. Items come from a `useNotifications()` hook (rules below) so any page can show the bell.
- **`EmptyState`**: icon, one line of text and an optional action button, for "no data yet" cases.
- **`CategoryDot`** and `categoryColor(categoryId)` helper.

## Home page (`/`)

Grid on wide screens: row 1 is Net worth (≈ 1.4fr) and This month (≈ 1fr) side by side; row 2 is Recent across the full width. One column below ~900px. Content max width around 1200px, centred, instead of today's 1100px left-aligned column that leaves the right half empty.

1. **Header** (`PageHeader`): "Overview", the notifications bell, and a gradient **+ Import CSV** button that goes to `/import`.
2. **Net worth (HeroCard, left)**: latest `totalCents` from `GET /reports/net-worth`. The change badge compares to the previous month's total (% and €). Hide the badge when there's only one month. The sparkline is the total over the available months, in white. With fewer than 2 points, show no sparkline, just the figure (no lone dot). Below it: Bank and Investments sub-figures. Clicking the card goes to `/net-worth`.
3. **This month (right)**: from `GET /reports/spending` for the current month. Shows Spent, Income and Invested figures, then a stacked bar of expense categories in category colors, then the top 4 categories with a dot and amount. "See all" goes to `/spending`. If the current month has no transactions, say so and offer the latest month that has data. **Builder's call** on how to pick it.
4. **Recent (full width)**: the 6 most recent transactions (date, description, amount with `colorBySign`). "See all" goes to `/transactions`.

### Notification rules (`useNotifications`)

Built from existing endpoints, no server changes:
- *N uncategorized transactions* ("Pick a category so reports are right"): `GET /transactions?categoryId=none`, count. Action "Review" goes to `/transactions?categoryId=none`. If Transactions doesn't read that query param yet, add reading it there; that's the one allowed change to an existing page's behavior.
- *Last import X days ago* (sub-line: account name and the latest row's date): the latest `date` among transactions with `origin = 'import'`. Shown when over 30 days old or when there are no imports. Action "Import" goes to `/import`.
- *No accounts yet*: when `listAccounts` is empty. Action "Set up" goes to `/settings`.

Every block shows a Mantine `Skeleton` while loading and an inline error line on failure (there's an `ErrorText` today in `Settings.tsx`; move it to `ui/`).

## Existing pages in this round

- They render inside the new shell unchanged in structure.
- Global CSS: wrap Mantine with its own styles loaded **before** `styles.css`. Remove the old `.shell` / `.nav` rules and retire the old `:root` color variables, making `styles.css` read Mantine's CSS variables (`--mantine-color-body`, etc.) so existing pages pick up the new light/dark colors. Existing pages should look *consistent* with the new palette, not redesigned.
- Remove the existing `@media (prefers-color-scheme: dark)` block; Mantine's color scheme is the single source of truth.
- Change any `to="/"` link that meant Spending to `/spending`.

## Testing

- Existing tests keep passing (update the render wrapper for `MantineProvider` and routes).
- New tests for Home, with mocked `api`:
  - net worth with 1 month: no badge, no sparkline
  - with 2+ months: badge shows the % change
  - `useNotifications` / bell: each item appears and disappears under its condition; the badge count matches; "All caught up" when none; clicking an item's action navigates
  - an empty current month shows the fallback message
- A test that the rail marks the active route.

## Left to the builder

The exact Mantine version (within the React 18 constraint), font choice, Tabler icon picks, mobile nav details, how to choose the fallback month, file layout inside `ui/`, the color-scheme toggle's exact placement on the rail, and the bell's placement on phone width (keep it in the page header).
