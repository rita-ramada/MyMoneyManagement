import type { SpendingSummary } from '@mmm/shared/src/types';
import { Card, Text } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { formatEuros } from '../../format';
import { PHONE_QUERY } from '../../ui/breakpoints';
import { CardTitle } from '../../ui/CardTitle';
import { EmptyState } from '../../ui/EmptyState';
import { shareLabel } from '../../ui/ring';

export function MerchantsCard({ report: r }: { report: SpendingSummary }) {
  const phone = useMediaQuery(PHONE_QUERY, undefined, { getInitialValueInEffect: false });
  // Of what was paid, before refunds: of the net total it could pass 100%.
  const share = (cents: number) => shareLabel(cents / r.paidCents);
  return (
    <Card>
      <CardTitle>Top merchants</CardTitle>
      {r.topMerchants.length === 0 ? <EmptyState message="No payments this month." /> : (
        <div className="table-wrap">
          <table className="merchants">
            <thead><tr><th>Merchant</th>{!phone && <><th className="num">Share</th><th className="num">Payments</th></>}<th className="num">Spent</th></tr></thead>
            <tbody>
              {r.topMerchants.map((m) => (
                <tr key={m.merchantKey}>
                  <td>
                    {m.merchantKey}
                    {phone && <Text size="xs" c="dimmed">{`${share(m.cents)} · ${m.count} ${m.count === 1 ? 'payment' : 'payments'}`}</Text>}
                  </td>
                  {!phone && <><td className="num">{share(m.cents)}</td><td className="num">{m.count}</td></>}
                  <td className="num">{formatEuros(m.cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
