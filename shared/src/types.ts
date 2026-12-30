export type CategoryKind = 'expense' | 'income' | 'transfer';
export type CategorySource = 'rule' | 'ai' | 'manual' | 'none';

/** `icon` is a CategoryIconKey, or null for the plain tag. */
export interface Category { id: number; name: string; kind: CategoryKind; icon: string | null }
/** Leaving `icon` out keeps the saved one. */
export interface CategoryInput { name: string; kind: CategoryKind; icon?: string | null }

export interface Account {
  id: number;
  name: string;
  bankProfileId: number | null;
  openingBalanceCents: number;
  openingBalanceDate: string;
}

export interface BankProfile {
  id: number;
  name: string;
  delimiter: ',' | ';' | '\t';
  skipRows: number;
  hasHeader: boolean;
  dateCol: number;
  descriptionCols: number[];
  amountMode: 'single' | 'debitCredit';
  amountCol: number | null;
  debitCol: number | null;
  creditCol: number | null;
  dateFormat: 'DD-MM-YYYY' | 'DD/MM/YYYY' | 'DD.MM.YYYY' | 'YYYY-MM-DD' | 'MM/DD/YYYY';
  decimalSeparator: ',' | '.';
  invertSign: boolean;
}

/** One page of a transactions list; `total` counts every matching row. */
export interface TransactionPage {
  rows: Transaction[];
  total: number;
}

export interface Transaction {
  id: number;
  accountId: number;
  date: string;
  description: string;
  merchantKey: string;
  amountCents: number;
  categoryId: number | null;
  categorySource: CategorySource;
  origin: 'import' | 'manual';
  importBatchId: number | null;
  dedupeHash: string;
}

/** `exact` rules are learned from corrections; the others are written by hand. */
export type RuleMatchType = 'exact' | 'contains' | 'starts_with';
export interface Rule {
  id: number;
  matchType: RuleMatchType;
  /** The text to match, cleaned up the same way as a transaction's merchant key. */
  merchantKey: string;
  categoryId: number;
  createdAt: string;
}
export interface RuleInput { matchType: RuleMatchType; text: string; categoryId: number }
/** `applicable`: stored transactions this rule would recategorize if applied now. */
export interface SavedRule extends Rule { applicable: number }

export interface Holding {
  id: number;
  name: string;
  type: 'savings_certificate' | 'etf' | 'stock' | 'crypto' | 'savings';
  startDate: string;
  /** 0.025 = 2.5% */
  expectedAnnualReturn: number;
}

export interface HoldingContribution {
  id: number;
  holdingId: number;
  kind: 'monthly' | 'one_off';
  amountCents: number;
  effectiveFrom: string;
}

export interface HoldingValuation { id: number; holdingId: number; date: string; valueCents: number }

export interface ParsedRow { line: number; date: string; description: string; amountCents: number }
export interface RowError { line: number; raw: string; reason: string }

export interface PreviewRow {
  key: string;
  line: number;
  date: string;
  description: string;
  amountCents: number;
  status: 'new' | 'duplicate' | 'possible_manual_match';
  /** For duplicates: the stored category. */
  categoryId: number | null;
  categorySource: CategorySource;
  matchedManual: Transaction | null;
}
export interface ImportPreview { rows: PreviewRow[]; errors: RowError[]; aiNotice: string | null }
export interface CommitRow {
  key: string;
  date: string;
  description: string;
  amountCents: number;
  categoryId: number | null;
  categorySource: CategorySource;
  action: 'save' | 'skip' | 'replace' | 'keep_both';
  replaceTransactionId?: number;
}

export interface SpendingSummary {
  month: string;
  /** Net expense per category, sorted by cents descending. Negative when more was refunded than spent; `prevCents` never is. */
  byCategory: { categoryId: number | null; name: string; cents: number; prevCents: number }[];
  totalExpenseCents: number;
  totalIncomeCents: number;
  investedCents: number;
  uncategorizedCount: number;
  /** Every expense payment of the month, before refunds. */
  paidCents: number;
  /** Top 10 expense merchants. */
  topMerchants: { merchantKey: string; cents: number; count: number }[];
  /** Oldest to newest, ending at `month`. */
  last12: { month: string; incomeCents: number; expenseCents: number; netCents: number }[];
}

export interface HoldingPoint {
  month: string;
  /** Cumulative. */
  contributedCents: number;
  valueCents: number;
  confirmed: boolean;
}
