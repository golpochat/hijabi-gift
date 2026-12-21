import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { hydrateSession } from '../src/session';
import { theme } from '../src/theme';

export default function Layout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void hydrateSession().then(() => setReady(true));
  }, []);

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
