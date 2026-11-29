# Transactions Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the Transactions page (issue #18): actions in the top bar, a tidy Mantine filter bar, rows locked until a page-level Edit, and add/edit/delete in modals.

**Architecture:** `client/src/pages/Transactions.tsx` keeps reading filters from URL search params (`filterFromParams`, unchanged keys). The page is split into:
- a `TransactionFilters` bar component
- a `TransactionsTable` component that takes an `editing` flag
- the page itself, which owns the Edit toggle, the form modal and the delete-confirm modal

Data still flows through the existing `api` calls and query keys.

**Tech Stack:** React 18, Mantine 8 (`@mantine/core`, `@mantine/dates`), dayjs, TanStack Query, react-router, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-29-transactions-refactor-design.md`

## Global Constraints
- Branch `feat/transactions-refactor`. Commits that finish the issue end with `Closes #18`.
- Add `@mantine/dates@^8.3.18` and `dayjs@^1` to `client/package.json` by hand, then run root `npm install`; `npm install -w` crashes on this npm. In `main.tsx`, import `@mantine/dates/styles.css` right after `@mantine/core/styles.css`.
- **The page always opens locked**, including at `?categoryId=none`.
- Top bar order: `[Export CSV] [Add transaction] [Edit|Done]`, then PageHeader's bell and "+ Import CSV". All three page actions are `Button variant="default"`.
- Copy:
  - filter placeholders: "All accounts", "All categories"
  - category option for null: "Uncategorized"
  - empty state: "No transactions match these filters."
  - modal titles: "Add transaction" / "Edit transaction"
  - confirm: `Delete "<description>"?` with buttons "Cancel" and "Delete"
- Dates: table rows use en-GB `{ day: 'numeric', month: 'short', year: 'numeric' }` (e.g. "10 Aug 2026"); the month filter uses `valueFormat="MMMM YYYY"`.
- Tests: `npm test -w client`; typecheck: `npx tsc --noEmit` in `client/`.

## Review Focus
1. **Changing the month filter.** It must keep the other filters and write `month=YYYY-MM`; clearing it removes the param. Test in Task 1.
2. **Leaving edit mode while the form or confirm modal is open.** Pressing Done shouldn't leave a stray modal acting on a row. Task 2: Done also closes any open confirm.
3. **A row with `categoryId` null in edit mode.** The `Select` shows "Uncategorized", and picking it again sends `categoryId: null`. Test in Task 2.
4. **No accounts yet.** "Add transaction" is disabled, as today. Test in Task 1.
5. **A filter whose id no longer exists** (e.g. `?accountId=99`). The select shows the placeholder and nothing crashes. Covered because `Select` with an unknown value renders empty.

---

### Task 1: Top bar, filter bar, locked table

**Files:** Modify `client/package.json`, `client/src/main.tsx`, `client/src/pages/Transactions.tsx`, `client/src/test-utils.tsx` (no change expected). Create `client/src/pages/transactions/TransactionFilters.tsx`, `client/src/pages/transactions/TransactionsTable.tsx`. Test `client/src/pages/Transactions.test.tsx`.

**Interfaces:**
- `TransactionFilters({ filter, accounts, categories, onChange }: { filter: TransactionFilter; accounts: Account[]; categories: Category[]; onChange: (key: 'accountId' | 'categoryId' | 'month' | 'q', value: string) => void })`. An empty string clears the key.
- `TransactionsTable({ rows, accounts, categories, editing, onRecategorize, onEdit, onDelete }: { rows: Transaction[]; accounts: Account[]; categories: Category[]; editing: boolean; onRecategorize: (t: Transaction, categoryId: number | null) => void; onEdit: (t: Transaction) => void; onDelete: (t: Transaction) => void })`.
- `categoryOptions(categories: Category[])` lives in `TransactionsTable.tsx` and is exported. It returns Mantine grouped data `[{ group: 'Expenses' | 'Income' | 'Transfers', items: { value: string; label: string }[] }]`.

- [ ] **Step 1: Failing tests** in `Transactions.test.tsx`, with `api` mocked as in other page tests. Fixtures: one account, "Santander"; categories `Groceries (expense, id 1)` and `Salary (income, id 2)`; rows `Mindpoint −4800 cat 1` and `Refund +500 cat null`.
  - `locked by default`: "Groceries" is shown as text, and `queryAllByRole('combobox', { name: /Category for/ })` has length 0. No `Delete Mindpoint` button. An "Edit" button exists.
  - `still locked when opened from the bell`: same assertions at route `/transactions?categoryId=none`.
  - `top bar order`: the `Export CSV` link, then `Add transaction`, then `Edit`, then `Notifications`, in DOM order.
  - `Export CSV carries the filters`: at `?month=2026-08&q=shop`, the href contains `month=2026-08` and `q=shop`.
  - `month filter shows English month`: at `?month=2026-08`, `getByText('August 2026')`.
  - `amounts and dates`: `+5,00 €` (normalized) and `10 Aug 2026` are present.
  - `Add transaction disabled with no accounts`.
