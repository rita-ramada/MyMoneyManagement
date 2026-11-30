# Transactions paging (issue #22, also closes #14)

Date: 2026-11-30 · Status: approved by owner

## Why
`GET /api/transactions` returns every matching row, and the Transactions page renders all of them in one table. As history grows, the page gets long and the response gets large. Home's Recent card and the notifications bell use the same unbounded request. On top of that, the bell refetches on every navigation (#14).

## Goals
- **Server paging.** `GET /api/transactions` accepts `page` (an integer ≥ 1) and `pageSize` (an integer from 1 to 100). Other values return 400. The page's size switch offers 10 / 25 / 50 / 100 (10 added at the owner's request on 2026-11-30). It returns `{ rows, total }`, where `total` counts every matching row. Without these parameters it returns page 1 with 50 rows. A page past the end returns `rows: []` with the real `total`.
- **Search in SQL.** Search filtering moves from JavaScript into the query, so `LIMIT`/`OFFSET` and `COUNT(*)` are correct. Matching stays case-insensitive and Unicode-aware ("CAFÉ" finds "Café"). A lowercase function is registered on the connection, because SQLite's `lower()` only handles ASCII.
- **`origin` filter.** `origin=import|manual` is added, so the bell can ask for the newest *imported* row (a manual entry can be newer than it).
- **Transactions page:**
  - Under the table: `Showing 51–100 of 1 234 · [Pagination] · Rows [50 ▾]`. The bar is hidden when there are no rows.
  - The URL holds `page` and `size`, next to the filters, so reload and back/forward keep your place. Default values are left out of the URL.
  - Changing any filter or the search removes `page`, which sends you back to page 1. Changing the page size also returns to page 1.
  - Edit mode stays on when you change page.
  - If a delete or recategorize empties the last page, which happens when a page past the end comes back with no rows but `total > 0`, the page steps back to the last page that has rows.
  - Export CSV still exports every matching row; the export endpoint is unchanged.
- **Home and bell use small requests:**
  - Recent: `pageSize=6`.
  - This-month fallback month: reuses the Recent query (newest row first).
  - Bell uncategorized count: `categoryId=none&pageSize=1`, using `total`.
  - Bell latest import: `origin=import&pageSize=1`, using `rows[0]`.
  - Bell queries get `staleTime: 30_000` (#14). Invalidation after imports and edits keeps them current.

## Non-goals
- Paging in reports or export. Both keep calling the unpaged repo function.
- Infinite scroll, or sorting by column.

## Approaches
1. **Page in SQL with `{ rows, total }` (chosen).** The response stays small and the count is exact. This requires moving search into SQL.
2. Keep filtering in JavaScript and slice on the server. It's simpler, but it still loads every row on each request, so the large-history problem only moves.
3. Keep returning an array and send the total in an `X-Total-Count` header. The owner chose the `{ rows, total }` shape instead.

## Left to the builder
- Repo shape: add `listTransactionsPage(db, filter, { page, pageSize })` returning `{ rows, total }`, and have `listTransactions` share the WHERE builder, so reports and export are unchanged.
- The exact layout of the paging bar, which follows the existing Mantine look.
