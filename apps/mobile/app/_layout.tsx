import { useEffect, useState } from 'react';
import { Stack, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { hydrateSession } from '../src/session';
import { theme } from '../src/theme';

function routeFromUrl(url: string) {
  const parsed = Linking.parse(url);
  const path = parsed.path ?? '';
  const token = typeof parsed.queryParams?.token === 'string' ? parsed.queryParams.token : '';
  const reset = typeof parsed.queryParams?.reset === 'string' ? parsed.queryParams.reset : '';
  if (path.startsWith('order/')) {
    const id = path.slice('order/'.length);
    return token ? `/order/${id}?token=${encodeURIComponent(token)}` : `/order/${id}`;
  }
  if (path === 'checkout') return '/checkout?cancelled=1';
  if (path === 'verify' && token) return `/verify?token=${encodeURIComponent(token)}`;
  if (path === 'reset' && (token || reset)) return `/reset?token=${encodeURIComponent(token || reset)}`;
  return null;
}

export default function Layout() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void hydrateSession().then(() => setReady(true));
  }, []);

  useEffect(() => {
    function open(url: string | null) {
      if (!url) return;
      const href = routeFromUrl(url);
      if (href) router.push(href);
    }
    void Linking.getInitialURL().then(open);
    const sub = Linking.addEventListener('url', ({ url }) => open(url));
    return () => sub.remove();
  }, [router]);

  if (!ready) return null;

  return (
    <Stack
      screenOptions={{
        headerTitle: 'Hijabi Gift',
        headerTintColor: theme.ink,
        headerStyle: { backgroundColor: theme.cream },
        contentStyle: { backgroundColor: theme.cream },
      }}
    />
  );
}
