# Open issues: design (2026-12-27)

Covers #9–#13, #19, #20, #21 and #25. #26 is out of scope. Five stacked PRs, in the order below.
Points marked **(call)** were not decided in the issue; they are the builder's choice, open to correction in the PR.

## 1. Polish and accessibility (#9, #10, #11, #12, #13)
- Every color lives in `ui/theme.ts`. `--series-1..8` are generated from `CATEGORY_PALETTE`; `index.html` needs one copy of the dark page color, and a test keeps it equal to the theme.
- The root `font-size: 15px` is dropped **(call)**, so Mantine sizes are the ones it was designed with. The alternative, `theme.scale`, would keep two size systems.
- The net worth card on Home is a link **(call)**: it navigates, a link may hold block content, and its amounts are read out.
- One phone breakpoint, `PHONE_QUERY` (`max-width: 47.99em`), shared by every component.

## 2. Import preview (#21)
- Three groups: "Needs a category (N)", "Possible matches with your own entries (N)", then the rest behind "Show the other N rows".
- Groups are fixed when the preview loads, so a row never moves while it is being reviewed. Only the count changes.

## 3. Rules (#20)
- `rules.match_type`: `exact` (learned), `contains`, `starts_with`. Text is cleaned with `merchantKey`, like learned rules.
- Exact first, then the longest text; on equal length "starts with" wins **(call)**.
- Saving a rule returns how many stored transactions it would change. Counted and changed: rows where this rule is the winning one, the category differs, and it was not set by hand.
- Correcting a category does not save a learned rule when the rules already give that category **(call)**, so one "contains" rule is not followed by new per-person ones.

## 4. Transactions on a phone (#25)
Approaches: hide table columns (loses the date or account), or stacked rows (everything stays). Stacked rows, like Home's Recent card **(call)**.
- Description and amount on the first line; date and category on the second. The account shows only with two or more accounts.
- Edit mode adds a line per row with the category dropdown and the same buttons as on desktop.

## 5. Forms (#19)
- Shared `EuroInput`, `PercentInput` and `DateField`, so amounts and dates behave the same everywhere.
- Typed dates are read day first (`3/4/2026` is 3 April). Mantine's default reads them month first.
- Amounts, typed or pasted, accept `12,30`, `12.30`, `1.234,50` and `1,234.50`. They use a text field, not the `NumberInput` named in the issue **(call)**: that one drops characters, so `1.234,50` became `1,23`.
- Text that can't be read as an amount or date shows an error and blocks saving; the previous value is never saved in its place.
- The import screens are not in #19 and keep their inputs.
