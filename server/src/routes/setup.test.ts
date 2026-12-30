import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../app';
import { openDb } from '../db/db';

const profileBody = {
  name: 'Bank A',
  delimiter: ';',
  skipRows: 0,
  hasHeader: true,
  dateCol: 0,
  descriptionCols: [1],
  amountMode: 'single',
  amountCol: 2,
  debitCol: null,
  creditCol: null,
  dateFormat: 'DD-MM-YYYY',
  decimalSeparator: ',',
  invertSign: false,
};

let db: ReturnType<typeof openDb>;
let app: ReturnType<typeof createApp>;
beforeEach(() => {
  db = openDb(':memory:');
  app = createApp({ db, ai: null });
});

describe('accounts', () => {
  const body = { name: 'Main', bankProfileId: null, openingBalanceCents: 12345, openingBalanceDate: '2026-01-01' };

  test('create, list and update round-trip', async () => {
    const created = await request(app).post('/api/accounts').send(body);
    expect(created.status).toBe(201);
    expect(created.body).toEqual({ id: 1, ...body });

    const put = await request(app).put('/api/accounts/1').send({ ...body, name: 'Renamed' });
    expect(put.status).toBe(200);
    expect(put.body.name).toBe('Renamed');

    const list = await request(app).get('/api/accounts');
    expect(list.body).toEqual([{ id: 1, ...body, name: 'Renamed' }]);
  });

  test('missing name returns 400', async () => {
    const { name: _n, ...noName } = body;
    const res = await request(app).post('/api/accounts').send(noName);
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
  });

  test.each([
    ['invalid month', { openingBalanceDate: '2026-13-45' }],
    ['Feb 31', { openingBalanceDate: '2026-02-31' }],
    ['malformed date', { openingBalanceDate: 'not-a-date' }],
    ['fractional cents', { openingBalanceCents: 1.5 }],
    ['fractional bankProfileId', { bankProfileId: 1.5 }],
  ])('POST and PUT reject %s with 400', async (_label, patch) => {
    await request(app).post('/api/accounts').send(body);
    const bad = { ...body, ...patch };
    const post = await request(app).post('/api/accounts').send(bad);
    expect(post.status).toBe(400);
    expect(typeof post.body.error).toBe('string');
    const put = await request(app).put('/api/accounts/1').send(bad);
    expect(put.status).toBe(400);
    expect((await request(app).get('/api/accounts')).body).toEqual([{ id: 1, ...body }]);
  });

  test('PUT on unknown id returns 404', async () => {
    const res = await request(app).put('/api/accounts/99').send(body);
    expect(res.status).toBe(404);
    expect(typeof res.body.error).toBe('string');
  });
});

describe('bank profiles', () => {
  test('create returns camelCase booleans and arrays', async () => {
    const res = await request(app).post('/api/bank-profiles').send(profileBody);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 1, ...profileBody });
    expect((await request(app).get('/api/bank-profiles')).body).toHaveLength(1);
  });

  test("single mode without amountCol returns 400", async () => {
    const res = await request(app).post('/api/bank-profiles').send({ ...profileBody, amountCol: null });
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
  });

  test('debitCredit mode requires debitCol and creditCol', async () => {
    const dc = { ...profileBody, amountMode: 'debitCredit', amountCol: null };
    expect((await request(app).post('/api/bank-profiles').send(dc)).status).toBe(400);
    expect((await request(app).post('/api/bank-profiles').send({ ...dc, debitCol: 2 })).status).toBe(400);
    const ok = await request(app).post('/api/bank-profiles').send({ ...dc, debitCol: 2, creditCol: 3 });
    expect(ok.status).toBe(201);
  });

  test('PUT updates and unknown id returns 404', async () => {
    await request(app).post('/api/bank-profiles').send(profileBody);
    const put = await request(app)
      .put('/api/bank-profiles/1')
      .send({ ...profileBody, invertSign: true, descriptionCols: [1, 3] });
    expect(put.body.invertSign).toBe(true);
    expect(put.body.descriptionCols).toEqual([1, 3]);
    expect((await request(app).put('/api/bank-profiles/9').send(profileBody)).status).toBe(404);
    expect((await request(app).delete('/api/bank-profiles/9')).status).toBe(404);
  });

  test("deleting a profile nulls the account's bankProfileId", async () => {
    await request(app).post('/api/bank-profiles').send(profileBody);
    await request(app)
      .post('/api/accounts')
      .send({ name: 'Main', bankProfileId: 1, openingBalanceCents: 0, openingBalanceDate: '2026-01-01' });
    const del = await request(app).delete('/api/bank-profiles/1');
    expect(del.status).toBe(204);
    const accounts = await request(app).get('/api/accounts');
    expect(accounts.body[0].bankProfileId).toBeNull();
    expect((await request(app).get('/api/bank-profiles')).body).toEqual([]);
  });
});

