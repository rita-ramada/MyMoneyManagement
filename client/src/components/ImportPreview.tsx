import type { Category, CategorySource, CommitRow, ImportPreview as Preview, PreviewRow } from '@mmm/shared/src/types';
import { Button } from '@mantine/core';
import { useEffect, useState, type MutableRefObject } from 'react';
import { formatEuros } from '../format';
import CategorySelect from './CategorySelect';

type Action = CommitRow['action'];
interface RowState { categoryId: number | null; categorySource: CategorySource; action: Action }
/** What was chosen for each row, by row key. */
export type Picks = Record<string, RowState>;

const SOURCE_LABEL: Record<CategorySource, string> = { rule: 'rule', ai: 'AI', manual: 'you', none: '—' };
const COUNTED: Action[] = ['save', 'replace', 'keep_both'];

export function initialPick(r: PreviewRow): RowState {
  return {
    categoryId: r.categoryId,
    categorySource: r.categorySource,
    action: r.status === 'new' ? 'save' : 'skip',
  };
}

interface Props {
  preview: Preview;
  categories: Category[];
  onCommit: (rows: CommitRow[]) => void;
  saving?: boolean;
  /** Holds the choices outside this component, so they survive leaving the page. */
  picks?: MutableRefObject<Picks | null>;
}

export default function ImportPreview({ preview, categories, onCommit, saving, picks }: Props) {
  const [state, setState] = useState<Picks>(
    () => picks?.current ?? Object.fromEntries(preview.rows.map((r) => [r.key, initialPick(r)])),
  );
  useEffect(() => { if (picks) picks.current = state; }, [picks, state]);
  const set = (key: string, patch: Partial<RowState>) => setState((s) => ({ ...s, [key]: { ...s[key], ...patch } }));
  const count = preview.rows.filter((r) => COUNTED.includes(state[r.key].action)).length;

  // Grouped by how the file arrived, not by the current picks, so a row stays put while it is reviewed.
  const needsCategory = preview.rows.filter((r) => r.status === 'new' && r.categoryId === null);
  const matches = preview.rows.filter((r) => r.status === 'possible_manual_match');
  const rest = preview.rows.filter((r) => r.status === 'duplicate' || (r.status === 'new' && r.categoryId !== null));
  const fresh = preview.rows.filter((r) => r.status !== 'duplicate');
  const uncategorized = needsCategory.filter((r) => state[r.key].categoryId === null).length;
  const [showRest, setShowRest] = useState(false);

  // Every row is sent, including the ones that aren't shown.
  const commit = () => onCommit(preview.rows.map((r) => {
    const s = state[r.key];
    const out: CommitRow = {
      key: r.key, date: r.date, description: r.description, amountCents: r.amountCents,
      categoryId: s.categoryId, categorySource: s.categorySource, action: s.action,
    };
    if (s.action === 'replace' && r.matchedManual) out.replaceTransactionId = r.matchedManual.id;
    return out;
  }));

  const table = (rows: PreviewRow[]) => (
    <div className="table-wrap">
      <table>
        <thead>
          <tr><th>Date</th><th>Description</th><th className="num">Amount</th><th>Category</th><th>Source</th><th>Status</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const s = state[r.key];
            return (
              <tr key={r.key} className={r.status === 'duplicate' ? 'dim' : undefined}>
                <td>{r.date}</td>
                <td>{r.description}</td>
                <td className={`num ${r.amountCents < 0 ? '' : 'positive'}`}>{formatEuros(r.amountCents)}</td>
                <td>
                  <CategorySelect
                    label={`Category for ${r.description}`}
                    value={s.categoryId}
                    categories={categories}
                    disabled={r.status === 'duplicate'}
                    onChange={(categoryId) => set(r.key, { categoryId, categorySource: categoryId === null ? 'none' : 'manual' })}
                  />
                </td>
                <td><span className="badge">{SOURCE_LABEL[s.categorySource]}</span></td>
                <td>
                  {r.status === 'new' && <span className="badge">new</span>}
                  {r.status === 'duplicate' && <span className="badge">duplicate</span>}
                  {r.status === 'possible_manual_match' && r.matchedManual && (
                    <div>
                      <div className="muted">
                        Possible duplicate of your entry “{r.matchedManual.description}” on {r.matchedManual.date}
                      </div>
                      <select
                        aria-label={`Action for ${r.description}`}
                        value={s.action}
                        onChange={(e) => set(r.key, { action: e.target.value as Action })}
                      >
                        <option value="skip">Skip (keep my entry)</option>
                        <option value="replace">Replace my entry</option>
                        <option value="keep_both">Keep both</option>
                      </select>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div>
      {preview.aiNotice && <p className="banner">{preview.aiNotice}</p>}
      {needsCategory.length > 0 && (
        <section aria-label="Needs a category" className="preview-group">
          <h3>{`Needs a category (${uncategorized})`}</h3>
          {table(needsCategory)}
        </section>
      )}
      {fresh.length === 0 && <p className="muted">No new transactions in this file.</p>}
      {fresh.length > 0 && fresh.every((r) => r.categoryId !== null) && <p className="muted">Everything is categorized.</p>}

      {matches.length > 0 && (
        <section aria-label="Possible matches" className="preview-group">
          <h3>{`Possible matches with your own entries (${matches.length})`}</h3>
          {table(matches)}
        </section>
      )}

      {rest.length > 0 && (
        <>
          <Button variant="default" size="xs" aria-expanded={showRest} onClick={() => setShowRest(!showRest)}>
            {`${showRest ? 'Hide' : 'Show'} the other ${rest.length} row${rest.length === 1 ? '' : 's'}`}
          </Button>
          {showRest && <div className="preview-group">{table(rest)}</div>}
        </>
      )}

      {preview.errors.length > 0 && (
        <div>
          <h3>Rows not imported ({preview.errors.length})</h3>
          <ul className="list">
            {preview.errors.map((e) => (
              <li key={e.line}>Line {e.line}: <code>{e.raw}</code> <span className="muted">— {e.reason}</span></li>
            ))}
          </ul>
        </div>
      )}

      <p>
        <Button variant="gradient" disabled={count === 0 || saving} onClick={commit}>
          {`Save ${count} transaction${count === 1 ? '' : 's'}`}
        </Button>
      </p>
    </div>
  );
}
