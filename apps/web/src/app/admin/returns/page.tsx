'use client';

import { PageHeader } from '@/components/page-header';
import { ReturnsQueue } from '@/components/returns-queue';

export default function AdminReturns() {
  return (
    <div>
      <PageHeader
        title="Returns"
        description="Approve, receive, and restock. Mark refunded also pays the customer — cash is recorded in Hijabi Gift, cards go through Stripe."
      />
      <ReturnsQueue packHref={(orderId) => `/admin/pack/${orderId}`} />
    </div>
  );
}
