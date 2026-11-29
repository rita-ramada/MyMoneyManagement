# UI foundation fixes: one centered column, one top bar

Follow-up to `2026-11-29-ui-foundation.md`, on the same branch (`ui-foundation`, open PR). The owner tried the app and asked for two things:
1. Center every page the way Home is centered.
2. Make the top bar on every page the same as Home's.

**Root causes**
- Home wraps itself in a centered `Box maw={1200} mx="auto"`. The other pages use `.page { max-width: 1100px }` (`client/src/styles.css:18`), which is narrower and left-aligned. The bell sits at the right edge of that column, so it moves between pages.
- Only Home passes the gradient "+ Import CSV" to `PageHeader`. Investments passes an unstyled `<a>Export CSV</a>` and a legacy `<button className="primary">Add holding</button>` (`client/src/pages/Investments.tsx:279-280`).

**Decisions (correct these if wrong)**
- **One column:** every page sits in the same centered column, max 1200px. The column is owned by the app layout, so no page sets its own width.
- **Fixed top bar on every page:** page title on the left. On the right, always in this order: `[page's own actions] [bell] [+ Import CSV]`.
  - The bell and "+ Import CSV" are always the two rightmost items, in the same spot on every page.
  - On the Import page itself, "+ Import CSV" stays in place but is disabled, so nothing shifts.
- **Page actions in the header:** they use Mantine buttons. Secondary actions are `variant="default"`; the gradient is reserved for "+ Import CSV".

---

### Task 1: One centered column for every page

**Files:** `client/src/ui/AppLayout.tsx`, `client/src/pages/Home.tsx`, `client/src/styles.css`, test `client/src/ui/AppLayout.test.tsx`

- [ ] **Failing test.** On `/spending` and on `/`, the element with `data-testid="page-column"` has `max-width: 1200px` and `margin-left`/`margin-right: auto` (`toHaveStyle`).
- [ ] **Implement.** `AppShell.Main` wraps `children` in `<Box data-testid="page-column" maw={1200} mx="auto">`. Remove `maw`/`mx` from Home's wrapper, and change `.page { max-width: 1100px; }` to `.page { width: 100%; }`.
- [ ] **Verify.** `npm test -w client` and `npx tsc --noEmit` in `client/` both pass. Commit `fix(client): center every page in one 1200px column`.

### Task 2: Same top bar on every page

**Files:** `client/src/ui/PageHeader.tsx`, `client/src/pages/Home.tsx`, `client/src/pages/Investments.tsx`, test `client/src/ui/PageHeader.test.tsx`

- [ ] **Failing tests** in `PageHeader.test.tsx`:
  - Rendered at `/spending` with an `actions` button, the order is `actions`, then the `Notifications` button, then the "+ Import CSV" button (`compareDocumentPosition`). Clicking "+ Import CSV" navigates to `/import`.
  - Rendered at `/import`, "+ Import CSV" is present and disabled.
- [ ] **Implement.**
  - `PageHeader` always renders `[actions] [NotificationsBell] [Button variant="gradient" "+ Import CSV"]`. The Import button is disabled when the current path is `/import` (`useLocation`).
  - Home stops passing its own Import button.
  - Investments' header actions become `<Button component="a" href={exportUrls.holdings()} download variant="default">Export CSV</Button>` and `<Button variant="default" onClick={…}>Add holding</Button>`.
- [ ] **Verify.** Existing `Investments.test.tsx` still finds the `Add holding` button. `npm test -w client` and `npx tsc --noEmit` pass. Commit `fix(client): same top bar on every page`.

### Task 3: Check it in the app

- [ ] Only with the owner's go-ahead, since they run the app with `start.bat`: start the app, visit all 7 pages at 1440px wide, and record the bell's on-screen x-position on each. It must be identical on every page. Also check that content is centered on every page. Screenshot Home, Spending and Investments for the owner.
- [ ] Push to `ui-foundation` so the open PR picks it up.

**Not in this round:** the "Export CSV" / "Add transaction" controls in Transactions' filter row stay where they are. Moving them belongs to the Transactions redesign round.
