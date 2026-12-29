import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { ORDER_STATUS_LABEL } from '@hijabigift/config';
import { api, formatEur } from '../../src/api';

type Tracked = {
  id?: string;
  status: string;
  fulfillment?: string;
  totalCents: number;
  ticket?: string | null;
  items?: { title: string; quantity: number; size?: string; color?: string }[];
};

export default function OrderDetail() {
  const { id, token } = useLocalSearchParams<{ id: string; token?: string }>();
  const [order, setOrder] = useState<Tracked | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!id || !token) return;
    let cancelled = false;
    const params = `token=${encodeURIComponent(token)}`;

    async function pull() {
      const synced = await api<Tracked>(`/checkout/${id}/sync?${params}`, undefined, { method: 'POST' }).catch(() => null);
      if (synced) return synced;
      return api<Tracked>(`/orders/${id}/track?${params}`);
    }

    void (async () => {
      try {
        let next = await pull();
        if (cancelled) return;
        setOrder(next);
        if (next.status === 'PENDING_PAYMENT') {
          for (let i = 0; i < 5; i += 1) {
            await new Promise((resolve) => setTimeout(() => resolve(undefined), 2000));
            if (cancelled) return;
            next = await pull();
            if (cancelled) return;
            setOrder(next);
            if (next.status !== 'PENDING_PAYMENT') break;
          }
        }
      } catch {
        if (!cancelled) setMsg('Could not load this order.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, token]);

  return (
    <View style={{ padding: 24, gap: 8 }}>
      <Text style={{ fontSize: 24 }}>Order {order?.ticket ?? id}</Text>
      <Text>{ORDER_STATUS_LABEL[order?.status ?? ''] ?? order?.status}</Text>
      <Text>{order?.fulfillment === 'COLLECTION' ? 'Dublin collection' : order?.fulfillment === 'DELIVERY' ? 'Ireland delivery' : ''}</Text>
      {order?.totalCents != null ? <Text>{formatEur(order.totalCents)}</Text> : null}
      {(order?.items ?? []).map((item, index) => (
        <Text key={`${item.title}-${index}`}>
          {item.title} {item.size ? `· ${item.size}/${item.color}` : ''} × {item.quantity}
        </Text>
      ))}
      {msg ? <Text>{msg}</Text> : null}
    </View>
  );
}
