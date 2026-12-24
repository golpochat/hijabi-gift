import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Link } from 'expo-router';
import { forgotPassword } from '../src/auth';
import { fieldStyle, buttonStyle, buttonTextStyle } from '../src/ui';

export default function Forgot() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');

  return (
    <View style={{ padding: 24, gap: 12 }}>
      <Text style={{ fontSize: 24 }}>Forgot password</Text>
      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        style={fieldStyle}
      />
      <Pressable
        onPress={async () => {
          try {
            await forgotPassword(email);
            setMsg('If that email has an account, a reset link is on its way. Paste the token from the link on the next screen.');
          } catch (err) {
            setMsg(err instanceof Error ? err.message : 'Could not send the reset email.');
          }
        }}
        style={buttonStyle}
      >
        <Text style={buttonTextStyle}>Send reset email</Text>
      </Pressable>
      {msg ? <Text>{msg}</Text> : null}
      <Link href="/reset">
        <Text>I have a reset token</Text>
      </Link>
      <Link href="/login">
        <Text>Back to sign in</Text>
      </Link>
    </View>
  );
}
