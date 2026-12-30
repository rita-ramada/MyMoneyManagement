# Spending with the ring (restyle step 3 of 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Spending shows the month as a ring with every category listed beside it, five months to click, and how much each merchant took.

**Architecture:** The page keeps month and account in the address and passes one report to four cards: top, ring panel, chart, merchants. The ring, its list and the month strip from Home are reused and slightly extended. The server's spending report gains two facts it leaves out today: refunds bigger than the spending, and the total paid to merchants. No database change.

**Tech Stack:** React 18, Mantine 8.3, React Query 5, Recharts 2, Express 5, Vitest 5. Nothing new to install.

**Spec:** `docs/superpowers/specs/2026-12-30-glass-panel-restyle-design.md`, section 3.

## Global Constraints

- Branch `feat/spending-ring`, one PR at the end. The owner tries it with made-up data before the PR.
- The circles behind the page stay where they are (`.backdrop` is not touched). Only the ring panel is glass; the top card, with its pickers, is solid.
- Month and account stay in the address, so Back and reload keep them.
- Home looks and works as it does today.
- Everything works offline. Text contrast at least 4.5:1.
- Phone width is `(max-width: 47.99em)`; Spending is one column up to 1100 px, like Home.
- Made-up names only in tests, commits and the PR.
- Never use port 4321 or the owner's database. Chrome checks: server on 4399, preview on 4173, both stopped afterwards.
- `.superpowers/all.sh` runs both type checks and both suites at the same time.

## Decisions the spec leaves open

- **Two groups in the list.** With more than six categories, the first five come first, then a small heading "Everything else · 12%" and the categories in it, all in that slice's pale apricot. This ties the list to the ring.
- **Refunds.** A category that got back more than was spent shows a negative amount and "refunded" instead of a share. The month's total still leaves it out, as on Home, so the list can add up to less than the total.
- **Spent last month, nothing this month.** Listed with 0,00 € and "▼ 100%" in finished months; left out of the current month, which isn't over.
- **Merchant share** is of everything paid that month before refunds. Against the total after refunds, a merchant could show more than 100%.
- **Switching month keeps the old figures** until the new ones arrive, as on Home. **Switching account doesn't**: one account's figures would sit beside another's name.

## Review Focus

- Switching account while loading: never the old account's figures (Task 3).
- A month whose report fails: the month buttons and pickers are still there to choose another (Task 3).
- A chosen account carries on to the transactions links, so the rows match the figures (Tasks 3 and 4).
- Only refunds in a month: no ring, no crash, the refunds still listed (Task 4).
- Long merchant names and amounts of 10 000,00 € or more at 390 px (Tasks 4 and 5).

---

### Task 1: What the report leaves out

**Files:**
- Modify: `shared/src/types.ts`, `server/src/reports/spending.ts`; report fixtures in `client/src/{App,feedback}.test.tsx`, `client/src/ui/AppLayout.test.tsx`, `client/src/pages/{Home,Spending}.test.tsx`
- Test: `server/src/reports/spending.test.ts`

**Interfaces — Produces**, on `SpendingSummary`:
- `byCategory[].cents` can be negative: more refunded than spent. `prevCents` never is.
- `paidCents: number`: all expense payments of the month before refunds, with or without a merchant name.

- [ ] **Step 1: Write the failing tests**
  - Shopping with −10,00 € and a refund of +25,00 €: `cents` is `-1500`, `totalExpenseCents` is `0`, the month's `expenseCents` in `last12` is `0`. It is listed even with nothing the month before, and comes last.
  - The same month seen from the next one: `prevCents` is `0`.
  - Groceries −50,00 € and −20,00 €, a payment without a merchant name −5,00 €, a refund +30,00 €: `paidCents` is `7500`. Income, investing and transfers don't count.
  - A category with nothing in both months is still left out.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Floor at 0 where totals and the month before are read, not where categories are added up. Replace the old expectation that a refunded category is floored in `byCategory`.
