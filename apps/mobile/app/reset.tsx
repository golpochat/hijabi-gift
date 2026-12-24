import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { PASSWORD_MIN_LENGTH } from '@hijabigift/config';
import { finishAuth, isSession, resetPassword, verifyMfa } from '../src/auth';
import { fieldStyle, buttonStyle, buttonTextStyle } from '../src/ui';

export default function Reset() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string; reset?: string }>();
  const [token, setToken] = useState(params.token ?? params.reset ?? '');
  const [password, setPassword] = useState('');
  const [mfaToken, setMfaToken] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');

  return (
    <View style={{ padding: 24, gap: 12 }}>
      <Text style={{ fontSize: 24 }}>{mfaToken ? 'Authenticator' : 'Choose a new password'}</Text>
      {mfaToken ? (
        <>
          <TextInput value={code} onChangeText={setCode} placeholder="Code" keyboardType="number-pad" style={fieldStyle} />
          <Pressable
            onPress={async () => {
              try {
                const session = await verifyMfa(mfaToken, code);
                await finishAuth(session);
                router.replace('/profile');
              } catch (err) {
                setMsg(err instanceof Error ? err.message : 'That code is not valid.');
              }
            }}
            style={buttonStyle}
          >
            <Text style={buttonTextStyle}>Continue</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text>Paste the token from the reset email, then choose a new password.</Text>
          <TextInput value={token} onChangeText={setToken} placeholder="Reset token" autoCapitalize="none" style={fieldStyle} />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder={`New password (${PASSWORD_MIN_LENGTH}+ characters)`}
            secureTextEntry
            style={fieldStyle}
          />
          <Pressable
            onPress={async () => {
              try {
                const result = await resetPassword(token.trim(), password);
                if ('needsVerification' in result) {
                  router.replace(`/verify?email=${encodeURIComponent(result.email)}`);
                  return;
                }
                if ('mfaRequired' in result) {
                  setMfaToken(result.mfaToken);
                  setMsg('');
                  return;
                }
                if (isSession(result)) {
                  await finishAuth(result);
                  router.replace('/profile');
                  return;
                }
                setMsg('Password updated. Sign in to continue.');
              } catch (err) {
                setMsg(err instanceof Error ? err.message : 'This reset link is invalid or has expired.');
              }
            }}
            style={buttonStyle}
          >
            <Text style={buttonTextStyle}>Update password</Text>
          </Pressable>
        </>
      )}
      {msg ? <Text>{msg}</Text> : null}
      <Link href="/login">
        <Text>Back to sign in</Text>
      </Link>
    </View>
  );
}
