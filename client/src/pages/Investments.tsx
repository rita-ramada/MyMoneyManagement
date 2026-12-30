import type { Holding, HoldingContribution, HoldingPoint } from '@mmm/shared/src/types';
import { Button, Card, Group, Select, SimpleGrid, Skeleton, Stack, Text, TextInput } from '@mantine/core';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import {
  CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { api, exportUrls, type HoldingInput, type HoldingReportRow } from '../api';
import { formatEuros, todayIso } from '../format';
import { CardTitle } from '../ui/CardTitle';
import { euroTick, legendText, shortMonth, SingleMonthBars, tooltipItem, tooltipStyle, TrendChart } from '../ui/charts';
import { FormDialog, useCloseGuard, useConfirm, useDirty } from '../ui/dialogs';
import { EmptyState } from '../ui/EmptyState';
import { ErrorText } from '../ui/ErrorText';
import { showDone } from '../ui/toast';
import { DateField, EuroInput, PercentInput } from '../ui/fields';
import { Money } from '../ui/Money';
import { PageHeader } from '../ui/PageHeader';
import { CATEGORY_PALETTE } from '../ui/theme';
import { useInvalidate } from '../useInvalidate';

const TYPES: { value: Holding['type']; label: string }[] = [
  { value: 'savings_certificate', label: 'Savings certificate' },
  { value: 'etf', label: 'ETF' },
  { value: 'stock', label: 'Stock' },
  { value: 'crypto', label: 'Crypto' },
  { value: 'savings', label: 'Savings' },
];
const typeLabel = (t: Holding['type']) => TYPES.find((x) => x.value === t)?.label ?? t;
const pct = new Intl.NumberFormat('pt-PT', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const share = new Intl.NumberFormat('pt-PT', { style: 'percent', maximumFractionDigits: 0 });

const CONTRIBUTION_KINDS = [
  { value: 'monthly', label: 'Monthly (0 stops it)' },
  { value: 'one_off', label: 'One-off' },
];

function UpdateValue({ holding, onDone }: { holding: Holding; onDone: () => void }) {
  const [date, setDate] = useState(todayIso());
  const [cents, setCents] = useState<number | null>(null);
  const cancel = useCloseGuard(useDirty({ date, cents }).dirty);
  const save = useMutation({
    mutationFn: (valueCents: number) => api.addValuation(holding.id, { date, valueCents }),
    onSuccess: (_saved, valueCents) => { onDone(); showDone('Value saved', `${holding.name}: ${formatEuros(valueCents)}`); },
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (cents !== null) save.mutate(cents); }}>
      <Stack gap="sm">
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
          <DateField label="Date" required value={date} onChange={setDate} />
          <EuroInput label="Current value (€)" required data-autofocus cents={cents} onChange={setCents} />
        </SimpleGrid>
        <ErrorText error={save.error} save="Save value" />
        <Group justify="flex-end">
          <Button variant="default" onClick={cancel}>Cancel</Button>
          <Button type="submit" variant="gradient" disabled={cents === null || save.isPending}>Save value</Button>
        </Group>
      </Stack>
    </form>
  );
}

function Contributions({ holding }: { holding: Holding }) {
  const invalidate = useInvalidate();
  const list = useQuery({ queryKey: ['contributions', holding.id], queryFn: () => api.listContributions(holding.id) });
  const [kind, setKind] = useState<'monthly' | 'one_off'>('monthly');
  const [cents, setCents] = useState<number | null>(null);
  const [from, setFrom] = useState(holding.startDate);
  const changed = () => invalidate('contributions', 'investments', 'netWorth');
  const add = useMutation({
    mutationFn: () => api.addContribution(holding.id, { kind, amountCents: cents!, effectiveFrom: from }),
    onSuccess: () => { setCents(null); changed(); showDone('Contribution added', holding.name); },
    onMutate: (): void => remove.reset(),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteContribution(id),
    onMutate: (): void => add.reset(),
    onSuccess: () => { changed(); showDone('Contribution removed', holding.name); },
  });
  const { ask, dialog } = useConfirm();
  useCloseGuard(cents !== null);
  const describe = (c: HoldingContribution) =>
    c.kind === 'monthly' ? `${formatEuros(c.amountCents)} / month from ${c.effectiveFrom}` : `${formatEuros(c.amountCents)} once on ${c.effectiveFrom}`;
  return (
    <>
      {dialog}
      <h3>Money put in</h3>
      <ErrorText error={list.error} retry />
      <ul className="list">
        {list.data?.map((c) => (
          <li key={c.id} className="settings-row">
            <Text size="sm">{describe(c)}</Text>
            <Button
              variant="default"
              size="xs"
              onClick={() => ask({
                title: 'Remove this contribution?',
                message: `${describe(c)}. The holding's gain and history change too. This can't be undone.`,
                confirmLabel: 'Remove',
                onConfirm: () => remove.mutate(c.id),
              })}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); if (cents !== null) add.mutate(); }}>
        <Group gap="xs" align="end">
          <Select
            label="Contribution kind"
            size="xs"
            style={{ flex: 1, minWidth: 220 }}
            allowDeselect={false}
            data={CONTRIBUTION_KINDS}
            value={kind}
            onChange={(v) => { if (v) setKind(v as 'monthly' | 'one_off'); }}
          />
          <EuroInput label="Contribution amount (€)" size="xs" w={150} required cents={cents} onChange={setCents} />
          <DateField label={kind === 'monthly' ? 'From' : 'On'} size="xs" w={130} required value={from} onChange={setFrom} />
          <Button type="submit" variant="gradient" size="xs" disabled={cents === null || add.isPending}>Add</Button>
        </Group>
      </form>
      <ErrorText error={add.error} save="Add" />
      <ErrorText error={remove.error} failed="Not removed" />
    </>
  );
}

function Valuations({ holding }: { holding: Holding }) {
  const invalidate = useInvalidate();
  const list = useQuery({ queryKey: ['valuations', holding.id], queryFn: () => api.listValuations(holding.id) });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteValuation(id),
    onSuccess: () => { invalidate('valuations', 'investments', 'netWorth'); showDone('Value removed', holding.name); },
  });
  const { ask, dialog } = useConfirm();
  return (
    <>
      {dialog}
      <h3>Values you entered</h3>
      <ErrorText error={list.error} retry />
      {list.data?.length === 0 && <Text size="sm" c="dimmed">None yet. Use “Update value” on the card.</Text>}
      <ul className="list">
        {list.data?.map((v) => (
          <li key={v.id} className="settings-row">
            <Text size="sm">{formatEuros(v.valueCents)} on {v.date}</Text>
            <Button
              variant="default"
              size="xs"
              onClick={() => ask({
                title: 'Remove this value?',
                message: `${formatEuros(v.valueCents)} on ${v.date}. This can't be undone.`,
                confirmLabel: 'Remove',
                onConfirm: () => remove.mutate(v.id),
              })}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
      <ErrorText error={remove.error} failed="Not removed" />
    </>
  );
}

function ManageHolding({ holding, onDone }: { holding?: Holding; onDone: () => void }) {
  const invalidate = useInvalidate();
  const [name, setName] = useState(holding?.name ?? '');
  const [type, setType] = useState<Holding['type']>(holding?.type ?? 'etf');
  const [startDate, setStartDate] = useState(holding?.startDate ?? todayIso());
  const [percent, setPercent] = useState<number | null>(holding ? holding.expectedAnnualReturn * 100 : null);
  const { dirty, markSaved } = useDirty({ name, type, startDate, percent });
  const close = useCloseGuard(dirty);
  const { ask, dialog } = useConfirm();
  const inRange = percent === null || Math.abs(percent) <= 100;
  const valid = name.trim() !== '' && percent !== null && inRange;
  const changed = () => invalidate('investments', 'netWorth');
  const save = useMutation({
    mutationFn: (body: HoldingInput) => (holding ? api.updateHolding(holding.id, body) : api.createHolding(body)),
    onMutate: (): void => remove.reset(),
    onSuccess: (_saved, body) => { changed(); showDone('Holding saved', body.name); if (!holding) onDone(); },
  });
  const remove = useMutation({
    mutationFn: () => api.deleteHolding(holding!.id),
    onMutate: (): void => save.reset(),
    onSuccess: () => { changed(); onDone(); showDone('Holding deleted', holding!.name); },
  });
  // An existing holding closes once its fields count as saved. Text typed while it was saving keeps
  // the form open; a contribution typed below but not added makes `close` ask first.
  const [justSaved, setJustSaved] = useState(false);
  useEffect(() => {
    if (!justSaved) return;
    setJustSaved(false);
    if (!dirty) close();
  }, [justSaved, dirty, close]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    save.mutate(
      { name: name.trim(), type, startDate, expectedAnnualReturn: Math.round(percent! * 1000) / 100000 },
      { onSuccess: () => { if (holding) { markSaved(); setJustSaved(true); } } },
    );
  };
  return (
    <>
      {dialog}
      <form onSubmit={submit}>
        <Stack gap="sm">
          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
            <TextInput label="Name" required data-autofocus value={name} onChange={(e) => setName(e.currentTarget.value)} />
            <Select label="Type" required allowDeselect={false} data={TYPES} value={type} onChange={(v) => { if (v) setType(v as Holding['type']); }} />
            <DateField label="Start date" required value={startDate} onChange={setStartDate} />
            <PercentInput
              label="Expected yearly return (%)"
              required
              value={percent}
              onChange={setPercent}
              error={!inRange && 'Between -100 and 100'}
            />
          </SimpleGrid>
          <ErrorText error={save.error} save="Save holding" />
          <ErrorText error={remove.error} failed="Not deleted" />
          <Group justify="flex-end">
            {holding && (
              <Button
                variant="subtle"
                color="red"
                mr="auto"
                onClick={() => ask({
                  title: `Delete "${holding.name}"?`,
                  message: "Its contributions and values are deleted too. This can't be undone.",
                  onConfirm: () => remove.mutate(),
                })}
              >
                Delete holding
              </Button>
            )}
            <Button variant="default" onClick={close}>{holding ? 'Close' : 'Cancel'}</Button>
            <Button type="submit" variant="gradient" disabled={!valid || save.isPending}>Save holding</Button>
          </Group>
        </Stack>
      </form>
      {holding && <Contributions holding={holding} />}
      {holding && <Valuations holding={holding} />}
    </>
  );
}

function ConfirmedLabel({ row }: { row: HoldingReportRow }) {
  const vals = useQuery({ queryKey: ['valuations', row.holding.id], queryFn: () => api.listValuations(row.holding.id), enabled: !!row.latest?.confirmed });
  if (!row.latest) return <span className="muted">no data yet</span>;
  if (!row.latest.confirmed) return <span className="badge">estimated</span>;
  const last = vals.data?.filter((v) => v.date.startsWith(row.latest!.month)).at(-1);
  return <span className="badge">confirmed on {last?.date ?? row.latest.month}</span>;
}

/** Splits a series so estimated stretches can be drawn dashed and confirmed ones solid. */
export function chartPoints(series: HoldingPoint[]) {
  return series.map((p, i) => {
    const linkedToConfirmed = p.confirmed && (series[i - 1]?.confirmed || series[i + 1]?.confirmed);
    return {
      month: p.month,
      contributed: p.contributedCents,
      value: p.valueCents,
      confirmedValue: linkedToConfirmed ? p.valueCents : null,
      confirmed: p.confirmed,
    };
  });
}

function ValueChart({ rows }: { rows: HoldingReportRow[] }) {
  const [selected, setSelected] = useState(rows[0]?.holding.id);
  const row = rows.find((r) => r.holding.id === selected) ?? rows[0];
  if (!row) return null;
  const { series } = row;
  return (
    <Card>
      <Group justify="space-between" mb="sm">
        <CardTitle flush>Value vs money put in</CardTitle>
        <Select
          aria-label="Holding for chart"
          w={220}
          allowDeselect={false}
          data={rows.map((r) => ({ value: String(r.holding.id), label: r.holding.name }))}
          value={String(row.holding.id)}
          onChange={(v) => { if (v) setSelected(Number(v)); }}
        />
      </Group>
      {series.length === 0 && <EmptyState message={`Nothing to show until ${row.holding.startDate}, when this holding starts.`} />}
      {series.length === 1 && (
        <SingleMonthBars
          month={series[0].month}
          bars={[
            { label: 'Put in', cents: series[0].contributedCents, color: 'var(--series-2)' },
            { label: series[0].confirmed ? 'Value' : 'Value (est.)', cents: series[0].valueCents, color: 'var(--series-1)' },
          ]}
        />
      )}
      {series.length > 1 && (
        <TrendChart
          title={`Value vs money put in: ${row.holding.name}`}
          columns={['Put in', 'Value', 'Based on']}
          rows={series.map((p) => ({ month: p.month, values: [p.contributedCents, p.valueCents, p.confirmed ? 'confirmed' : 'estimated'] }))}
        >
          <ResponsiveContainer width="100%" height={280} initialDimension={{ width: 320, height: 280 }}>
            <LineChart data={chartPoints(series)} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--mm-border)" />
              <XAxis dataKey="month" tickFormatter={shortMonth} stroke="var(--mm-muted)" tickLine={false} />
              <YAxis tickFormatter={euroTick} stroke="var(--mm-muted)" tickLine={false} axisLine={false} width={70} />
              <Tooltip
                formatter={(v: number, name: string) => [formatEuros(v), name]}
                labelFormatter={(m: string) => shortMonth(m)}
                contentStyle={tooltipStyle} itemStyle={tooltipItem} isAnimationActive={false}
              />
              <Legend formatter={legendText} />
              <Line isAnimationActive={false} dataKey="contributed" name="Put in" stroke="var(--series-2)" strokeWidth={2} dot={false} type="stepAfter" />
              <Line isAnimationActive={false}
                dataKey="value" name="Value (dashed = estimated)" stroke="var(--series-1)" strokeWidth={2} strokeDasharray="5 4"
                dot={(props: { cx?: number; cy?: number; payload?: { confirmed: boolean }; index?: number }) =>
                  props.payload?.confirmed
                    ? <circle key={props.index} cx={props.cx} cy={props.cy} r={4} fill="var(--series-1)" stroke="var(--mm-card)" strokeWidth={2} />
                    : <g key={props.index} />}
              />
              <Line isAnimationActive={false} dataKey="confirmedValue" stroke="var(--series-1)" strokeWidth={2} dot={false} legendType="none" connectNulls={false} name="Confirmed" />
            </LineChart>
          </ResponsiveContainer>
        </TrendChart>
      )}
    </Card>
  );
}

function SplitCard({ title, data }: { title: string; data: { name: string; value: number }[] }) {
  const parts = data
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((d, i) => ({ ...d, color: CATEGORY_PALETTE[i % CATEGORY_PALETTE.length] }));
  const total = parts.reduce((s, d) => s + d.value, 0);
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      {total === 0 ? <EmptyState message="Nothing to show yet." /> : (
        <div className="split">
          {/* The list beside it has the same figures. */}
          <div aria-hidden="true">
            <ResponsiveContainer width="100%" height={180} initialDimension={{ width: 180, height: 180 }}>
              <PieChart>
                <Pie isAnimationActive={false} rootTabIndex={-1} data={parts} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="95%" stroke="var(--mm-card)" strokeWidth={2}>
                  {parts.map((d, i) => <Cell key={i} fill={d.color} />)}
                </Pie>
                <Tooltip formatter={(v: number, n: string) => [formatEuros(v), n]} contentStyle={tooltipStyle} itemStyle={tooltipItem} isAnimationActive={false} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="split-legend" aria-label={title}>
            {parts.map((d, i) => (
              <li key={i}>
                <span className="dot" aria-hidden="true" style={{ background: d.color }} />
                <Text span size="sm" truncate>{d.name}</Text>
                <Money cents={d.value} size="sm" fw={600} />
                <Text span size="sm" c="dimmed" className="num" ta="right">{share.format(d.value / total)}</Text>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function HoldingCard({ row: r, onUpdate, onManage }: { row: HoldingReportRow; onUpdate: () => void; onManage: () => void }) {
  return (
    <Card component="article">
      <Group justify="space-between" wrap="nowrap" align="start" gap="xs">
        <Text fw={700}>{r.holding.name}</Text>
        <span style={{ flex: 'none' }}><ConfirmedLabel row={r} /></span>
      </Group>
      <Text size="xs" c="dimmed">{typeLabel(r.holding.type)}</Text>
      <Text mt="xs" lh={1.2}><Money cents={r.latest?.valueCents ?? 0} fw={700} size="1.6rem" /></Text>
      <Group gap={6} mt={4}>
        <Money cents={r.gainCents} colorBySign fw={600} size="sm" />
        <Text span size="sm" c="dimmed" className="num">({pct.format(r.gainPct)})</Text>
      </Group>
      <Text size="sm" c="dimmed">Put in <Money cents={r.latest?.contributedCents ?? 0} size="sm" /></Text>
      <Group gap="xs" mt="md">
        <Button variant="default" size="xs" onClick={onUpdate}>Update value</Button>
        <Button variant="subtle" size="xs" onClick={onManage}>Manage</Button>
      </Group>
    </Card>
  );
}

export default function Investments() {
  const invalidate = useInvalidate();
  const report = useQuery({ queryKey: ['investments'], queryFn: () => api.investmentsReport() });
  const [updating, setUpdating] = useState<Holding | null>(null);
  const [managing, setManaging] = useState<Holding | 'new' | null>(null);
  const rows = report.data?.holdings ?? [];
  const byHolding = rows.map((r) => ({ name: r.holding.name, value: r.latest?.valueCents ?? 0 }));
  const byType = Object.entries(rows.reduce<Record<string, number>>((acc, r) => {
    const k = typeLabel(r.holding.type);
    acc[k] = (acc[k] ?? 0) + (r.latest?.valueCents ?? 0);
    return acc;
  }, {})).map(([name, value]) => ({ name, value }));

  return (
    <div className="page">
      <PageHeader
        title="Investments"
        actions={(
          <>
            <Button component="a" href={exportUrls.holdings()} download variant="default">Export CSV</Button>
            <Button variant="default" onClick={() => setManaging('new')}>Add holding</Button>
          </>
        )}
      />
      <ErrorText error={report.error} retry />
      {report.isLoading && <Skeleton height={200} radius="lg" />}
      {report.data && rows.length === 0 && (
        <Card data-testid="no-holdings">
          <EmptyState
            message="No holdings yet. Add your savings certificates and ETF portfolio to start."
            action={<Button variant="default" size="xs" onClick={() => setManaging('new')}>Add your first holding</Button>}
          />
        </Card>
      )}

      {rows.length > 0 && (
        <Stack gap="md">
          <div className="cards">
            {rows.map((r) => (
              <HoldingCard key={r.holding.id} row={r} onUpdate={() => setUpdating(r.holding)} onManage={() => setManaging(r.holding)} />
            ))}
          </div>
          <ValueChart rows={rows} />
          <div className="grid2">
            <SplitCard title="Split by holding" data={byHolding} />
            <SplitCard title="Split by type" data={byType} />
          </div>
        </Stack>
      )}

      {updating && (
        <FormDialog opened title={`Update value — ${updating.name}`} size="lg" onClose={() => setUpdating(null)}>
          <UpdateValue holding={updating} onDone={() => { setUpdating(null); invalidate('investments', 'valuations', 'netWorth'); }} />
        </FormDialog>
      )}
      {managing && (
        <FormDialog opened title={managing === 'new' ? 'Add holding' : `Edit ${managing.name}`} size="lg" onClose={() => setManaging(null)}>
          <ManageHolding holding={managing === 'new' ? undefined : managing} onDone={() => setManaging(null)} />
        </FormDialog>
      )}
    </div>
  );
}
