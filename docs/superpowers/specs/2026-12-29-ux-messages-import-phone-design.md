# Messages, Import review and phone width: design (2026-12-29)

Covers #40, #39 and #44, from the UX review. Three stacked PRs in that order, on top of #46–#50.
Look: the approved mockups, https://claude.ai/artifact/WH8iTgJuUS1KzXvYJPidWT (private to the owner).
Points marked **(call)** were not decided by the owner; they are the builder's choice, open to correction.

**Why:** the app should say whether something worked and what to do when it didn't, a large bank file should be quick to review, and a narrow window should show transactions rather than controls.

**Not included:** undo after a delete, opening the app to real phones, changes to how categories are suggested, and new filters.

## 1. Messages and errors (#40)

**Confirmations**
- Every save and delete in Transactions, Investments and Settings shows a short message: bottom right, or just above the tab bar at phone width. It says what happened ("Transaction saved") and to what.
- It disappears after 5 seconds, or later while the pointer or focus is on it **(call)**. It can be closed. A new message replaces the previous one **(call)**, so changing ten categories doesn't stack ten.
- Screen readers announce it politely, without moving focus.
- Saving an existing holding closes its dialog, like the other forms.
- Import keeps its own "Saved N transactions" screen and "Apply rule" says how many transactions changed.

**Errors**
- App not running: "The app isn't running. Open start.bat again and keep its window open, then try again." This covers any request that gets no answer.
- The app's own explanations (for example, why a name was refused) are shown as they are. An unexpected failure says "Something went wrong in the app" and suggests trying again; the technical text stays below it in small print **(call)**.
- Where a page or list fails to load there is a "Try again" button. When saving fails, the form stays open with everything typed, and its Save button is the way to retry.
- A list that failed to load never shows as empty ("No transactions match") or as zero.

**Pages**
- An unknown address shows "Page not found" with a button to Home.
- A crashing page shows "This page couldn't be shown" with "Go to Home" and "Reload this page"; the menu keeps working. If the page file couldn't be fetched because the app is stopped, it shows the "isn't running" text instead **(call)**.

**Approaches for the messages**
- *Mantine's notifications package* (picked, **call**): same version and look as the rest of the app, and it already handles timing, hovering and announcing. One small extra dependency.
- *Our own component:* no dependency, but we would rebuild and maintain that behaviour.

## 2. Import (#39)

**Preview**
- Three tabs with counts: "Needs a category", "Possible matches", "Everything else". It opens on the first one that has rows. Empty tabs stay visible with 0 **(call)**.
- A row stays in the tab where it arrived. The "Needs a category" count goes down as you choose.
- Each tab has the same pages and rows-per-page choice as Transactions, starting at 50. Choices are kept across pages, tabs, and leaving Import.
- The Source and Status columns are gone from "Needs a category". "Everything else" keeps them, because there they tell duplicates and suggested categories apart.
- Possible matches offer three visible choices: skip it, replace my entry, keep both. Skip stays the default.
- Dates look the same as in Transactions (31 Jan 2026).
- Rows that couldn't be read are listed under the tabs, as today, whichever tab is open.

**Same merchant**
- After you choose a category, a line under the row offers to use it for that merchant's other rows: "Yes, all 7 rows" or "Only this one".
- "Same merchant" means the same cleaned-up name the rules already use, so reference numbers and dates don't matter. The server sends that name with each preview row; nothing is saved earlier than today.
- It covers "Needs a category" rows on every page that still have no category **(call)**. A category you already chose is never replaced. With no such rows, or no usable name, there is no offer.
- Only one offer shows at a time, and choosing "Uncategorized" offers nothing **(call)**.

**Save bar**
- Always visible at the bottom, above the tab bar at phone width: how many rows have no category, and "Save N transactions".
- Saving with categories missing is allowed. The check for new duplicates before saving stays.

**Phone width:** each row shows description, amount, date and a full-width category picker, with no sideways scrolling.

**Column mapping:** same fields and order as now, with Mantine inputs and required fields marked. The sample of the file keeps its own sideways scroll, since a bank file can have many columns.

**Missing fields, in every form with required fields** (mapping, transaction, rule, holding, account, and the small Settings and Investments forms **(call)**)
- Save is only greyed out while it is saving.
- Pressing it with something missing marks each such field with a plain sentence, puts the cursor in the first one, and says next to Save how many are left. Nothing is sent.
- A mark goes away as soon as that field is filled in.

**Approaches for long lists**
- *Pages* (picked by the owner): familiar from Transactions, and quick with 1,000 rows.
- *One long list with a fixed Save bar:* no paging, but 1,000 category pickers make the page slow and very long.

## 3. Phone width (#44)

- **Top bar, every page:** the title, then "…", the bell and Import as an icon, on one line. The page's own buttons go in "…"; pages without any have no "…". On Transactions it holds Add transaction, Edit transactions and Export CSV. On Import, the Import icon is left out **(call)**.
- **While editing,** "Done" takes the place of "…", so leaving edit mode is one tap.
- **Filters:** search stays visible. "Filters" opens a panel from the bottom with account, category and month, and shows how many are in use. Filters apply straight away; "Show N transactions" closes the panel and "Clear all" clears the three but not the search **(call)**.
- **Rows in edit mode:** the category picker and one "…" menu with Edit, Create rule and Delete. The same menu replaces the three buttons at full width.
- **Tab bar:** More is highlighted on Investments, Import and Settings, and its menu marks the current page.
- **Sizes:** buttons, inputs, menu items and pager arrows are at least 44×44 px at phone width. Full width keeps today's sizes.

**Approaches for the page buttons**
- *Behind "…"* (picked by the owner): about 10 transactions visible at 390×844.
- *Their own row:* one tap closer, one fewer transaction visible.

## Checks

Tests first for each behaviour. Then in Chrome with made-up data, light and dark, at 1280 and 390 px:
- server stopped while loading, while saving and while changing pages; `/nope`; a page made to crash;
- a 1,000-row file reviewed and saved, including the merchant offer across pages, and the import kept when leaving the page;
- no sideways scrolling and no control under 44 px at 390 px, measured by a script;
- the accessibility check from the UX review, on the new views too.

A real screen reader and a real phone are not part of these checks.
