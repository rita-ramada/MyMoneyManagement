import type { Database } from 'better-sqlite3';
import { ruleMatcher } from '../categorize/rules';
import type {
  Account, BankProfile, Category, CategoryInput, Holding, HoldingContribution, HoldingValuation, Rule, Transaction, TransactionPage,
} from '@mmm/shared/src/types';

export function listCategories(db: Database): Category[] {
  return db.prepare('SELECT id, name, kind, icon FROM categories ORDER BY id').all() as Category[];
}

export function getSetting<T>(db: Database, key: string, fallback: T): T {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? (JSON.parse(row.value) as T) : fallback;
}

export function setSetting(db: Database, key: string, value: unknown): void {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, JSON.stringify(value));
}

// ---- accounts ----
type AccountInput = Omit<Account, 'id'>;
interface AccountRow {
  id: number;
  name: string;
  bank_profile_id: number | null;
  opening_balance_cents: number;
  opening_balance_date: string;
}
const toAccount = (r: AccountRow): Account => ({
  id: r.id,
  name: r.name,
  bankProfileId: r.bank_profile_id,
  openingBalanceCents: r.opening_balance_cents,
  openingBalanceDate: r.opening_balance_date,
});

export function listAccounts(db: Database): Account[] {
  return (db.prepare('SELECT * FROM accounts ORDER BY id').all() as AccountRow[]).map(toAccount);
}
export function getAccount(db: Database, id: number): Account | undefined {
  const r = db.prepare('SELECT * FROM accounts WHERE id = ?').get(id) as AccountRow | undefined;
  return r && toAccount(r);
}
export function createAccount(db: Database, a: AccountInput): Account {
  const info = db
    .prepare(
      'INSERT INTO accounts (name, bank_profile_id, opening_balance_cents, opening_balance_date) VALUES (?, ?, ?, ?)',
    )
    .run(a.name, a.bankProfileId, a.openingBalanceCents, a.openingBalanceDate);
  return getAccount(db, Number(info.lastInsertRowid))!;
}
export function updateAccount(db: Database, id: number, a: AccountInput): Account | undefined {
  const info = db
    .prepare(
      'UPDATE accounts SET name = ?, bank_profile_id = ?, opening_balance_cents = ?, opening_balance_date = ? WHERE id = ?',
    )
    .run(a.name, a.bankProfileId, a.openingBalanceCents, a.openingBalanceDate, id);
  return info.changes ? getAccount(db, id) : undefined;
}

// ---- bank profiles ----
type ProfileInput = Omit<BankProfile, 'id'>;
interface ProfileRow {
  id: number;
  name: string;
  delimiter: BankProfile['delimiter'];
  skip_rows: number;
  has_header: number;
  date_col: number;
  description_cols: string;
  amount_mode: BankProfile['amountMode'];
  amount_col: number | null;
  debit_col: number | null;
  credit_col: number | null;
  date_format: BankProfile['dateFormat'];
  decimal_separator: BankProfile['decimalSeparator'];
  invert_sign: number;
}
const toProfile = (r: ProfileRow): BankProfile => ({
  id: r.id,
  name: r.name,
  delimiter: r.delimiter,
  skipRows: r.skip_rows,
  hasHeader: r.has_header === 1,
  dateCol: r.date_col,
  descriptionCols: JSON.parse(r.description_cols) as number[],
  amountMode: r.amount_mode,
  amountCol: r.amount_col,
  debitCol: r.debit_col,
  creditCol: r.credit_col,
  dateFormat: r.date_format,
  decimalSeparator: r.decimal_separator,
  invertSign: r.invert_sign === 1,
});
const profileParams = (p: ProfileInput) => [
  p.name,
  p.delimiter,
  p.skipRows,
  p.hasHeader ? 1 : 0,
  p.dateCol,
  JSON.stringify(p.descriptionCols),
  p.amountMode,
  p.amountCol,
  p.debitCol,
  p.creditCol,
  p.dateFormat,
  p.decimalSeparator,
  p.invertSign ? 1 : 0,
];

