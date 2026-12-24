import { useState } from 'react';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { PASSWORD_MIN_LENGTH } from '@hijabigift/config';
import { register } from '../src/auth';
import { fieldStyle, buttonStyle, buttonTextStyle } from '../src/ui';

export default function Register() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [gdprConsent, setGdprConsent] = useState(false);
  const [msg, setMsg] = useState('');

  return (
    <View style={{ padding: 24, gap: 12 }}>
      <Text style={{ fontSize: 24 }}>Create an account</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Name" style={fieldStyle} />
      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        style={fieldStyle}
      />
      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder={`Password (${PASSWORD_MIN_LENGTH}+ characters)`}
        secureTextEntry
        style={fieldStyle}
      />
      <TextInput
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        placeholder="Confirm password"
        secureTextEntry
        style={fieldStyle}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <Text style={{ flex: 1 }}>I agree Hijabi Gift may use my details to fulfil orders and run my account.</Text>
        <Switch value={gdprConsent} onValueChange={setGdprConsent} />
      </View>
      <Pressable
        onPress={async () => {
          try {
            if (!gdprConsent) {
              setMsg('Please confirm we may use your details to fulfil orders.');
              return;
            }
            const result = await register({
              name,
              email,
              password,
              confirmPassword,
              gdprConsent: true,
            });
            router.replace(`/verify?email=${encodeURIComponent(result.email)}`);
          } catch (err) {
            setMsg(err instanceof Error ? err.message : 'Could not create the account.');
          }
        }}
        style={buttonStyle}
      >
        <Text style={buttonTextStyle}>Create account</Text>
      </Pressable>
      {msg ? <Text>{msg}</Text> : null}
      <Link href="/login">
        <Text>Already have an account? Sign in</Text>
      </Link>
    </View>
  );
}
