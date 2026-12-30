import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { openDb } from './db';
import { getSetting, listCategories, setSetting } from './repo';

describe('openDb', () => {
  it('creates all tables', () => {
    const db = openDb(':memory:');
    const names = (
      db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]
    ).map((r) => r.name);
    for (const t of [
      'accounts', 'bank_profiles', 'categories', 'transactions', 'rules', 'import_batches',
      'holdings', 'holding_contributions', 'holding_valuations', 'settings', 'migrations',
    ]) {
      expect(names).toContain(t);
    }
  });

  it('running migrations twice is a no-op', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mmm-db-'));
    const file = path.join(dir, 'test.db');
    try {
      openDb(file).close();
      const db = openDb(file);
      const row = db.prepare('SELECT count(*) AS n FROM migrations').get() as { n: number };
      expect(row.n).toBe(3);
      db.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('seeds the default categories', () => {
    const db = openDb(':memory:');
    const cats = listCategories(db);
    const byKind = (k: string) => cats.filter((c) => c.kind === k).map((c) => c.name);
    expect(byKind('expense')).toEqual([
      'Groceries', 'Rent/Housing', 'Utilities', 'Transport', 'Subscriptions', 'Eating Out',
      'Shopping', 'Health', 'Leisure', 'Travel', 'Fees', 'Other',
    ]);
    expect(byKind('income')).toEqual(['Salary', 'Other Income']);
    expect(byKind('transfer')).toEqual(['Transfer', 'Investing']);
  });

  it('the built-in categories get an icon, by name', () => {
    const icons = Object.fromEntries(listCategories(openDb(':memory:')).map((c) => [c.name, c.icon]));
    expect(icons).toEqual({
      Groceries: 'cart', 'Rent/Housing': 'home', Utilities: 'bulb', Transport: 'bus', Subscriptions: 'repeat',
      'Eating Out': 'fork', Shopping: 'bag', Health: 'health', Leisure: 'movie', Travel: 'plane', Fees: 'receipt',
      Other: 'dots', Salary: 'briefcase', 'Other Income': 'coins', Transfer: 'exchange', Investing: 'chart',
    });
  });

  it('upgrading keeps existing categories', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mmm-db-'));
    const file = path.join(dir, 'old.db');
    try {
      const old = new Database(file);
      old.exec('CREATE TABLE migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
      for (const name of ['001_init.sql', '002_rule_match_type.sql']) {
        old.exec(fs.readFileSync(new URL(`./migrations/${name}`, import.meta.url), 'utf8'));
        old.prepare('INSERT INTO migrations (name, applied_at) VALUES (?, ?)').run(name, '2026-01-01');
      }
      old.exec("INSERT INTO categories (name, kind) VALUES ('Pets', 'expense'); UPDATE categories SET name = 'Food' WHERE name = 'Groceries'");
      const before = old.prepare('SELECT id, name, kind FROM categories ORDER BY id').all();
      old.close();

      const db = openDb(file);
      const after = listCategories(db);
      db.close();
      expect(after.map(({ id, name, kind }) => ({ id, name, kind }))).toEqual(before);
      expect(after).toHaveLength(17);
      const icon = (name: string) => after.find((c) => c.name === name)!.icon;
      expect([icon('Food'), icon('Pets'), icon('Transport')]).toEqual([null, null, 'bus']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('seeds settings and supports get/set', () => {
    const db = openDb(':memory:');
    expect(getSetting(db, 'transferPatterns', [])).toEqual([
      'TRF', 'TRANSF', 'MB WAY', 'MBWAY', 'SEPA', 'TRANSFERENCIA',
    ]);
    expect(getSetting(db, 'aiEnabled', false)).toBe(true);
    expect(getSetting(db, 'missing', 42)).toBe(42);
    setSetting(db, 'aiEnabled', false);
    expect(getSetting(db, 'aiEnabled', true)).toBe(false);
  });
});
