import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { finishAuth, isSession, login, verifyMfa } from '../src/auth';
import { fieldStyle, buttonStyle, buttonTextStyle } from '../src/ui';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaToken, setMfaToken] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');

  async function afterSession() {
    setMsg('Signed in');
    router.replace('/profile');
  }

  return (
    <View style={{ padding: 24, gap: 12 }}>
      <Text style={{ fontSize: 24 }}>{mfaToken ? 'Authenticator' : 'Sign in'}</Text>
      {mfaToken ? (
        <>
          <Text>Enter the 6-digit code from your authenticator, or a backup code.</Text>
          <TextInput value={code} onChangeText={setCode} placeholder="Code" keyboardType="number-pad" style={fieldStyle} />
          <Pressable
            onPress={async () => {
              try {
                const session = await verifyMfa(mfaToken, code);
                await finishAuth(session);
                await afterSession();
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
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            style={fieldStyle}
          />
          <TextInput value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry style={fieldStyle} />
          <Pressable
            onPress={async () => {
              try {
                const result = await login(email, password);
                if ('needsVerification' in result) {
                  router.push(`/verify?email=${encodeURIComponent(result.email)}`);
                  return;
                }
                if ('mfaRequired' in result) {
                  setMfaToken(result.mfaToken);
                  setMsg('');
                  return;
                }
                if (isSession(result)) {
                  await finishAuth(result);
                  await afterSession();
                  return;
                }
                setMsg('Check details');
              } catch (err) {
                const message = err instanceof Error ? err.message : 'Check details';
                if (message.includes('Verify your email')) {
                  router.push(`/verify?email=${encodeURIComponent(email)}`);
                  return;
                }
                setMsg(message);
              }
            }}
            style={buttonStyle}
          >
            <Text style={buttonTextStyle}>Continue</Text>
          </Pressable>
          <Link href="/register">
            <Text>Create an account</Text>
          </Link>
          <Link href="/forgot">
            <Text>Forgot password</Text>
          </Link>
          <Link href="/verify">
            <Text>Verify email</Text>
          </Link>
        </>
      )}
      {msg ? <Text>{msg}</Text> : null}
    </View>
  );
}