- [ ] **Step 4: Run `.superpowers/all.sh`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(server): spending report tells refunds and total paid`

### Task 2: Shared parts, used by Home as before

**Files:**
- Modify: `client/src/ui/{ring.ts,SpendingRing.tsx,MonthStrip.tsx,charts.tsx,HeroCard.tsx,NetWorthHero.tsx}`, `client/src/format.ts`, `client/src/pages/home/{RingCard,SpentCard}.tsx`, `client/src/styles.css`
- Test: `client/src/ui/{ring,SpendingRing,MonthStrip}.test.*`, `client/src/format.test.ts`

**Interfaces — Produces:**
- `RingPart.share: number | null`; null when nothing was spent. The parts from `ringParts` always have one.
- `listGroups(byCategory, finished: boolean): { main: RingPart[]; rest: RingPart[]; other: RingPart[]; restShare: number }`. `main` and `rest` match the ring's slices; `rest` is empty with six categories or fewer. `other` has the zero and refunded ones; the zero ones only when `finished`.
- `isComparable(report: SpendingSummary, current: string): boolean`: the month is over and the one before had spending. Moved out of `RingCard`.
- `<RingList parts showChange label? firstRank? />`. `firstRank` (default 0) is the colour place of the first row; `null` gives the plain pale blue circle. A null share reads `refunded` when negative; at zero only the change shows.
- `<MonthStrip count value current onChange />` works out its own months: it ends at `current`, moves only when `value` isn't in it, and then shows "← Back to December 2026". Moved out of `SpentCard`. `value` may be undefined: nothing is pressed.
- `monthName(m)` and `shortMonthName(m)` beside `longMonth` in `charts.tsx`; `formatPct(n)` in `format.ts`, one decimal, `8,9`. The copies in `SpentCard`, `NetWorthHero`, `HeroCard` and `MonthStrip` go.

- [ ] **Step 1: Write the failing tests**
  - `listGroups` with eight categories: five in `main`, three in `rest`, `restShare` equal to the ring's last slice. With six: all in `main`.
  - One at 0 and one at −15,00 €: both in `other` when finished, only the second when not.
  - `RingList` with `firstRank={5}`: every icon in `--rank-6`. With `null`: no rank colour. A refunded row reads `refunded`, with no share and no arrow.
  - `MonthStrip count={5}`: August to December for December 2026; choosing August moves nothing; with `value="2026-03"` it ends in March and offers the way back.
  - `formatPct(8.94)` is `8,9`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `.superpowers/all.sh`.** Expected: PASS, with `Home.test.tsx` unchanged since Task 1.
- [ ] **Step 5: Commit** `refactor(client): ring list and month strip ready for Spending`

### Task 3: Top card and the page around it

**Files:**
- Create: `client/src/pages/spending/TopCard.tsx`
- Modify: `client/src/pages/Spending.tsx`, `client/src/styles.css`
- Delete: `client/src/ui/StatCard.tsx` (nothing else uses it) and the `.stats` rule
- Test: `client/src/pages/Spending.test.tsx`

**Interfaces — Produces:** `<TopCard month current accountId accounts report onMonth onAccount />`. `month` is the one in the address, or the report's when there is none.

- [ ] **Step 1: Write the failing tests** (the clock is 2026-11-29)
  - Five month buttons, July to November. Clicking October puts `month=2026-10` in the address, keeps `accountId`, and loads that report.
  - The month picker and account picker keep their names and still work. A month from the picker that isn't in the strip appears in it.
  - Income, Net (saved) and Invested, net in red when negative and blue when positive. Expenses is no longer here; it is in the ring.
  - "3 uncategorized" links to `/transactions?categoryId=none&month=2026-11`, plus `&accountId=2` when that account is chosen. Not shown at zero.
  - While October loads, November's figures stay. While another account loads, no figures show.
  - When the report fails, the error shows and the buttons and pickers are still there.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** One solid card: strip on the left, pickers on the right, figures below. `placeholderData: (prev, query) => (query?.queryKey[2] === accountId ? prev : undefined)`.
- [ ] **Step 4: Run client tests and types.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(client): Spending's months, pickers and figures in one card`

### Task 4: Ring panel, chart, merchants, and the layout

**Files:**
- Create: `client/src/pages/spending/{RingPanel,HistoryCard,MerchantsCard}.tsx`
- Modify: `client/src/pages/Spending.tsx` (`CategoriesCard` goes; `sinceFirstData` moves to `HistoryCard.tsx`), `client/src/styles.css` (the `.hbar*` rules go)
- Test: `client/src/pages/Spending.test.tsx`

**Interfaces — Consumes:** `ringParts`, `listGroups`, `isComparable`, `SpendingRing`, `RingList`, `paidCents`.

- [ ] **Step 1: Write the failing tests**
  - Ring panel: glass, titled "Where it went" with the month. The centre reads `Spent`, or `Spent so far` in the current month, and the total. Screen readers get the same as text, since the drawing is hidden from them.
  - Eight categories: all eight listed, three of them under "Everything else · 9%".
  - The change shows for October and not for November, the unfinished month.
  - "See November's transactions" links to `/transactions?month=2026-11`, plus the account when one is chosen.
  - Only refunds: `No spending in November 2026.`, no ring, the refunds listed.
  - Chart: income and expenses as bars, no net line and no Net in the legend. Its table still has a Net column. Subtitle: `Up to November 2026`.
  - Pointing at a month lists income, expenses and net.
  - Merchants: columns Merchant, Share, Payments, Spent. 180,00 € of 480,00 € paid reads `38%`.
  - Order for screen readers and phones: top card, ring, chart, merchants.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Grid of `1fr 1.75fr`: ring panel on the left over all rows, the other three on the right. One column up to 1100 px. The chart is a `BarChart` whose tooltip is a small component of our own that adds net. A single month keeps today's three bars.
- [ ] **Step 4: Run `.superpowers/all.sh`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(client): Spending shows the ring with every category`

### Task 5: Check in the browser, review, owner's test, PR

- [ ] **Step 1:** Build, start the scratch server and preview, and script Spending in light and dark at 1920, 1280, 1101, 960 and 390 px. Expected: no sideways scrolling, no new axe findings, nothing requested from outside the computer.
- [ ] **Step 2:** Look at every screenshot, also with: one category, twelve categories, a refunded one, 12 345,67 €, a long merchant name, an empty month, one account chosen, a stopped server. Compare Home before and after: no difference.
- [ ] **Step 3:** One fresh reviewer on the whole branch. Fix what is confirmed and run the tests again.
- [ ] **Step 4:** Leave the test app running for the owner and wait for their verdict.
- [ ] **Step 5:** Push and open the PR once they approve. Stop the scratch server and preview.
