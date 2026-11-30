# Transactions Paging Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Page the Transactions grid on the server, and move Home and the bell onto small requests.

**Architecture:** The repo gets a paged list function that shares its WHERE builder with the unpaged one, which reports and export keep using. Search moves into SQL through a Unicode lowercase function registered on the connection. The route returns `{ rows, total }`. On the client, `api.listTransactions(filter, paging)` takes paging separately from the filter, so export URLs never carry `page` or `pageSize`.

**Tech Stack:** Express + zod + better-sqlite3 (server); React 19 + Mantine 8 + TanStack Query + react-router (client); Vitest, supertest, Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-30-transactions-paging-design.md`

## Global Constraints
- `page`: an integer ≥ 1. `pageSize`: an integer from 1 to 100. Defaults are page 1 and 50 rows. Anything else returns 400.
- Response: `{ rows: Transaction[], total: number }`. A page past the end returns `rows: []` with the real `total`.
- Order: `date DESC, id DESC`. This is stable across pages.
- The page's size switch offers 25 / 50 / 100. URL params are `page` and `size`. Default values are left out of the URL.
- Label copy: `Showing 51–100 of 1 234`. Use an en dash, and format numbers with `toLocaleString('en-GB')`, then replace commas with spaces to get the `1 234` look.
- Bell queries: `staleTime: 30_000`.
- Commands: `npm test -w server`, `npm test -w client`, and `npx tsc --noEmit` in both `client/` and `server/`.

## Review Focus
1. A search containing `%` or `_` (e.g. "50%") must match literally. Use `instr`, not `LIKE`. Test this in Task 1.
2. A bad `?page=abc` or `?size=7` in the browser URL must fall back to the defaults, not send a 400 to the server. Test this in Task 3.
3. When a delete empties the last page, the page steps back to the new last page instead of showing an empty table with `total > 0`. Test this in Task 3.
4. Export CSV after paging must not contain `page` or `size`. Test this in Task 3.
5. A search for "CAFÉ" must still find "Café" once search moves into SQL. The existing test covers this; keep it passing in Task 1.

---

### Task 1: Server paging, SQL search, origin filter

**Files:**
- Modify: `server/src/db/db.ts`: register `ulower` after opening.
- Modify: `server/src/db/repo.ts:282-312`: filter gets `origin`, search moves into SQL, add `listTransactionsPage`.
- Modify: `server/src/routes/transactions.ts:14-20, 48-57, 66-69`
- Modify: `shared/src/types.ts`: add `TransactionPage`.
- Test: `server/src/routes/transactions.test.ts`

**Interfaces:**
- Produces: `interface TransactionPage { rows: Transaction[]; total: number }` in `shared/src/types.ts`.
- Produces: `repo.listTransactionsPage(db, f: TransactionFilter, p: { page: number; pageSize: number }): TransactionPage`.
- Produces: `TransactionFilter.origin?: 'import' | 'manual'`, accepted as the query param `origin`.
- Unchanged: `repo.listTransactions(db, f): Transaction[]`. Reports and export still use it.

- [ ] **Step 1: Write the failing tests**

Update `'newest first and filters'` to read `.body.rows` and assert `body.total === 3`. Then add:

```ts
test('pages with a stable order and an exact total', async () => {
  // 3 rows from beforeEach of this describe; add 2 on the same date to test the id tiebreak
  await post({ ...base, date: '2026-04-10', description: 'A' });
  await post({ ...base, date: '2026-04-10', description: 'B' });
  const page = async (q: object) => (await request(app).get('/api/transactions').query(q)).body as TransactionPage;
  const p1 = await page({ pageSize: 2, page: 1 });
  const p2 = await page({ pageSize: 2, page: 2 });
  const p3 = await page({ pageSize: 2, page: 3 });
  expect(p1.total).toBe(5);
  expect([...p1.rows, ...p2.rows, ...p3.rows].map((t) => t.id)).toEqual((await page({})).rows.map((t) => t.id));
  expect(p3.rows).toHaveLength(1);
  expect(await page({ pageSize: 2, page: 9 })).toEqual({ rows: [], total: 5 });
  expect((await page({})).rows).toHaveLength(5); // default size 50
});

