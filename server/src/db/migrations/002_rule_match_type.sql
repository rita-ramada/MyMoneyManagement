-- 'exact' rules are learned from corrections; the others are written by hand.
ALTER TABLE rules ADD COLUMN match_type TEXT NOT NULL DEFAULT 'exact'
  CHECK (match_type IN ('exact', 'contains', 'starts_with'));
DROP INDEX idx_rules_merchant_key;
CREATE UNIQUE INDEX idx_rules_match ON rules(match_type, merchant_key);