describe('categories', () => {
  test('list includes seeds; create and rename work; duplicate name is 400', async () => {
    const list = await request(app).get('/api/categories');
    expect(list.body.length).toBeGreaterThan(0);
    const created = await request(app).post('/api/categories').send({ name: 'Pets', kind: 'expense' });
    expect(created.status).toBe(201);
    const put = await request(app)
      .put(`/api/categories/${created.body.id}`)
      .send({ name: 'Pet care', kind: 'expense' });
    expect(put.body).toEqual({ id: created.body.id, name: 'Pet care', kind: 'expense', icon: null });
    const dup = await request(app).post('/api/categories').send({ name: 'Groceries', kind: 'expense' });
    expect(dup.status).toBe(400);
    expect((await request(app).put('/api/categories/999').send({ name: 'x', kind: 'income' })).status).toBe(404);
    expect((await request(app).post('/api/categories').send({ name: 'x', kind: 'bogus' })).status).toBe(400);
  });

  test('an icon is saved, kept when a change leaves it out, cleared by null, and must be a known one', async () => {
    const send = (path: string, body: object, method: 'post' | 'put' = 'put') => request(app)[method](path).send(body);
    const created = await send('/api/categories', { name: 'Pets', kind: 'expense', icon: 'paw' }, 'post');
    expect(created.body.icon).toBe('paw');
    const url = `/api/categories/${created.body.id}`;
    expect((await send(url, { name: 'Animals', kind: 'expense' })).body).toEqual({ id: created.body.id, name: 'Animals', kind: 'expense', icon: 'paw' });
    expect((await send(url, { name: 'Animals', kind: 'expense', icon: 'nope' })).status).toBe(400);
    expect((await send(url, { name: 'Animals', kind: 'expense', icon: null })).body.icon).toBeNull();
    const list = (await request(app).get('/api/categories')).body as { name: string; icon: string | null }[];
    expect(list.find((c) => c.name === 'Animals')!.icon).toBeNull();
  });
});

describe('rules', () => {
  const insertRule = (key: string, categoryId: number) =>
    db
      .prepare('INSERT INTO rules (merchant_key, category_id, created_at) VALUES (?, ?, ?)')
      .run(key, categoryId, '2026-01-01T00:00:00.000Z');

  test('suggest returns the rule category for a matching merchant key', async () => {
    const description = 'COMPRA 99 CONTINENTE LISBOA 01/12';
    insertRule('CONTINENTE LISBOA', 1);
    const res = await request(app).get('/api/rules/suggest').query({ description });
    expect(res.body).toEqual({ categoryId: 1 });
    const none = await request(app).get('/api/rules/suggest').query({ description: 'SOMETHING ELSE' });
    expect(none.body).toEqual({ categoryId: null });
  });

  test('suggest with an empty merchant key returns null even if an empty-key rule exists', async () => {
    insertRule('', 1);
    const res = await request(app).get('/api/rules/suggest').query({ description: '12345 99' });
    expect(res.body).toEqual({ categoryId: null });
    expect((await request(app).get('/api/rules/suggest')).body).toEqual({ categoryId: null });
  });

  test('list and delete', async () => {
    insertRule('FOO', 2);
    const list = await request(app).get('/api/rules');
    expect(list.body).toEqual([{ id: 1, matchType: 'exact', merchantKey: 'FOO', categoryId: 2, createdAt: '2026-01-01T00:00:00.000Z' }]);
    expect((await request(app).delete('/api/rules/1')).status).toBe(204);
    expect((await request(app).delete('/api/rules/1')).status).toBe(404);
  });

  const mbway = { matchType: 'contains', text: 'mb way', categoryId: 15 };
  const post = (body: object) => request(app).post('/api/rules').send(body);
  const insertTx = (key: string, categoryId: number | null, source: string) => {
    db.prepare("INSERT OR IGNORE INTO accounts (id, name, opening_balance_date) VALUES (1, 'Main', '2026-01-01')").run();
    return Number(db.prepare(`INSERT INTO transactions (account_id, date, description, merchant_key, amount_cents, category_id,
      category_source, origin, dedupe_hash) VALUES (1, '2026-03-01', ?, ?, -100, ?, ?, 'manual', ?)`)
      .run(key, key, categoryId, source, key).lastInsertRowid);
  };
  const stored = (id: number) =>
    db.prepare('SELECT category_id AS c, category_source AS s FROM transactions WHERE id = ?').get(id);

  test('a contains rule is stored cleaned up and used for suggestions', async () => {
    const res = await post({ ...mbway, text: ' Mb  Wáy 12345 ' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 1, matchType: 'contains', merchantKey: 'MB WAY', categoryId: 15, applicable: 0 });
    const s = await request(app).get('/api/rules/suggest').query({ description: 'TRF. MB WAY DE ALGUEM' });
    expect(s.body).toEqual({ categoryId: 15 });
  });

  test('rejects bad rules', async () => {
    await post(mbway);
    const errors = await Promise.all([
      post(mbway), // already there
      post({ ...mbway, text: '12345' }), // nothing left to match
      post({ ...mbway, text: 'A' }),
      post({ ...mbway, categoryId: 999 }),
      post({ ...mbway, matchType: 'exact' }),
      post({ ...mbway, matchType: 'regex' }),
    ]);
    expect(errors.map((r) => r.status)).toEqual([400, 400, 400, 400, 400, 400]);
    expect(errors[0].body.error).toBe('A rule with that text already exists');
    // The same text with another match type is a different rule.
    expect((await post({ ...mbway, matchType: 'starts_with' })).status).toBe(201);
  });

  test('counts and applies to stored rows, leaving manual and exact-rule rows alone', async () => {
    insertRule('MB WAY LANDLORD', 2);
    const open = insertTx('MB WAY A', null, 'none');
    const ai = insertTx('MB WAY B', 1, 'ai');
    const manual = insertTx('MB WAY C', 1, 'manual');
    const learned = insertTx('MB WAY LANDLORD', 2, 'rule');
    insertTx('MB WAY D', 15, 'ai'); // already right
    insertTx('SHOP', null, 'none');
    const rule = (await post(mbway)).body;
    expect(rule.applicable).toBe(2);
    expect(stored(open)).toEqual({ c: null, s: 'none' }); // saving alone changes nothing
    expect((await request(app).post(`/api/rules/${rule.id}/apply`)).body).toEqual({ updated: 2 });
    expect(stored(open)).toEqual({ c: 15, s: 'rule' });
    expect(stored(ai)).toEqual({ c: 15, s: 'rule' });
    expect(stored(manual)).toEqual({ c: 1, s: 'manual' });
    expect(stored(learned)).toEqual({ c: 2, s: 'rule' });
    expect((await request(app).post(`/api/rules/${rule.id}/apply`)).body).toEqual({ updated: 0 });
    expect((await request(app).post('/api/rules/99/apply')).status).toBe(404);
  });

  test('edit changes text, type and category; a learned rule keeps its text or becomes a pattern', async () => {
    insertRule('POS 7', 2); // stored text that cleaning would change
    const put = (body: object, id = 1) => request(app).put(`/api/rules/${id}`).send(body);
    expect((await put({ matchType: 'exact', text: 'POS 7', categoryId: 3 })).body)
      .toMatchObject({ matchType: 'exact', merchantKey: 'POS 7', categoryId: 3 });
    expect((await put({ matchType: 'contains', text: 'shop', categoryId: 3 })).body)
      .toMatchObject({ matchType: 'contains', merchantKey: 'SHOP' });
    expect((await put({ matchType: 'exact', text: 'shop', categoryId: 3 })).status).toBe(400);
    await post(mbway);
    expect((await put(mbway)).status).toBe(400); // duplicate
    expect((await put(mbway, 99)).status).toBe(404);
  });
});