export function listBankProfiles(db: Database): BankProfile[] {
  return (db.prepare('SELECT * FROM bank_profiles ORDER BY id').all() as ProfileRow[]).map(toProfile);
}
export function getBankProfile(db: Database, id: number): BankProfile | undefined {
  const r = db.prepare('SELECT * FROM bank_profiles WHERE id = ?').get(id) as ProfileRow | undefined;
  return r && toProfile(r);
}
export function createBankProfile(db: Database, p: ProfileInput): BankProfile {
  const info = db
    .prepare(
      `INSERT INTO bank_profiles (name, delimiter, skip_rows, has_header, date_col, description_cols,
        amount_mode, amount_col, debit_col, credit_col, date_format, decimal_separator, invert_sign)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(...profileParams(p));
  return getBankProfile(db, Number(info.lastInsertRowid))!;
}
export function updateBankProfile(db: Database, id: number, p: ProfileInput): BankProfile | undefined {
  const info = db
    .prepare(
      `UPDATE bank_profiles SET name = ?, delimiter = ?, skip_rows = ?, has_header = ?, date_col = ?,
        description_cols = ?, amount_mode = ?, amount_col = ?, debit_col = ?, credit_col = ?,
        date_format = ?, decimal_separator = ?, invert_sign = ? WHERE id = ?`,
    )
    .run(...profileParams(p), id);
  return info.changes ? getBankProfile(db, id) : undefined;
}
export function deleteBankProfile(db: Database, id: number): boolean {
  return db.transaction(() => {
    db.prepare('UPDATE accounts SET bank_profile_id = NULL WHERE bank_profile_id = ?').run(id);
    return db.prepare('DELETE FROM bank_profiles WHERE id = ?').run(id).changes > 0;
  })();
}

// ---- categories ----
export function createCategory(db: Database, c: CategoryInput): Category {
  const icon = c.icon ?? null;
  const info = db.prepare('INSERT INTO categories (name, kind, icon) VALUES (?, ?, ?)').run(c.name, c.kind, icon);
  return { id: Number(info.lastInsertRowid), name: c.name, kind: c.kind, icon };
}
export function updateCategory(db: Database, id: number, c: CategoryInput): Category | undefined {
  db.prepare('UPDATE categories SET name = ?, kind = ? WHERE id = ?').run(c.name, c.kind, id);
  if (c.icon !== undefined) db.prepare('UPDATE categories SET icon = ? WHERE id = ?').run(c.icon, id);
  return db.prepare('SELECT id, name, kind, icon FROM categories WHERE id = ?').get(id) as Category | undefined;
}

// ---- rules ----
export function listRules(db: Database): Rule[] {
  return db
    .prepare(
      `SELECT id, match_type AS matchType, merchant_key AS merchantKey, category_id AS categoryId, created_at AS createdAt
       FROM rules ORDER BY id`,
    )
    .all() as Rule[];
}
type RuleFields = Pick<Rule, 'matchType' | 'merchantKey' | 'categoryId'>;
/** Throws a constraint error when a rule with the same match type and text exists. */
export function createRule(db: Database, r: RuleFields): Rule {
  const createdAt = new Date().toISOString();
  const info = db
    .prepare('INSERT INTO rules (match_type, merchant_key, category_id, created_at) VALUES (?, ?, ?, ?)')
    .run(r.matchType, r.merchantKey, r.categoryId, createdAt);
  return { id: Number(info.lastInsertRowid), ...r, createdAt };
}
export function getRule(db: Database, id: number): Rule | undefined {
  return listRules(db).find((r) => r.id === id);
}
export function updateRule(db: Database, id: number, r: RuleFields): Rule | undefined {
  db.prepare('UPDATE rules SET match_type = ?, merchant_key = ?, category_id = ? WHERE id = ?')
    .run(r.matchType, r.merchantKey, r.categoryId, id);
  return getRule(db, id);
}
export function deleteRule(db: Database, id: number): boolean {
  return db.prepare('DELETE FROM rules WHERE id = ?').run(id).changes > 0;
}
export function findRuleCategory(db: Database, key: string): number | null {
  return ruleMatcher(listRules(db))(key)?.categoryId ?? null;
}

/**
 * Stored transactions a rule would change: it is the winning rule for them, their category
 * differs, and the category wasn't set by hand.
 */
export function transactionsForRule(db: Database, rule: Rule): number[] {
  const ruleFor = ruleMatcher(listRules(db));
  const rows = db
    .prepare("SELECT id, merchant_key AS k FROM transactions WHERE category_source <> 'manual' AND category_id IS NOT ?")
    .all(rule.categoryId) as { id: number; k: string }[];
  return rows.filter((t) => ruleFor(t.k)?.id === rule.id).map((t) => t.id);
}

/** Recategorizes those transactions and returns how many changed. */
export function applyRule(db: Database, rule: Rule): number {
  return db.transaction(() => {
    const ids = transactionsForRule(db, rule);
    const set = db.prepare("UPDATE transactions SET category_id = ?, category_source = 'rule' WHERE id = ?");
    for (const id of ids) set.run(rule.categoryId, id);
    return ids.length;
  })();
}

// ---- transactions & import ----
interface TransactionRow {
  id: number;
  account_id: number;
  date: string;
  description: string;
  merchant_key: string;
  amount_cents: number;
  category_id: number | null;
  category_source: Transaction['categorySource'];
  origin: Transaction['origin'];
  import_batch_id: number | null;
  dedupe_hash: string;
}
const toTransaction = (r: TransactionRow): Transaction => ({
  id: r.id,
  accountId: r.account_id,
  date: r.date,
  description: r.description,
  merchantKey: r.merchant_key,
  amountCents: r.amount_cents,
  categoryId: r.category_id,
  categorySource: r.category_source,
  origin: r.origin,
  importBatchId: r.import_batch_id,
  dedupeHash: r.dedupe_hash,
});

export function getTransaction(db: Database, id: number): Transaction | undefined {
  const r = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id) as TransactionRow | undefined;
  return r && toTransaction(r);
}

/** Stored transactions of an account per dedupe hash, oldest first. */
export function transactionsByHash(db: Database, accountId: number, hashes: string[]): Map<string, Transaction[]> {
  const out = new Map<string, Transaction[]>();
  const unique = [...new Set(hashes)];
  const CHUNK = 500;
  for (let i = 0; i < unique.length; i += CHUNK) {
    const part = unique.slice(i, i + CHUNK);
    const rows = db
      .prepare(
        `SELECT * FROM transactions WHERE account_id = ? AND dedupe_hash IN (${part.map(() => '?').join(',')}) ORDER BY id`,
      )
      .all(accountId, ...part) as TransactionRow[];
    for (const r of rows) {
      const list = out.get(r.dedupe_hash) ?? [];
      list.push(toTransaction(r));
      out.set(r.dedupe_hash, list);
    }
  }
  return out;
}

export function listManualTransactions(db: Database, accountId: number, from: string, to: string): Transaction[] {
  return (
    db
      .prepare(
        "SELECT * FROM transactions WHERE account_id = ? AND origin = 'manual' AND date >= ? AND date <= ? ORDER BY date, id",
      )
      .all(accountId, from, to) as TransactionRow[]
  ).map(toTransaction);
}

export function insertTransaction(db: Database, t: Omit<Transaction, 'id'>): number {
  const info = db
    .prepare(
      `INSERT INTO transactions (account_id, date, description, merchant_key, amount_cents, category_id,
        category_source, origin, import_batch_id, dedupe_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      t.accountId, t.date, t.description, t.merchantKey, t.amountCents, t.categoryId,
      t.categorySource, t.origin, t.importBatchId, t.dedupeHash,
    );
  return Number(info.lastInsertRowid);
}

export function deleteTransaction(db: Database, id: number): boolean {
  return db.prepare('DELETE FROM transactions WHERE id = ?').run(id).changes > 0;
}

export function categoryExists(db: Database, id: number): boolean {
  return db.prepare('SELECT 1 FROM categories WHERE id = ?').get(id) !== undefined;
}

/** Remembers a correction, unless the rules already give that category (say, through a "contains" rule). */
export function learnRule(db: Database, merchantKey: string, categoryId: number): void {
  if (merchantKey === '' || findRuleCategory(db, merchantKey) === categoryId) return;
  db.prepare(
    `INSERT INTO rules (match_type, merchant_key, category_id, created_at) VALUES ('exact', ?, ?, ?)
     ON CONFLICT(match_type, merchant_key) DO UPDATE SET category_id = excluded.category_id`,
  ).run(merchantKey, categoryId, new Date().toISOString());
}

export function createImportBatch(
  db: Database,
  b: { accountId: number; fileName: string; rowsTotal: number; rowsImported: number; rowsDuplicate: number },
): number {
  const info = db
    .prepare(
      `INSERT INTO import_batches (account_id, file_name, imported_at, rows_total, rows_imported, rows_duplicate, rows_failed)
       VALUES (?, ?, ?, ?, ?, ?, 0)`,
    )
    .run(b.accountId, b.fileName, new Date().toISOString(), b.rowsTotal, b.rowsImported, b.rowsDuplicate);
  return Number(info.lastInsertRowid);
}

export interface TransactionFilter {
  accountId?: number;
  /** A category id, or 'none' for uncategorized rows. */
  categoryId?: number | 'none';
  month?: string;
  /** Inclusive date bounds (YYYY-MM-DD). */
  from?: string;
  to?: string;
  /** Case-insensitive substring of the description. */
  q?: string;
  origin?: Transaction['origin'];
}

function transactionWhere(f: TransactionFilter): { sql: string; args: (string | number)[] } {
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (f.accountId !== undefined) { where.push('account_id = ?'); args.push(f.accountId); }
  if (f.categoryId === 'none') where.push('category_id IS NULL');
  else if (f.categoryId !== undefined) { where.push('category_id = ?'); args.push(f.categoryId); }
  if (f.month !== undefined) { where.push('substr(date, 1, 7) = ?'); args.push(f.month); }
  if (f.from !== undefined) { where.push('date >= ?'); args.push(f.from); }
  if (f.to !== undefined) { where.push('date <= ?'); args.push(f.to); }
  if (f.origin !== undefined) { where.push('origin = ?'); args.push(f.origin); }
  // instr, not LIKE, so % and _ in a search match literally.
  if (f.q) { where.push('instr(ulower(description), ?) > 0'); args.push(f.q.toLowerCase()); }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', args };
}

/** Newest first. */
export function listTransactions(db: Database, f: TransactionFilter): Transaction[] {
  const w = transactionWhere(f);
  return (db.prepare(`SELECT * FROM transactions ${w.sql} ORDER BY date DESC, id DESC`).all(...w.args) as TransactionRow[])
    .map(toTransaction);
}

/** One page, newest first, plus the count of every matching row. */
export function listTransactionsPage(
  db: Database, f: TransactionFilter, p: { page: number; pageSize: number },
): TransactionPage {
  const w = transactionWhere(f);
  const { n } = db.prepare(`SELECT count(*) AS n FROM transactions ${w.sql}`).get(...w.args) as { n: number };
  const rows = (db
    .prepare(`SELECT * FROM transactions ${w.sql} ORDER BY date DESC, id DESC LIMIT ? OFFSET ?`)
    .all(...w.args, p.pageSize, (p.page - 1) * p.pageSize) as TransactionRow[]).map(toTransaction);
  return { rows, total: n };
}

export type TransactionPatch = Partial<
  Pick<Transaction, 'date' | 'description' | 'merchantKey' | 'amountCents' | 'categoryId' | 'categorySource' | 'dedupeHash'>
>;

export function updateTransaction(db: Database, id: number, p: TransactionPatch): Transaction | undefined {
  const cols: Record<keyof TransactionPatch, string> = {
    date: 'date', description: 'description', merchantKey: 'merchant_key', amountCents: 'amount_cents',
    categoryId: 'category_id', categorySource: 'category_source', dedupeHash: 'dedupe_hash',
  };
  const keys = (Object.keys(p) as (keyof TransactionPatch)[]).filter((k) => p[k] !== undefined);
  if (keys.length > 0) {
    db.prepare(`UPDATE transactions SET ${keys.map((k) => `${cols[k]} = ?`).join(', ')} WHERE id = ?`)
      .run(...keys.map((k) => p[k] as string | number | null), id);
  }
  return getTransaction(db, id);
}

/** Latest `YYYY-MM` that has a transaction, optionally for one account. */
export function latestTransactionMonth(db: Database, accountId?: number): string | undefined {
  const row = (accountId === undefined
    ? db.prepare('SELECT max(substr(date, 1, 7)) AS m FROM transactions').get()
    : db.prepare('SELECT max(substr(date, 1, 7)) AS m FROM transactions WHERE account_id = ?').get(accountId)) as { m: string | null };
  return row.m ?? undefined;
}

// ---- holdings ----
interface HoldingRow { id: number; name: string; type: Holding['type']; start_date: string; expected_annual_return: number }
const toHolding = (r: HoldingRow): Holding => ({
  id: r.id, name: r.name, type: r.type, startDate: r.start_date, expectedAnnualReturn: r.expected_annual_return,
});

export type HoldingInput = Omit<Holding, 'id'>;

export function listHoldings(db: Database): Holding[] {
  return (db.prepare('SELECT * FROM holdings ORDER BY id').all() as HoldingRow[]).map(toHolding);
}

export function getHolding(db: Database, id: number): Holding | undefined {
  const r = db.prepare('SELECT * FROM holdings WHERE id = ?').get(id) as HoldingRow | undefined;
  return r && toHolding(r);
}

export function insertHolding(db: Database, h: HoldingInput): Holding {
  const id = db
    .prepare('INSERT INTO holdings (name, type, start_date, expected_annual_return) VALUES (?, ?, ?, ?)')
    .run(h.name, h.type, h.startDate, h.expectedAnnualReturn).lastInsertRowid as number;
  return { id, ...h };
}

export function updateHolding(db: Database, id: number, h: HoldingInput): Holding | undefined {
  const changes = db
    .prepare('UPDATE holdings SET name = ?, type = ?, start_date = ?, expected_annual_return = ? WHERE id = ?')
    .run(h.name, h.type, h.startDate, h.expectedAnnualReturn, id).changes;
  return changes > 0 ? { id, ...h } : undefined;
}

/** Contributions and valuations go with it (ON DELETE CASCADE). */
export function deleteHolding(db: Database, id: number): boolean {
  return db.prepare('DELETE FROM holdings WHERE id = ?').run(id).changes > 0;
}

export function listContributions(db: Database, holdingId: number): HoldingContribution[] {
  return (
    db
      .prepare('SELECT id, holding_id, kind, amount_cents, effective_from FROM holding_contributions WHERE holding_id = ? ORDER BY id')
      .all(holdingId) as { id: number; holding_id: number; kind: HoldingContribution['kind']; amount_cents: number; effective_from: string }[]
  ).map((r) => ({ id: r.id, holdingId: r.holding_id, kind: r.kind, amountCents: r.amount_cents, effectiveFrom: r.effective_from }));
}

export function insertContribution(db: Database, c: Omit<HoldingContribution, 'id'>): HoldingContribution {
  const id = db
    .prepare('INSERT INTO holding_contributions (holding_id, kind, amount_cents, effective_from) VALUES (?, ?, ?, ?)')
    .run(c.holdingId, c.kind, c.amountCents, c.effectiveFrom).lastInsertRowid as number;
  return { id, ...c };
}

export function deleteContribution(db: Database, id: number): boolean {
  return db.prepare('DELETE FROM holding_contributions WHERE id = ?').run(id).changes > 0;
}

export function listValuations(db: Database, holdingId: number): HoldingValuation[] {
  return (
    db
      .prepare('SELECT id, holding_id, date, value_cents FROM holding_valuations WHERE holding_id = ? ORDER BY date, id')
      .all(holdingId) as { id: number; holding_id: number; date: string; value_cents: number }[]
  ).map((r) => ({ id: r.id, holdingId: r.holding_id, date: r.date, valueCents: r.value_cents }));
}

export function insertValuation(db: Database, v: Omit<HoldingValuation, 'id'>): HoldingValuation {
  const id = db
    .prepare('INSERT INTO holding_valuations (holding_id, date, value_cents) VALUES (?, ?, ?)')
    .run(v.holdingId, v.date, v.valueCents).lastInsertRowid as number;
  return { id, ...v };
}

export function deleteValuation(db: Database, id: number): boolean {
  return db.prepare('DELETE FROM holding_valuations WHERE id = ?').run(id).changes > 0;
}
