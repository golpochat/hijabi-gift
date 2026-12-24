import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { finishAuth, resendVerification, verifyEmail } from '../src/auth';
import { fieldStyle, buttonStyle, buttonTextStyle } from '../src/ui';

export default function Verify() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; token?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [token, setToken] = useState(params.token ?? '');
  const [msg, setMsg] = useState(
    params.email ? 'Check your inbox, including junk, then paste the token from the verification link.' : '',
  );

  return (
    <View style={{ padding: 24, gap: 12 }}>
      <Text style={{ fontSize: 24 }}>Verify email</Text>
      <Text>Open the email link on this phone, or paste the token from that link.</Text>
      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        style={fieldStyle}
      />
      <TextInput value={token} onChangeText={setToken} placeholder="Verification token" autoCapitalize="none" style={fieldStyle} />
      <Pressable
        onPress={async () => {
          try {
            const session = await verifyEmail(token.trim());
            await finishAuth(session);
            router.replace('/profile');
          } catch (err) {
            setMsg(err instanceof Error ? err.message : 'This verification link is invalid or has expired.');
          }
        }}
        style={buttonStyle}
      >
        <Text style={buttonTextStyle}>Verify</Text>
      </Pressable>
      <Pressable
        onPress={async () => {
          try {
            await resendVerification(email);
            setMsg('If that account still needs verification, a new email is on its way.');
          } catch (err) {
            setMsg(err instanceof Error ? err.message : 'Could not resend the email.');
          }
        }}
      >
        <Text>Resend verification email</Text>
      </Pressable>
      {msg ? <Text>{msg}</Text> : null}
      <Link href="/login">
        <Text>Back to sign in</Text>
      </Link>
    </View>
  );
}