describe('settings', () => {
  const saved = process.env.ANTHROPIC_API_KEY;
  afterEach(() => {
    if (saved === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = saved;
  });

  test('never exposes the API key', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-test';
    const res = await request(app).get('/api/settings');
    expect(JSON.stringify(res.body)).not.toContain('sk-test');
    expect(res.body.aiConfigured).toBe(false);
    expect(res.body.aiEnabled).toBe(true);
    expect(res.body.transferPatterns).toContain('TRF');
  });

  test('aiConfigured reflects whether an AI client is wired', async () => {
    const withAi = createApp({ db, ai: { categorize: async () => [] } as any });
    expect((await request(withAi).get('/api/settings')).body.aiConfigured).toBe(true);
  });

  test('PUT applies a partial update and ignores aiConfigured', async () => {
    const res = await request(app).put('/api/settings').send({ aiEnabled: false, aiConfigured: true });
    expect(res.body).toMatchObject({ aiEnabled: false, aiConfigured: false });
    expect(res.body.transferPatterns).toContain('TRF');
    const res2 = await request(app).put('/api/settings').send({ transferPatterns: ['XFER'] });
    expect(res2.body).toMatchObject({ aiEnabled: false, transferPatterns: ['XFER'] });
    expect((await request(app).put('/api/settings').send({ aiEnabled: 'yes' })).status).toBe(400);
  });
});

describe('backup', () => {
  test('creates a backup file next to a file DB', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mmm-backup-'));
    const fileDb = openDb(path.join(dir, 'finance.db'));
    try {
      const res = await request(createApp({ db: fileDb, ai: null })).post('/api/backup');
      expect(res.status).toBe(200);
      expect(path.isAbsolute(res.body.file)).toBe(true);
      expect(path.dirname(res.body.file)).toBe(path.join(dir, 'backups'));
      expect(path.basename(res.body.file)).toMatch(/^finance-\d{8}-\d{6}\.db$/);
      expect(fs.existsSync(res.body.file)).toBe(true);
    } finally {
      fileDb.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('in-memory DB returns 400', async () => {
    const res = await request(app).post('/api/backup');
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
  });
});
