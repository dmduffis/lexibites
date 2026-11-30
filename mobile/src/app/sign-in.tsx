import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chunky } from '@/components/Chunky';
import { Lexicat } from '@/components/Lexicat';
import { Txt } from '@/components/Txt';
import { sendEmailCode, useAuth, verifyEmailCode } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/supabase';
import { colors, fonts } from '@/theme/tokens';

export default function SignIn() {
  const { session } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (session) return <Redirect href="/" />;

  async function submit() {
    setMessage(null);
    if (step === 'email') {
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setMessage('Enter a valid email address.');
      setBusy(true);
      const { error } = await sendEmailCode(email.trim());
      setBusy(false);
      if (error) return setMessage(error.message);
      setStep('code');
    } else {
      if (code.trim().length < 6) return setMessage('Enter the code from your email.');
      setBusy(true);
      const { error } = await verifyEmailCode(email.trim(), code.trim());
      setBusy(false);
      if (error) setMessage(error.message);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap}>
        <Lexicat size={72} blink />
        <Txt variant="title" style={{ marginTop: 18 }}>
          Welcome to Lexicat
        </Txt>
        <Txt variant="small" style={{ fontSize: 15, marginTop: 6, textAlign: 'center' }}>
          {step === 'email'
            ? 'Use the same email as the Lexicat extension, so your bites follow you.'
            : `We sent a code to ${email.trim()}.`}
        </Txt>

        {!isSupabaseConfigured && (
          <Txt variant="small" color={colors.cobaltDeep} style={{ marginTop: 12, textAlign: 'center' }}>
            Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to mobile/.env first.
          </Txt>
        )}

        <View style={{ alignSelf: 'stretch', marginTop: 24, gap: 8 }}>
          <Txt variant="smallStrong" nativeID="field-label">
            {step === 'email' ? 'Email' : 'Code'}
          </Txt>
          {step === 'email' ? (
            <TextInput
              accessibilityLabelledBy="field-label"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              style={styles.input}
              onSubmitEditing={submit}
            />
          ) : (
            <TextInput
              accessibilityLabelledBy="field-label"
              value={code}
              onChangeText={setCode}
              placeholder="123456"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              maxLength={10}
              style={[styles.input, { letterSpacing: 4, fontFamily: fonts.bodyBold }]}
              onSubmitEditing={submit}
            />
          )}
          {message && (
            <Txt variant="small" color={colors.cobaltDeep}>
              {message}
            </Txt>
          )}
        </View>

        <View style={{ alignSelf: 'stretch', marginTop: 20 }}>
          <Chunky color={colors.cobalt} onPress={busy ? undefined : submit} accessibilityLabel={step === 'email' ? 'Send code' : 'Sign in'}>
            <View style={styles.button}>
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Txt variant="bodyStrong" color="#FFFFFF">
                  {step === 'email' ? 'Send code' : 'Sign in'}
                </Txt>
              )}
            </View>
          </Chunky>
          {step === 'code' && (
            <Txt
              variant="smallStrong"
              accessibilityRole="button"
              onPress={() => {
                setStep('email');
                setCode('');
              }}
              style={{ textAlign: 'center', marginTop: 16 }}>
              Use a different email
            </Txt>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ground },
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: fonts.body,
    color: colors.ink,
  },
  button: { paddingVertical: 13, alignItems: 'center' },
});
