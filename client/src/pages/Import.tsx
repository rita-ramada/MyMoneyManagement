import type { ImportPreview as Preview } from '@mmm/shared/src/types';
import { Button, Card, Group, Loader, Select, Skeleton, Stepper, Text } from '@mantine/core';
import { IconCircleCheck, IconUpload } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import { api, type ProfileInput } from '../api';
import ColumnMapper, { defaultProfile, isProfileComplete } from '../components/ColumnMapper';
import { CsvDropzone } from '../components/CsvDropzone';
import ImportPreview from '../components/ImportPreview';
import { formatEuros } from '../format';
import { CardTitle } from '../ui/CardTitle';
import { EmptyState } from '../ui/EmptyState';
import { ErrorText } from '../ui/ErrorText';
import { PageHeader } from '../ui/PageHeader';
import { STEP, stripId, useImportDraft, type Step } from './import/ImportDraft';

/** Raw cells + a live parsed sample while the user maps columns. */
function Mapper({ accountId, fileBase64, initial, onChange, onSave, saving, error }: {
  accountId: number; fileBase64: string; initial: ProfileInput;
  onChange: (p: ProfileInput) => void; onSave: (p: ProfileInput) => void; saving: boolean; error: unknown;
}) {
  const [draft, setDraft] = useState(initial);
  const [cells, setCells] = useState<string[][]>([]);
  const [sample, setSample] = useState<Preview | null>(null);
  const [readError, setReadError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    api.importColumns({ fileBase64, delimiter: draft.delimiter, skipRows: draft.skipRows })
      .then((r) => { if (live) { setCells(r.cells); setReadError(null); } })
      .catch((e: unknown) => { if (live) { setCells([]); setReadError(e); } });
    return () => { live = false; };
  }, [fileBase64, draft.delimiter, draft.skipRows, attempt]);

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

  return (
    <>
      <ErrorText error={readError} retry={() => setAttempt((n) => n + 1)} />
      <ColumnMapper cells={cells} initial={initial} onChange={(p) => { setDraft(p); onChange(p); }} onSave={onSave} saving={saving} />
      <ErrorText error={error} save="Save bank format" />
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

const STEP_NAMES = ['Account', 'File', 'Columns', 'Preview and save', 'Done'];
const STEP_KEYS = Object.keys(STEP) as (keyof typeof STEP)[];

export default function Import() {
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: api.listAccounts });
  const profiles = useQuery({ queryKey: ['bankProfiles'], queryFn: api.listBankProfiles });
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.listCategories });
  const draft = useImportDraft();
  const { step, setStep, file, preview, result, runPreview, commit } = draft;

  // Changing step removes the button that was pressed, so hand focus to the new step.
  const content = useRef<HTMLDivElement>(null);
  const shownStep = useRef<Step>(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    content.current?.focus({ preventScroll: true });
  }, [step]);

  const only = accounts.data?.length === 1 ? accounts.data[0].id : null;
  const accountId = draft.pickedId ?? only;
  const account = accounts.data?.find((a) => a.id === accountId);
  const profile = profiles.data?.find((p) => p.id === account?.bankProfileId);

  const ready = !!account && !!profiles.data;
  /** Whether there is something to show at a step. */
  const available = (s: Step): boolean => {
    if (commit.isPending) return s === STEP.preview;
    if (s === STEP.account) return true;
    if (s === STEP.done) return !!result;
    if (s === STEP.preview) return !!preview || runPreview.isPending;
    return ready && (s === STEP.file || !!file);
  };
  const reachable = (s: Step) => step !== STEP.done && !commit.isPending && available(s);
  const goTo = (s: number) => {
    if (!reachable(s as Step)) return;
    if (s === STEP.columns) draft.openMapper();
    else setStep(s as Step);
  };

  // The step is in the address too, so Back and Forward walk through the steps.
  const [params, setParams] = useSearchParams();
  const inUrl = params.get('step');
  const { key: entry } = useLocation();
  const arrivedBy = useNavigationType();
  const seenEntry = useRef<string | null>(null);
  // The router applies a new address a moment later; until then the old one is not a press of Back.
  const written = useRef<string | null>(null);
  const loaded = !!accounts.data && !!profiles.data;
  useEffect(() => {
    if (!loaded) return;
    const here = STEP_KEYS[step];
    const opened = seenEntry.current === null;
    const moved = entry !== seenEntry.current;
    const followed = moved && (opened || arrivedBy === 'POP');
    if (moved) {
      seenEntry.current = entry;
      written.current = null;
    }
    if (inUrl === here) {
      written.current = null;
      return;
    }
    const wanted = STEP[inUrl as keyof typeof STEP] as Step | undefined;
    if (followed && wanted !== undefined && available(wanted)) {
      if (wanted === STEP.columns) draft.openMapper();
      else setStep(wanted);
      written.current = here; // StrictMode runs this twice before the step changes
      return;
    }
    if (written.current === here) return;
    written.current = here;
    setParams({ step: here }, { replace: followed || inUrl === null || step === STEP.done });
  });

  return (
    <div className="page">
      <PageHeader title="Import bank CSV" />
      <ErrorText error={accounts.error ?? profiles.error ?? categories.error} retry />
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
                  onChange={(v) => { if (v && Number(v) !== accountId) draft.pickAccount(Number(v)); }}
                />
                <Button variant="gradient" disabled={!ready} onClick={() => draft.leaveAccountStep(accountId!, profile)}>Continue</Button>
              </Group>
            </Card>
          )}

          {step === STEP.file && (
            <Card>
              <CardTitle>Add the CSV file</CardTitle>
              <CsvDropzone fileName={file?.name} onFile={(f) => draft.pickFile(accountId!, profile, f)} />
            </Card>
          )}

          {/* Hidden rather than unmounted, so looking at another step doesn't lose the work done here. */}
          {draft.mapping && file && accountId !== null && (
            <div hidden={step !== STEP.columns}>
              <Mapper
                key={draft.run}
                accountId={accountId}
                fileBase64={file.base64}
                initial={draft.columns.current ?? (profile ? stripId(profile) : defaultProfile())}
                onChange={(p) => { draft.columns.current = p; }}
                onSave={(p) => draft.mapColumns(accountId, p)}
                saving={draft.saveFormat.isPending}
                error={draft.saveFormat.error}
              />
            </div>
          )}

          <div hidden={step !== STEP.preview}>
            <Card>
              <Group justify="space-between" mb="sm">
                <CardTitle flush>Check and save</CardTitle>
                {file && !commit.isPending && <Button variant="default" size="xs" onClick={draft.openMapper}>Change mapping</Button>}
              </Group>
              {/* The request itself, so an answer for an older file is still ignored. */}
              <ErrorText error={runPreview.error} retry={() => runPreview.mutate(runPreview.variables!)} />
              <ErrorText error={commit.error} failed="Not saved" />
              {runPreview.isPending && <Group gap="sm"><Loader size="sm" /><Text c="dimmed">Reading the file and suggesting categories…</Text></Group>}
              {!!preview?.changed && (
                <p className="banner" role="status">
                  {`Your transactions changed since this preview, so ${preview.changed} row${preview.changed === 1 ? ' was' : 's were'} updated. Check and save again.`}
                </p>
              )}
              {preview && categories.data && (
                <ImportPreview
                  key={draft.run}
                  preview={preview.data}
                  picks={draft.picks}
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
                    <Button variant="default" onClick={draft.importAnother}>Import another file</Button>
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
