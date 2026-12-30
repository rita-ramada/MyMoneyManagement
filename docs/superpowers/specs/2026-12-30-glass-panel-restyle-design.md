# Glass panel restyle: design (2026-12-30)

A new look for the whole app, and new layouts for Home and Spending.
Mockups: https://claude.ai/artifact/7C5A4gLVfK5FRdVr4JRs2T#page-r5 (private to the owner), option 1, "Glass panel".
Points marked **(call)** were not decided by the owner; they are the builder's choice, open to correction.
Where this document and the mockup differ, this document wins.

**Why:** the owner wants the feel of the VELO dashboard: big thin numbers, very round shapes, some transparency. "Where did my money go?" should be answered at a glance.

**Not included:** a search box in the top bar, choosing colours per category, new layouts for the other five pages, and the Import (#39) and phone (#44) work, which comes after this in the new look.

**Must not happen:** black panels, lime highlights, a single-colour page, a rainbow of category colours, or cut-off menu labels.

## Order

Three pull requests, each checked by the owner before the next. They start after #51 is merged.

1. **The look, on every page:** colours, font, cards, menu, top bar, category icons.
2. **Home**
3. **Spending**

## 1. The look

**Colours**

| | Light | Dark |
|---|---|---|
| Page | `#eef1f5` | `#14171d` |
| Card | `#ffffff` | `#1f252f` |
| Text / quieter text | `#1c2433` / `#4a5466` | `#f1f4fa` / `#b0b9ca` |
| Main (blue) | `#34568b` | `#9db9e6` |
| Accent (apricot) | `#e9895b` | `#f0a07a` |

- Buttons are plain blue; the purple gradient goes.
- Income and gains are blue with a + or ▲, not green **(call)**. Red stays for errors, deletes and losses. Warnings keep their amber.
- In charts with two series, the main one is blue and the other pale blue. Bank accounts are apricot and investments blue everywhere.

**Shapes and font**
- Cards have 34 px corners (24 px at phone width **(call)**). Buttons, pickers and small labels are pill-shaped; icon buttons are circles.
- The font is Outfit, bundled with the app so it works offline. Its licence allows this.
- Headline amounts are large and thin, with smaller cents. Amounts in lists stay normal size.

**Transparency**
- Soft blue and apricot circles sit still behind the page, in the same place on every page.
- Glass: the menu on every page, and each page's main card (the ring panel on Home and Spending, the headline card on Net worth, the holdings on Investments). Every other card is solid, in light and dark. *(Widened after the owner tried step 1.)* Menus, pickers and dialogs are solid too, so text never sits over text.
- If the computer is set to reduce transparency, glass becomes solid **(call)**.

**Menu and top bar**
- The menu is a floating rounded panel, 96 px wide, with circular icons and full labels. In a short window it tightens so every item stays visible **(call)**.
- At phone width, the tab bar is a floating pill at the bottom.
- The top bar is a white pill: title, the page's own buttons, bell, + Import CSV. Nothing moves between pages.

**Category icons**
- Each category gets an icon, shown in a circle wherever its coloured dot is today. Outside the ring and its list, the circle is pale blue for every category.
- The 16 categories the app comes with get a fitting icon each. All others start with a tag icon, and uncategorized shows a question mark.
- In Settings > Categories, each row's "…" menu has "Change icon": about 40 icons to pick from. New categories can be given one when added.
- The icon is saved with the category, so renaming keeps it and backups include it. The database gains one column; existing data isn't otherwise changed.

**The other five pages** (Transactions, Import, Investments, Net worth, Settings) keep their layouts and only take on this look. The purple net worth card becomes a white card with a large number and a bank/investments bar.

## 2. Home

- **Spent card:** the month's spending in large figures, the last four months to click, income and invested. Clicking a month changes this card and the ring panel; the other cards stay.
- **The current month isn't over**, so it doesn't claim "less than November". It says "so far; November ended at 1 214,80 €" **(call)**. Finished months show the change, such as "▼ 8,9% less than October".
- **Net worth card:** total, change, bank/investments bar and a 12-month chart. It opens Net worth.
- **Recent:** the newest six transactions, with their category.
- **Ring panel (glass):** the ring, the list beneath it, and "See all spending", which opens Spending on the same month.
- **At phone width:** spent, ring, net worth, recent.

**The ring**
- It shows the five biggest categories, then the rest together as "Everything else". That isn't called "Other" because the app already has a category with that name **(call)**. With six or fewer categories, each has its own slice.
- The biggest is always apricot and the rest run from dark to light blue, with pale apricot for the sixth. A category's colour can change from month to month; its icon doesn't.
- Slices carry the category's icon when they are big enough for it. Very small ones get a minimum size so they can be seen; the list has the exact figures **(call)**.
- The list gives icon, name, share, change from the month before, and amount. In the current month the change is left out, for the same reason as above **(call)**.
- The centre names the biggest category and its share.
- A category whose refunds exceed its spending is left out of the ring, as on Home today. Shares are of the total shown in the ring.
- Screen readers get the list, not the drawing.

**No data:** a month without transactions keeps today's message and the button to the latest month with some. The loading, failed and "app isn't running" states keep today's behaviour.

## 3. Spending

- **Ring panel (glass, left):** the same ring with the month's total in the centre. The list shows every category, including those under "Everything else" and those with a net refund. Its button opens that month's transactions.
- **Top card:** the last five months to click, a picker for older months, the account picker, then income, net and invested. "N uncategorized" stays there when there are any, with its link.
- **Income vs expenses:** pairs of bars for 12 months. The net line goes; net appears when pointing at a month and in the table for screen readers **(call)**.
- **Top merchants:** merchant, share of spending, payments, spent. The mockup's category column is left out, because one merchant can have payments in several categories **(call)**.
- Month and account stay in the address, so Back and reload keep them.
- **At phone width:** top card, ring, chart, merchants.

## Approaches

**Rollout**
- *The look first, then Home, then Spending* (picked by the owner): the app always matches.
- *Home and Spending first:* the mockup sooner, but two looks side by side for a while.
- *All at once:* no in-between stage, but hard to check.

**Colours in the ring**
- *By size* (picked by the owner): two colours are enough.
- *Fixed per category:* steadier, but needs many colours.

**Building the look (call)**
- *Change the existing theme* (picked): most pages already take their colours and card style from it, so they follow with few edits.
- *New components beside the old ones:* safer page by page, but leaves two systems to maintain.

**Drawing the ring (call)**
- *A small drawing of our own* (picked): rounded slices with icons are simple to draw exactly.
- *The chart library's pie:* gives tooltips for free, but not this shape without workarounds.

## Checks

Tests first for each behaviour, including the ring's grouping, small slices, refunds, the unfinished month, and icons surviving a rename and a database upgrade. The existing tests keep running; those that check the old colours change with them.

- Text contrast of at least 4.5:1, measured by a test, including on glass over the strongest part of each circle.
- In Chrome with made-up data, every page in light and dark at 1280 and 390 px: no sideways scrolling, no cut-off labels, and the menu complete in a 650 px high window.
- The database upgrade is tried on a copy, never on the owner's own data.
