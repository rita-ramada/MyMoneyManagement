import type { Account, Transaction } from '@mmm/shared/src/types';
import { describe, expect, test } from 'vitest';
import { buildNotifications } from './notifications';

let nextId = 1;
const tx = (p: Partial<Transaction> = {}): Transaction => ({
  id: nextId++, accountId: 1, date: '2026-11-20', description: 'X', merchantKey: 'X', amountCents: -100,
  categoryId: 1, categorySource: 'manual', origin: 'manual', importBatchId: null, dedupeHash: String(nextId), ...p,
});
const santander: Account = { id: 1, name: 'Santander', bankProfileId: 1, openingBalanceCents: 0, openingBalanceDate: '2026-01-01' };
const today = '2026-11-29';
const ids = (n: { id: string }[]) => n.map((x) => x.id);

describe('buildNotifications', () => {
  test('no accounts → only no-accounts, even with no imports', () => {
    const n = buildNotifications({ uncategorized: [], all: [], accounts: [], today });
    expect(ids(n)).toEqual(['no-accounts']);
    expect(n[0]).toMatchObject({ title: 'No accounts yet', detail: 'Add your bank account to start', actionLabel: 'Set up', to: '/settings' });
  });

  test('uncategorized count, singular and plural', () => {
    const recent = tx({ origin: 'import', date: '2026-11-28' });
    const one = buildNotifications({ uncategorized: [tx()], all: [recent], accounts: [santander], today });
    expect(one[0]).toMatchObject({
      id: 'uncategorized', title: '1 uncategorized transaction', detail: 'Pick a category so reports are right',
      actionLabel: 'Review', to: '/transactions?categoryId=none',
    });
    const three = buildNotifications({ uncategorized: [tx(), tx(), tx()], all: [recent], accounts: [santander], today });
    expect(three[0].title).toBe('3 uncategorized transactions');
  });

  test('stale import after more than 30 days', () => {
    const n = buildNotifications({ uncategorized: [], all: [tx({ origin: 'import', date: '2026-08-29' })], accounts: [santander], today });
    expect(n).toEqual([expect.objectContaining({
      id: 'stale-import', title: 'Last import 92 days ago', detail: 'Santander · latest row 29 Aug', actionLabel: 'Import', to: '/import',
    })]);
  });

  test('recent, exactly-30-days and future imports produce no import item', () => {
    for (const date of ['2026-11-28', '2026-10-30', '2026-12-05', today]) {
      expect(buildNotifications({ uncategorized: [], all: [tx({ origin: 'import', date })], accounts: [santander], today })).toEqual([]);
    }
  });

  test('uses the latest import, ignoring newer manual rows', () => {
    const all = [tx({ origin: 'manual', date: '2026-11-28' }), tx({ origin: 'import', date: '2026-08-29' })];
    expect(ids(buildNotifications({ uncategorized: [], all, accounts: [santander], today }))).toEqual(['stale-import']);
  });

  test('accounts but only manual rows → no-imports', () => {
    const n = buildNotifications({ uncategorized: [], all: [tx()], accounts: [santander], today });
    expect(n).toEqual([expect.objectContaining({
      id: 'no-imports', title: 'No imports yet', detail: 'Import a bank CSV to get started', actionLabel: 'Import', to: '/import',
    })]);
  });

  test('nothing to report → empty', () => {
    expect(buildNotifications({ uncategorized: [], all: [tx({ origin: 'import', date: '2026-11-25' })], accounts: [santander], today })).toEqual([]);
  });
});
