# Transactions refactor (issue #18)

Date: 2026-11-29 · Status: draft for approval

## Why
The owner finds the Transactions page messy. The filter row looks odd, with a browser month picker that shows "--------- de ----", an underlined "Export CSV" link, and an "Add transaction" button squeezed in beside the filters. Editing is also always on: every row has a live category dropdown plus Edit and Delete, so it's easy to change something by accident.

## Goals
- **Top bar.** Uses the shared header from #2: `[Export CSV] [Add transaction] [Edit] [bell] [+ Import CSV]`. The three page actions are Mantine `Button variant="default"`, the same style as Investments.
- **Locked by default.** Rows are read-only. One page-level **Edit** button switches every row into edit mode, and the button then reads **Done**. In edit mode each row gets a category dropdown plus edit and delete buttons. **The page always opens locked**, including from the bell's "Review uncategorized" link (owner's decision).
- **Filter bar.** One tidy row of Mantine inputs:
  - Account (`Select`, "All accounts")
  - Category (`Select`, with "All categories", "Uncategorized", then expense/income/transfer groups)
  - Month (`MonthPickerInput`, English, e.g. "August 2026", clearable)
  - Search (`TextInput` with a search icon)

  Filters still live in the URL (`accountId`, `categoryId`, `month`, `q`), so the bell link and Export keep working.
- **Rows** (Mantine `Table`):
  - Date (en-GB, e.g. "10 Aug 2026"), account, and description with a small "manual" badge.
  - Amount via `Money colorBySign`.
  - Category as a color dot plus name, or a dimmed "Uncategorized".
  - In edit mode, the category cell becomes a `Select`. The last column shows two icon buttons, edit (pencil) and delete (trash), each with an aria-label naming the row.
- **Add / edit form.** Opens in a Mantine `Modal` ("Add transaction" / "Edit transaction") instead of an inline section, so the table doesn't jump. Delete asks first, in a small confirm modal ("Delete "<description>"?" with [Cancel] [Delete]).
- **Empty and loading states.** `EmptyState` reads "No transactions match these filters."; a `Skeleton` shows while loading.
- **Phone.** The table sits in `Table.ScrollContainer` (min width ~640px) so it scrolls sideways inside its card, and the page never gets wider than the screen (see #17).

## Non-goals
- Restyling the fields inside `AddTransactionForm`. It moves into the modal as-is; a later polish pass can redo it.
- Server or API changes.
- Bulk edit, multi-select, or pagination.

## Anti-goals
- Any way to change a category or delete a row while the page is locked.
- A filter that stops round-tripping through the URL (it would break the bell link and Export).

## Approach
- Mantine components, plus `@mantine/dates@^8.3.18` and `dayjs` for the English month picker. Import `@mantine/dates/styles.css` after the core styles.
- Rejected: a data-grid library (overkill for one table), and restyling native controls (they can't fix the Portuguese month picker).
- Recategorizing in edit mode uses the existing `api.updateTransaction` mutation and invalidation. Changing a category still teaches a rule, as before.

## Tests (new `client/src/pages/Transactions.test.tsx`)
- Locked by default: no category dropdowns and no delete buttons. Rows show the category name.
- Opened at `?categoryId=none`, still locked.
- Clicking **Edit** shows dropdowns and edit/delete buttons, and the button reads **Done**. Clicking **Done** hides them.
- In edit mode, choosing a category calls `updateTransaction(id, { categoryId })`.
- Delete asks for confirmation; only **Delete** in the confirm modal calls `deleteTransaction`.
- **Add transaction** opens the modal.
- `?month=2026-08` shows "August 2026" in the month filter. **Export CSV**'s href carries the current filters.

## Left to the builder
Exact column widths, icon choices, how the category `Select` groups are rendered, and the confirm modal's wording beyond the line above.
