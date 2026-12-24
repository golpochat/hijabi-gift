import { useEffect, useState } from 'react';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { api } from '../src/api';
import { logout } from '../src/auth';
import { getAccessToken } from '../src/session';
import { theme } from '../src/theme';
import { fieldStyle, buttonStyle, buttonTextStyle } from '../src/ui';

type Me = {
  name: string;
  email: string;
  phone?: string | null;
  marketingOptIn?: boolean;
  whatsappOptIn?: boolean;
};

export default function Profile() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [emailOpt, setEmailOpt] = useState(false);
  const [waOpt, setWaOpt] = useState(false);
  const [msg, setMsg] = useState('');
  const [exportText, setExportText] = useState('');
  const signedIn = Boolean(getAccessToken());

  useEffect(() => {
    if (!signedIn) {
      setMe(null);
      return;
    }
    api<Me>('/account/me')
      .then((row) => {
        setMe(row);
        setName(row.name);
        setPhone(row.phone ?? '');
        setEmailOpt(Boolean(row.marketingOptIn));
        setWaOpt(Boolean(row.whatsappOptIn));
      })
      .catch(() => setMe(null));
  }, [signedIn]);

  if (!me) {
    return (
      <View style={{ padding: 24, gap: 12 }}>
        <Text style={{ fontSize: 24 }}>Profile</Text>
        <Text>Sign in to edit your name, phone, and message opt-ins.</Text>
        <Link href="/login">
          <Text>Sign in</Text>
        </Link>
        <Link href="/register">
          <Text>Create an account</Text>
        </Link>
        <Link href="/legal">
          <Text>Business details and returns</Text>
        </Link>
        <Link href="/find-order">
          <Text>Find an order</Text>
        </Link>
      </View>
    );
  }

  return (
    <View style={{ padding: 24, gap: 12 }}>
      <Text style={{ fontSize: 24 }}>Profile</Text>
      <TextInput value={name} onChangeText={setName} style={fieldStyle} />
      <Text>{me.email}</Text>
      <TextInput value={phone} onChangeText={setPhone} placeholder="Phone" style={fieldStyle} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text>Email edits and restocks</Text>
        <Switch value={emailOpt} onValueChange={setEmailOpt} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text>WhatsApp updates</Text>
        <Switch value={waOpt} onValueChange={setWaOpt} />
      </View>
      <Pressable
        onPress={async () => {
          try {
            await api('/account/me', undefined, {
              method: 'PATCH',
              body: JSON.stringify({
                name,
                phone: phone.trim() || null,
                marketingOptIn: emailOpt,
                whatsappOptIn: waOpt,
              }),
            });
            setMsg('Saved.');
          } catch {
            setMsg('Could not save profile.');
          }
        }}
        style={buttonStyle}
      >
        <Text style={buttonTextStyle}>Save</Text>
      </Pressable>
      {msg ? <Text>{msg}</Text> : null}
      <Link href="/notifications">
        <Text>Order alerts</Text>
      </Link>
      <Link href="/legal">
        <Text>Business details and returns</Text>
      </Link>
      <Link href="/size-guide">
        <Text>Size guide</Text>
      </Link>
      <Pressable
        onPress={async () => {
          try {
            const data = await api<unknown>('/account/gdpr-export');
            setExportText(JSON.stringify(data, null, 2));
            setMsg('Your data export is shown below.');
          } catch {
            setMsg('Could not export your data.');
          }
        }}
      >
        <Text>Export my data</Text>
      </Pressable>
      {exportText ? <Text>{exportText}</Text> : null}
      <Pressable
        onPress={async () => {
          try {
            await api('/account/gdpr-delete', undefined, { method: 'POST' });
            await logout();
            setMe(null);
            router.replace('/');
          } catch {
            setMsg('Could not delete this account.');
          }
        }}
      >
        <Text style={{ color: theme.primary }}>Delete my account</Text>
      </Pressable>
      <Pressable
        onPress={async () => {
          await logout();
          setMe(null);
          router.replace('/');
        }}
      >
        <Text>Sign out</Text>
      </Pressable>
    </View>
  );
}
