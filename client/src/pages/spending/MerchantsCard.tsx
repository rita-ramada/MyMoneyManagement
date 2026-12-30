import type { SpendingSummary } from '@mmm/shared/src/types';
import { Card } from '@mantine/core';
import { formatEuros } from '../../format';
import { CardTitle } from '../../ui/CardTitle';
import { EmptyState } from '../../ui/EmptyState';
import { shareLabel } from '../../ui/ring';

export function MerchantsCard({ report: r }: { report: SpendingSummary }) {
  return (
    <Card>
      <CardTitle>Top merchants</CardTitle>
      {r.topMerchants.length === 0 ? <EmptyState message="No payments this month." /> : (
        <div className="table-wrap">
          <table className="merchants">
            <thead><tr><th>Merchant</th><th className="num">Share</th><th className="num">Payments</th><th className="num">Spent</th></tr></thead>
            <tbody>
              {r.topMerchants.map((m) => (
                <tr key={m.merchantKey}>
                  <td>{m.merchantKey}</td>
                  {/* Of what was paid, before refunds: of the net total it could pass 100%. */}
                  <td className="num">{shareLabel(m.cents / r.paidCents)}</td>
                  <td className="num">{m.count}</td>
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
