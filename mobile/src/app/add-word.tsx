import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chunky } from '@/components/Chunky';
import { CloseIcon } from '@/components/Icons';
import { Txt } from '@/components/Txt';
import { addBite } from '@/lib/api';
import { colors, fonts, space } from '@/theme/tokens';

export default function AddWord() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const lineFirst = mode === 'line';
  const [word, setWord] = useState('');
  const [translation, setTranslation] = useState('');
  const [line, setLine] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!word.trim()) return setError(lineFirst ? 'Pick the word from the line you want to learn.' : 'Enter a word.');
    setBusy(true);
    setError(null);
    try {
      const bite = await addBite({
        word: word.trim(),
        translation: translation.trim() || null,
        context_sentence: line.trim() || null,
        source_language: 'auto',
      });
      router.replace({ pathname: '/bite/[id]', params: { id: bite.id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
      setBusy(false);
    }
  }

  const lineField = (
    <Field label={lineFirst ? 'Paste the line' : 'Line you heard it in (optional)'}>
      <TextInput value={line} onChangeText={setLine} multiline placeholder="おい、早くしろよ！" placeholderTextColor={colors.mutedIcon} style={[styles.input, styles.jp, { minHeight: 80 }]} />
    </Field>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <Txt variant="title" style={{ flex: 1 }}>
          {lineFirst ? 'Paste a line' : 'Add a word'}
        </Txt>
        <Chunky edge={colors.ink} depth={3} radius={14} onPress={() => router.back()} accessibilityLabel="Close" contentStyle={styles.iconBtn}>
          <CloseIcon color={colors.ink} />
        </Chunky>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: space.screen, gap: 14 }} keyboardShouldPersistTaps="handled">
          {lineFirst && lineField}
          <Field label={lineFirst ? 'Word from that line' : 'Word'}>
            <TextInput value={word} onChangeText={setWord} placeholder="早くしろよ" placeholderTextColor={colors.mutedIcon} style={[styles.input, styles.jp]} autoFocus={!lineFirst} />
          </Field>
          <Field label="Meaning (optional)">
            <TextInput value={translation} onChangeText={setTranslation} placeholder="Hurry up!" placeholderTextColor={colors.mutedIcon} style={styles.input} />
          </Field>
          {!lineFirst && lineField}
          {error && (
            <Txt variant="small" color={colors.cobaltDeep}>
              {error}
            </Txt>
          )}
          <Chunky color={colors.cobalt} onPress={busy ? undefined : save} accessibilityLabel="Save bite">
            <View style={{ paddingVertical: 13, alignItems: 'center' }}>
              {busy ? <ActivityIndicator color="#FFFFFF" /> : <Txt variant="bodyStrong" color="#FFFFFF">Save bite</Txt>}
            </View>
          </Chunky>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="smallStrong">{label}</Txt>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ground },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.screen, paddingTop: 12 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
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
    textAlignVertical: 'top',
  },
  jp: { fontFamily: fonts.jp, fontSize: 18 },
});