- [ ] **Step 2:** Run `npm test -w client -- src/pages/Transactions.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Add the deps and styles import. Build the two components and wire them into the page with `PageHeader actions`.
  - Filters: `Select` (clearable, placeholder "All accounts"); `Select` (clearable, "All categories", first option `{value:'none',label:'Uncategorized'}` then the groups); `MonthPickerInput` (label "Month", clearable, value `filter.month ? \`${filter.month}-01\` : null`, onChange → `v ? v.slice(0,7) : ''`); `TextInput` (label "Search", `IconSearch`). Lay them out in a `Group` inside a `Card`.
  - Table: `Table.ScrollContainer minWidth={640}`, `highlightOnHover`; category cell `● name` or dimmed "Uncategorized"; amount `Money colorBySign`; "manual" `Badge` size xs.
  - Empty state: `EmptyState`.
- [ ] **Step 4:** Run `npm test -w client` and `npx tsc --noEmit`. Expected: all pass.
- [ ] **Step 5:** Commit `feat(client): Transactions top bar, filter bar and locked table (#18)`.

### Task 2: Edit mode, recategorize, delete confirm

**Files:** Modify `Transactions.tsx` and `transactions/TransactionsTable.tsx`. Test `Transactions.test.tsx`.

- [ ] **Step 1: Failing tests:**
  - `Edit toggles edit mode`: click "Edit" → 2 comboboxes named `Category for Mindpoint` / `Category for Refund`, buttons `Edit Mindpoint` and `Delete Mindpoint`, and the toggle reads "Done". Click "Done" → none of those remain.
  - `recategorize in edit mode`: choose "Salary" in `Category for Mindpoint` → `updateTransaction` called with `(id, { categoryId: 2 })`.
  - `uncategorized row shows Uncategorized`: in edit mode, the `Category for Refund` input value is "Uncategorized"; choosing "Groceries" sends `{ categoryId: 1 }`.
  - `delete asks first`: click `Delete Mindpoint` → dialog `Delete "Mindpoint"?`. "Cancel" → `deleteTransaction` not called. Again → "Delete" → called with the id.
- [ ] **Step 2:** Run the test file. Expected: FAIL.
- [ ] **Step 3:** Implement:
  - Page state `editing: boolean` (initially `false`) and `confirmDelete: Transaction | null`. Done also clears `confirmDelete`.
  - Category `Select` per row: `aria-label="Category for <description>"`, data = `[{value:'', label:'Uncategorized'}, ...categoryOptions]`, `allowDeselect={false}`.
  - Edit and delete `ActionIcon`s with `aria-label="Edit <description>"` / `"Delete <description>"`.
  - Confirm `Modal` with the copy from Global Constraints.
- [ ] **Step 4:** Run the suite and tsc. Expected: pass.
- [ ] **Step 5:** Commit `feat(client): Transactions edit mode with confirm before delete (#18)`.

### Task 3: Add/edit form in a modal, then check it in the app

**Files:** Modify `Transactions.tsx`. Test `Transactions.test.tsx`.

- [ ] **Step 1: Failing tests:**
  - `Add transaction opens a modal`: click → dialog named "Add transaction" containing the existing form (e.g. its "Description" field).
  - `edit opens the modal with the row`: in edit mode, `Edit Mindpoint` → dialog "Edit transaction" with Description value "Mindpoint".
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Render `AddTransactionForm`, unchanged, inside `Modal` (size "lg"). `onSaved` closes it and invalidates as today; `onCancel` closes it.
- [ ] **Step 4:** Run the suite and tsc. Expected: pass.
- [ ] **Step 5: In the app.**
  - Build into a scratch `--outDir`, serve with `vite preview --port 4173` (it proxies the API to the owner's app on 4321, whose port is never touched), and screenshot Transactions at 1440px (locked, then edit mode) and at 390px.
  - Run the phone check: page width 390 and tab bar bottom 844.
  - Stop the preview server afterwards.
- [ ] **Step 6:** Commit `feat(client): add/edit transaction in a modal`, with `Closes #18` in the message body. Push and open the PR.
