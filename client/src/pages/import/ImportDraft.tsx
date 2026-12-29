import type { BankProfile, CommitRow, ImportPreview as Preview } from '@mmm/shared/src/types';
import { useMutation } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { api, type ProfileInput } from '../../api';
import { initialPick, type Picks } from '../../components/ImportPreview';
import { reloadOnMissingPage } from '../../ui/reloadOnMissingPage';
import { useInvalidate } from '../../useInvalidate';

export const STEP = { account: 0, file: 1, columns: 2, preview: 3, done: 4 } as const;
export type Step = (typeof STEP)[keyof typeof STEP];

export function bytesToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function stripId(p: BankProfile): ProfileInput {
  const { id: _id, ...rest } = p;
  return rest;
}

interface ImportFile { name: string; base64: string }
interface PreviewRequest { run: number; accountId: number; profile: ProfileInput; file: ImportFile }
interface FormatRequest { run: number; accountId: number; profile: ProfileInput; file: ImportFile }
/** A preview with the account and file it was made from; saving uses these, never the current picks. */
interface ReadyPreview {
  data: Preview; accountId: number; profile: ProfileInput; file: ImportFile;
  /** Rows that turned out different when saving, because transactions changed since. */
  changed?: number;
}

/** The preview brought up to date with today's transactions. Choices stay, except where a row's status changed. */
function bringUpToDate(old: Preview, now: Preview, picks: Picks): { data: Preview; picks: Picks; changed: number } {
  const before = new Map(old.rows.map((r) => [r.key, r]));
  const next: Picks = {};
  let changed = 0;
  const rows = now.rows.map((r) => {
    const was = before.get(r.key);
    const same = was?.status === r.status && was.matchedManual?.id === r.matchedManual?.id;
    if (was && same) {
      next[r.key] = picks[r.key] ?? initialPick(was);
      return was;
    }
    changed += 1;
    // Asked for without categorizing, so the category comes from the first preview.
    const keepsCategory = was && was.status !== 'duplicate' && r.status !== 'duplicate';
    const row = keepsCategory ? { ...r, categoryId: was.categoryId, categorySource: was.categorySource } : r;
    const pick = keepsCategory ? picks[r.key] : undefined;
    next[r.key] = { ...initialPick(row), ...(pick && { categoryId: pick.categoryId, categorySource: pick.categorySource }) };
    return row;
  });
  return { data: { ...old, rows }, picks: next, changed };
}

/**
 * The import in progress. It lives above the routes, so leaving the Import page keeps it,
 * and only in memory, so no bank data stays in the browser.
 */
