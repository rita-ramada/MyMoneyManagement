-- An icon key (shared/src/categoryIcons.ts), or NULL for the plain tag.
ALTER TABLE categories ADD COLUMN icon TEXT;
UPDATE categories SET icon = CASE name
  WHEN 'Groceries' THEN 'cart'
  WHEN 'Rent/Housing' THEN 'home'
  WHEN 'Utilities' THEN 'bulb'
  WHEN 'Transport' THEN 'bus'
  WHEN 'Subscriptions' THEN 'repeat'
  WHEN 'Eating Out' THEN 'fork'
  WHEN 'Shopping' THEN 'bag'
  WHEN 'Health' THEN 'health'
  WHEN 'Leisure' THEN 'movie'
  WHEN 'Travel' THEN 'plane'
  WHEN 'Fees' THEN 'receipt'
  WHEN 'Other' THEN 'dots'
  WHEN 'Salary' THEN 'briefcase'
  WHEN 'Other Income' THEN 'coins'
  WHEN 'Transfer' THEN 'exchange'
  WHEN 'Investing' THEN 'chart'
END;
