import type { BankProfile, CommitRow, ImportPreview as Preview } from '@mmm/shared/src/types';
import { Button, Card, Group, Loader, Select, Skeleton, Stepper, Text } from '@mantine/core';
import { IconCircleCheck, IconUpload } from '@tabler/icons-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type ProfileInput } from '../api';
import ColumnMapper, { defaultProfile, isProfileComplete } from '../components/ColumnMapper';
import { CsvDropzone } from '../components/CsvDropzone';
import ImportPreview from '../components/ImportPreview';
import { formatEuros } from '../format';
import { CardTitle } from '../ui/CardTitle';
import { EmptyState } from '../ui/EmptyState';
import { ErrorText } from '../ui/ErrorText';
import { PageHeader } from '../ui/PageHeader';
import { useInvalidate } from '../useInvalidate';

export function bytesToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function stripId(p: BankProfile): ProfileInput {
  const { id: _id, ...rest } = p;
  return rest;
}

/** Raw cells + a live parsed sample while the user maps columns. */
function Mapper({ accountId, fileBase64, initial, onSaved }: {
  accountId: number; fileBase64: string; initial: ProfileInput; onSaved: (p: BankProfile) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [cells, setCells] = useState<string[][]>([]);
  const [sample, setSample] = useState<Preview | null>(null);
  const invalidate = useInvalidate();

  useEffect(() => {
    let live = true;
    api.importColumns({ fileBase64, delimiter: draft.delimiter, skipRows: draft.skipRows })
      .then((r) => { if (live) setCells(r.cells); })
      .catch(() => { if (live) setCells([]); });
    return () => { live = false; };
  }, [fileBase64, draft.delimiter, draft.skipRows]);

  useEffect(() => {
    if (!isProfileComplete({ ...draft, name: draft.name || 'draft' })) { setSample(null); return; }
    let live = true;
    const t = setTimeout(() => {
      api.importPreview({ accountId, profile: { ...draft, name: draft.name || 'draft' }, fileBase64, categorize: false })
        .then((r) => { if (live) setSample(r); })
        .catch(() => { if (live) setSample(null); });
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [accountId, fileBase64, draft]);

  const save = useMutation({
    mutationFn: async (p: ProfileInput) => {
      const profile = await api.createBankProfile(p);
      const account = (await api.listAccounts()).find((a) => a.id === accountId)!;
      const { id: _id, ...rest } = account;
      await api.updateAccount(accountId, { ...rest, bankProfileId: profile.id });
      return profile;
    },
    onSuccess: (profile) => { invalidate('accounts', 'bankProfiles'); onSaved(profile); },
  });

  return (
    <>
      <ColumnMapper cells={cells} initial={initial} onChange={setDraft} onSave={(p) => save.mutate(p)} saving={save.isPending} />
      <ErrorText error={save.error} />
      {sample && (
        <Card mt="md">
          <CardTitle>Sample with this mapping</CardTitle>
          <table>
            <tbody>
              {sample.rows.slice(0, 5).map((r) => (
                <tr key={r.key}><td>{r.date}</td><td>{r.description}</td><td className="num">{formatEuros(r.amountCents)}</td></tr>
              ))}
            </tbody>
          </table>
          {sample.errors.length > 0 && <p className="muted">{sample.errors.length} line(s) could not be read with this mapping.</p>}
        </Card>
      )}
    </>
  );
}

const STEP = { account: 0, file: 1, columns: 2, preview: 3, done: 4 } as const;
const STEP_NAMES = ['Account', 'File', 'Columns', 'Preview and save', 'Done'];
type Step = (typeof STEP)[keyof typeof STEP];

interface ImportFile { name: string; base64: string }
interface PreviewRequest { run: number; accountId: number; profile: ProfileInput; file: ImportFile }
/** A preview with the account and file it was made from; saving uses these, never the current picks. */
interface ReadyPreview { data: Preview; accountId: number; fileName: string }

export default function Import() {
  const invalidate = useInvalidate();
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: api.listAccounts });
  const profiles = useQuery({ queryKey: ['bankProfiles'], queryFn: api.listBankProfiles });
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.listCategories });
  const [step, setStep] = useState<Step>(STEP.account);
  const [pickedId, setPickedId] = useState<number | null>(null);
  const [file, setFile] = useState<ImportFile | null>(null);
  const [mapping, setMapping] = useState(false);
  const [preview, setPreview] = useState<ReadyPreview | null>(null);
  const [result, setResult] = useState<{ saved: number; skipped: number } | null>(null);
  // Counts account/file/format changes, so an answer for an earlier choice is ignored.
  const run = useRef(0);

  // Changing step removes the button that was pressed, so hand focus to the new step.
  const content = useRef<HTMLDivElement>(null);
  const shownStep = useRef<Step>(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    content.current?.focus({ preventScroll: true });
  }, [step]);

  const only = accounts.data?.length === 1 ? accounts.data[0].id : null;
  const accountId = pickedId ?? only;
  const account = accounts.data?.find((a) => a.id === accountId);
  const profile = profiles.data?.find((p) => p.id === account?.bankProfileId);

  const runPreview = useMutation({
    mutationFn: ({ accountId: id, profile: p, file: f }: PreviewRequest) => api.importPreview({ accountId: id, profile: p, fileBase64: f.base64 }),
    onSuccess: (data, req) => { if (req.run === run.current) setPreview({ data, accountId: req.accountId, fileName: req.file.name }); },
  });
  const commit = useMutation({
    mutationFn: ({ rows, from }: { rows: CommitRow[]; from: ReadyPreview }) =>
      api.importCommit({ accountId: from.accountId, fileName: from.fileName, rows }),
    onSuccess: (r) => {
      setResult(r);
      setStep(STEP.done);
      invalidate('transactions', 'spending', 'netWorth');
    },
  });

  /** Forgets everything worked out for the previous account, file or format. */
  const discard = () => {
    run.current += 1;
    setPreview(null);
    setMapping(false);
    runPreview.reset();
    commit.reset();
  };
  const startPreview = (p: ProfileInput, f: ImportFile) => {
    discard();
    setStep(STEP.preview);
    runPreview.mutate({ run: run.current, accountId: accountId!, profile: p, file: f });
  };
  const openMapper = () => { setMapping(true); setStep(STEP.columns); };
  /** With an account and a file: map the columns the first time, preview after that. */
  const proceed = (f: ImportFile) => {
    if (profile) startPreview(stripId(profile), f);
    else openMapper();
  };

  const pickAccount = (id: number) => {
    if (id === accountId) return;
    discard();
    setPickedId(id);
  };
  const leaveAccountStep = () => {
    if (!file) setStep(STEP.file);
    else if (preview) setStep(STEP.preview);
    else proceed(file);
  };
  const pickFile = async (f: File) => {
    discard();
    const mine = run.current;
    const base64 = bytesToBase64(await f.arrayBuffer());
    if (mine !== run.current) return;
    const picked = { name: f.name, base64 };
    setFile(picked);
    proceed(picked);
  };
  const importAnother = () => { discard(); setFile(null); setResult(null); setStep(STEP.file); };

  // The save outlives the mapper; if the account or file changed meanwhile, its answer is not for them.
  const mapperRun = run.current;
  const onFormatSaved = (p: BankProfile) => {
    if (file && mapperRun === run.current) startPreview(stripId(p), file);
  };

  const ready = !!account && !!profiles.data;
  const reachable = (s: number): boolean => {
    if (commit.isPending || step === STEP.done) return false;
    if (s === STEP.account) return true;
    if (!ready) return false;
    if (s === STEP.file) return true;
    if (s === STEP.columns) return !!file;
    return !!preview || runPreview.isPending;
  };
  const goTo = (s: number) => {
    if (!reachable(s)) return;
    if (s === STEP.columns) openMapper();
    else setStep(s as Step);
  };

  return (
    <div className="page">
      <PageHeader title="Import bank CSV" />
      <ErrorText error={accounts.error ?? profiles.error ?? categories.error} />
      {accounts.isLoading && <Skeleton height={200} radius="lg" />}

      {accounts.data?.length === 0 && (
        <Card>
          <EmptyState
            icon={<IconUpload size={32} stroke={1.5} color="var(--mm-accent-text)" />}
            message="Imported transactions go into an account, so add your bank account first. Then come back here with the CSV from your bank."
            action={<Button component={Link} to="/settings" variant="gradient">Add an account</Button>}
          />
        </Card>
      )}

      {!!accounts.data?.length && (
        <>
          <Card mb="md">
            <Stepper active={step} onStepClick={goTo} size="sm" wrap={false} className="import-steps">
              <Stepper.Step label="Account" description={step > STEP.account ? account?.name : undefined} allowStepSelect={reachable(STEP.account)} aria-current={step === STEP.account ? 'step' : undefined} />
              <Stepper.Step label="File" description={file?.name} allowStepSelect={reachable(STEP.file)} aria-current={step === STEP.file ? 'step' : undefined} />
              <Stepper.Step label="Columns" description={profile ? `Saved: ${profile.name}` : 'First time only'} allowStepSelect={reachable(STEP.columns)} aria-current={step === STEP.columns ? 'step' : undefined} />
              <Stepper.Step label="Preview and save" allowStepSelect={reachable(STEP.preview)} aria-current={step === STEP.preview ? 'step' : undefined} />
            </Stepper>
          </Card>

          <div ref={content} tabIndex={-1} role="group" aria-label={STEP_NAMES[step]} style={{ outline: 'none' }}>
          {step === STEP.account && (
            <Card>
              <CardTitle>Which account is this for?</CardTitle>
              <Text size="sm" c="dimmed" mb="md">
                On your bank's website, download the account's transactions as a CSV file. Rows you already imported are recognised and skipped, so overlapping dates are fine.
              </Text>
              <Group align="end">
                <Select
                  label="Account"
                  placeholder="Choose an account"
                  w={260}
                  allowDeselect={false}
                  data={accounts.data.map((a) => ({ value: String(a.id), label: a.name }))}
                  value={accountId === null ? null : String(accountId)}
                  onChange={(v) => { if (v) pickAccount(Number(v)); }}
                />
                <Button variant="gradient" disabled={!ready} onClick={leaveAccountStep}>Continue</Button>
              </Group>
            </Card>
          )}

          {step === STEP.file && (
            <Card>
              <CardTitle>Add the CSV file</CardTitle>
              <CsvDropzone fileName={file?.name} onFile={pickFile} />
            </Card>
          )}

          {/* Hidden rather than unmounted, so looking at another step doesn't lose the work done here. */}
          {mapping && file && (
            <div hidden={step !== STEP.columns}>
              <Mapper
                key={run.current}
                accountId={accountId!}
                fileBase64={file.base64}
                initial={profile ? stripId(profile) : defaultProfile()}
                onSaved={onFormatSaved}
              />
            </div>
          )}

          <div hidden={step !== STEP.preview}>
            <Card>
              <Group justify="space-between" mb="sm">
                <CardTitle flush>Check and save</CardTitle>
                {file && !commit.isPending && <Button variant="default" size="xs" onClick={openMapper}>Change mapping</Button>}
              </Group>
              <ErrorText error={runPreview.error ?? commit.error} />
              {runPreview.isPending && <Group gap="sm"><Loader size="sm" /><Text c="dimmed">Reading the file and suggesting categories…</Text></Group>}
              {preview && categories.data && (
                <ImportPreview
                  key={run.current}
                  preview={preview.data}
                  categories={categories.data}
                  onCommit={(rows) => commit.mutate({ rows, from: preview })}
                  saving={commit.isPending}
                />
              )}
            </Card>
          </div>

          {step === STEP.done && result && (
            <Card>
              <EmptyState
                icon={<IconCircleCheck size={36} stroke={1.5} color="var(--mm-pos)" />}
                message={`Saved ${result.saved} transaction${result.saved === 1 ? '' : 's'}, skipped ${result.skipped}.`}
                action={(
                  <Group gap="sm" justify="center">
                    <Button variant="default" onClick={importAnother}>Import another file</Button>
                    <Button component={Link} to="/transactions" variant="gradient">Go to transactions</Button>
                  </Group>
                )}
              />
            </Card>
          )}
          </div>
        </>
      )}
    </div>
  );
}