function useDraft() {
  const invalidate = useInvalidate();
  const [step, setStep] = useState<Step>(STEP.account);
  const [pickedId, setPickedId] = useState<number | null>(null);
  const [file, setFile] = useState<ImportFile | null>(null);
  const [mapping, setMapping] = useState(false);
  const [preview, setPreview] = useState<ReadyPreview | null>(null);
  const [result, setResult] = useState<{ saved: number; skipped: number } | null>(null);
  // Counts account/file/format changes, so an answer for an earlier choice is ignored.
  const run = useRef(0);
  // Written on every change but only read when their step is opened again, so no re-render.
  const picks = useRef<Picks | null>(null);
  const columns = useRef<ProfileInput | null>(null);

  const forget = () => {
    run.current += 1;
    picks.current = null;
    columns.current = null;
    setPreview(null);
    setMapping(false);
  };

  const runPreview = useMutation({
    mutationFn: ({ accountId, profile, file: f }: PreviewRequest) => api.importPreview({ accountId, profile, fileBase64: f.base64 }),
    onSuccess: (data, req) => { if (req.run === run.current) setPreview({ data, accountId: req.accountId, profile: req.profile, file: req.file }); },
  });
  const commit = useMutation({
    mutationFn: async ({ rows, from }: { rows: CommitRow[]; from: ReadyPreview }) => {
      // The import may have waited while transactions were added or deleted; saving old rows could store one twice.
      const now = await api.importPreview({ accountId: from.accountId, profile: from.profile, fileBase64: from.file.base64, categorize: false });
      const current = bringUpToDate(from.data, now, picks.current ?? {});
      if (current.changed > 0) return { current };
      return { saved: await api.importCommit({ accountId: from.accountId, fileName: from.file.name, rows }) };
    },
    onSuccess: ({ current, saved: r }, { from }) => {
      if (current) {
        run.current += 1; // shows the rows afresh, with the choices that still hold
        picks.current = current.picks;
        setPreview({ ...from, data: current.data, changed: current.changed });
        return;
      }
      forget();
      setFile(null); // saved: going back must not offer the same rows again
      setResult(r);
      setStep(STEP.done);
      invalidate('transactions', 'spending', 'netWorth');
    },
  });
  const saveFormat = useMutation({
    mutationFn: async ({ accountId, profile }: FormatRequest) => {
      const saved = await api.createBankProfile(profile);
      const account = (await api.listAccounts()).find((a) => a.id === accountId)!;
      const { id: _id, ...rest } = account;
      await api.updateAccount(accountId, { ...rest, bankProfileId: saved.id });
      return saved;
    },
    onSuccess: (saved, req) => {
      invalidate('accounts', 'bankProfiles');
      // If the account or file changed meanwhile, this answer is not for them.
      if (req.run === run.current) startPreview(req.accountId, stripId(saved), req.file);
    },
  });

  /** Forgets everything worked out for the previous account, file or format. */
  const discard = () => {
    forget();
    runPreview.reset();
    commit.reset();
    saveFormat.reset();
  };
  const startPreview = (accountId: number, profile: ProfileInput, f: ImportFile) => {
    discard();
    setStep(STEP.preview);
    runPreview.mutate({ run: run.current, accountId, profile, file: f });
  };
  const openMapper = () => { setMapping(true); setStep(STEP.columns); };
  /** With an account and a file: map the columns the first time, preview after that. */
  const proceed = (accountId: number, profile: BankProfile | undefined, f: ImportFile) => {
    if (profile) startPreview(accountId, stripId(profile), f);
    else openMapper();
  };

  const reset = () => { discard(); setFile(null); setResult(null); setStep(STEP.account); };

  return {
    step, setStep, pickedId, file, mapping, preview, result, picks, columns, run: run.current,
    runPreview, commit, saveFormat, openMapper, reset,
    pickAccount: (id: number) => { discard(); setPickedId(id); },
    leaveAccountStep: (accountId: number, profile: BankProfile | undefined) => {
      setPickedId(accountId); // an only account may not stay the only one
      if (!file) setStep(STEP.file);
      else if (preview) setStep(STEP.preview);
      else proceed(accountId, profile, file);
    },
    pickFile: async (accountId: number, profile: BankProfile | undefined, f: File) => {
      discard();
      const mine = run.current;
      const base64 = bytesToBase64(await f.arrayBuffer());
      if (mine !== run.current) return;
      const picked = { name: f.name, base64 };
      setFile(picked);
      proceed(accountId, profile, picked);
    },
    mapColumns: (accountId: number, profile: ProfileInput) => {
      if (file) saveFormat.mutate({ run: run.current, accountId, profile, file });
    },
    importAnother: () => { reset(); setStep(STEP.file); },
  };
}

const DraftContext = createContext<ReturnType<typeof useDraft> | null>(null);

export function useImportDraft() {
  const draft = useContext(DraftContext);
  if (!draft) throw new Error('useImportDraft needs an ImportDraftProvider');
  return draft;
}

export function ImportDraftProvider({ children }: { children: ReactNode }) {
  const draft = useDraft();
  const { pathname } = useLocation();
  const unsaved = draft.file !== null;

  // Reloading or closing the tab loses the draft, so the browser asks first.
  useEffect(() => {
    if (!unsaved) return;
    const ask = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [unsaved]);

  // Reloading to pick up a new build would lose the draft too, so it waits until there is none.
  useEffect(() => (unsaved ? undefined : reloadOnMissingPage(() => window.location.reload())), [unsaved]);

  // The result has been seen once Import is left; the next visit starts a new import.
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current === pathname) return;
    if (lastPath.current === '/import' && draft.step === STEP.done) draft.reset();
    lastPath.current = pathname;
  });

  return <DraftContext.Provider value={draft}>{children}</DraftContext.Provider>;
}