test('search is literal for % and _, and counts match', async () => {
  await post({ ...base, description: 'DISCOUNT 50% OFF' });
  await post({ ...base, description: 'FOO_BAR' });
  const body = async (q: string) => (await request(app).get('/api/transactions').query({ q })).body as TransactionPage;
  expect((await body('50%')).total).toBe(1);
  expect((await body('_')).rows.map((t) => t.description)).toEqual(['FOO_BAR']);
});

test('origin filter', async () => {
  // insert one imported row directly (origin='import') and assert origin=import returns only it, origin=manual excludes it
});

test('invalid paging is 400', async () => {
  for (const q of [{ page: 0 }, { page: 'x' }, { pageSize: 0 }, { pageSize: 101 }, { origin: 'bank' }])
    expect((await request(app).get('/api/transactions').query(q)).status).toBe(400);
});
```

The origin test needs an imported row. Insert it with SQL, following the columns used in `import.test.ts`, or create it through `POST /api/import/commit`.

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `npm test -w server -- transactions`
Expected: FAIL, because the body is an array and has no `total`, and the paging params are ignored.

- [ ] **Step 3: Implement**
- `db.ts`: `db.function('ulower', { deterministic: true }, (s) => (s == null ? null : String(s).toLowerCase()))`.
- `repo.ts`: extract `transactionWhere(f): { sql: string; args: (string|number)[] }`. Search becomes `instr(ulower(description), ?)` with `f.q.toLowerCase()`, and origin becomes `origin = ?`. `listTransactions` uses it with no limit. `listTransactionsPage` runs `SELECT count(*)` and then `... ORDER BY date DESC, id DESC LIMIT ? OFFSET ?`, with offset `(page-1)*pageSize`.
- `transactions.ts`: add `origin: z.enum(['import','manual']).optional()` to `filterSchema` and pass it through in `parseFilter`. Add a `pageSchema` with `page` (default 1) and `pageSize` (default 50, max 100); both are strings in the query, as positive ints. The GET handler parses both and returns `listTransactionsPage`. Export ignores paging. `filterSchema` must not be `.strict()`, so page params on the export URL stay harmless.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `npm test -w server`, then `npx tsc --noEmit` in `server/`.
Expected: everything passes, including the reports and export tests (they're unchanged).

- [ ] **Step 5: Commit**

`git commit -m "feat(server): page GET /api/transactions and return { rows, total } (#22)"`

---

### Task 2: Client API, Home and bell on small requests

**Files:**
- Modify: `client/src/api.ts:78`
- Modify: `client/src/ui/notifications.ts`
- Modify: `client/src/pages/Home.tsx:74, 135`
- Test: `client/src/ui/notifications.test.ts`, `client/src/ui/NotificationsBell.test.tsx`, `client/src/pages/Home.test.tsx`, and the mocks in `PageHeader.test.tsx` and `Spending.test.tsx`.

**Interfaces:**
- Consumes: `TransactionPage` (Task 1).
- Produces: `api.listTransactions(f?: TransactionFilter, p?: { page?: number; pageSize?: number }): Promise<TransactionPage>`. It sends `page` and `pageSize` only when they're set.
- Produces: `TransactionFilter.origin?: 'import' | 'manual'` on the client type. `txQuery` includes it.
- Produces: `buildNotifications({ uncategorizedCount: number; latestImport: Transaction | undefined; accounts; today })`.
- The Transactions page (Task 3) temporarily reads `.rows` so the build stays green. Make that one-line change here.

- [ ] **Step 1: Write the failing tests**
- `notifications.test.ts`: switch to the new input shape. Same expectations: `uncategorizedCount: 3` gives "3 uncategorized transactions", and `latestImport: undefined` gives "No imports yet".
- `NotificationsBell.test.tsx`: mocks return `{ rows, total }`. Assert that the calls are `listTransactions({ categoryId: 'none' }, { pageSize: 1 })` and `listTransactions({ origin: 'import' }, { pageSize: 1 })`. Add `'uses total for the count'`: rows has 1 item and total is 42, so the bell shows "42 uncategorized transactions".
- `Home.test.tsx`: mocks return `{ rows, total }`. Assert that Recent calls `listTransactions({}, { pageSize: 6 })` and shows at most 6 rows.
- `PageHeader.test.tsx` and `Spending.test.tsx`: mocks become `{ rows: [], total: 0 }`.

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `npm test -w client`
Expected: FAIL on the new call-argument and total assertions.

- [ ] **Step 3: Implement**
- `notifications.ts`: query keys are `['transactions', { categoryId: 'none' }, { pageSize: 1 }]` and `['transactions', { origin: 'import' }, { pageSize: 1 }]`. Add `staleTime: 30_000` to these two and to `accounts`.
- `Home.tsx`: `ThisMonthCard` and `RecentCard` share one query, key `['transactions', {}, { pageSize: 6 }]`. The fallback month reads `data.rows[0]`.
- The prefix invalidation `invalidate('transactions')` still covers every key.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `npm test -w client`, then `npx tsc --noEmit` in `client/`.
Expected: PASS.

- [ ] **Step 5: Commit**

`git commit -m "feat(client): Home and bell use small paged requests (#22)" -m "Closes #14"`

---

### Task 3: Transactions page paging bar

**Files:**
- Create: `client/src/pages/transactions/TransactionsPager.tsx`
- Modify: `client/src/pages/Transactions.tsx`
- Test: `client/src/pages/Transactions.test.tsx`

**Interfaces:**
- Consumes: `api.listTransactions(filter, { page, pageSize })` (Task 2).
- Produces: `TransactionsPager({ page, pageSize, total, onPage(n), onPageSize(n) })`. It renders the label, a Mantine `Pagination` (total pages = `ceil(total/pageSize)`) and a `Select` labelled "Rows" with options 25/50/100.
- Produces: `pagingFromParams(p: URLSearchParams): { page: number; pageSize: 25|50|100 }`. Invalid or missing values fall back to page 1 and 50 rows.

- [ ] **Step 1: Write the failing tests** (mocks return `{ rows, total }`)
- `'shows the range label and pages'`: total is 120 at `/transactions`. Expect `Showing 1–50 of 120`. Click page 2, and expect the call `({…filter}, { page: 2, pageSize: 50 })` and the label `Showing 51–100 of 120`.
- `'page and size come from the URL'`: at `/transactions?page=3&size=25` with total 120, expect the call `{ page: 3, pageSize: 25 }` and the label `Showing 51–75 of 120`.
- `'bad paging params fall back to defaults'`: at `/transactions?page=abc&size=7`, expect `{ page: 1, pageSize: 50 }`.
- `'changing a filter or the size goes back to page 1'`: start at `?page=3`, type in Search, and expect the next call to have `page: 1`. Do the same when changing Rows to 100.
- `'edit mode survives paging'`: click Edit, go to page 2, and expect the Done button and the row category inputs to still be there.
- `'empty last page steps back'`: at `?page=3`, the mock returns `{ rows: [], total: 100 }` for page 3 and real rows for page 2. Expect a call with `page: 2`.
- `'export ignores paging'`: at `?page=2&size=25`, the Export CSV href has no `page` or `size`.
- `'no pager when there are no rows'`: total 0 shows the empty state and no "Showing" label.

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `npm test -w client -- Transactions`
Expected: FAIL, because there's no pager.

- [ ] **Step 3: Implement**
- `Transactions.tsx`: the query key becomes `['transactions', filter, paging]`, keeping `keepPreviousData`. `setParam` (filters) also deletes `page`. Changing the page sets `page` (or deletes it when it's 1). Changing the size sets `size` (or deletes it when it's 50) and deletes `page`. Use `replace: true` for filters, as today, but push history entries for page changes so back/forward works. Render the pager under the table inside the Card when `total > 0`.
- Step back: in an effect, when `!txs.isPlaceholderData && data.rows.length === 0 && data.total > 0 && page > 1`, set `page` to `ceil(total/pageSize)` with `replace: true`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `npm test` at the root, then `npx tsc --noEmit` in `client/`.
Expected: everything passes.

- [ ] **Step 5: Commit**

`git commit -m "feat(client): Transactions table pages 25/50/100 with page in the URL" -m "Closes #22"`

---

After Task 3: check it by hand with a scratch build and `vite preview` on port 4173. Don't take port 4321. Then one fresh reviewer, then the PR.
