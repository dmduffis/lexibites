import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chunky } from '@/components/Chunky';
import { Txt } from '@/components/Txt';
import { createDeck, getProfile, listDecks, updateProfile } from '@/lib/api';
import { signOut, useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/useLoad';
import { colors, fonts, space } from '@/theme/tokens';

export default function Me() {
  const { session } = useAuth();
  const { data, loading, reload } = useLoad(async () => ({ profile: await getProfile(), decks: await listDecks() }));
  const [name, setName] = useState<string | null>(null);
  const [deckName, setDeckName] = useState('');

  const displayName = name ?? data?.profile?.display_name ?? '';
  const initial = (displayName || session?.user.email || '?').trim().charAt(0).toUpperCase();

  async function saveName() {
    if (name == null) return;
    try {
      await updateProfile({ display_name: name.trim() || null });
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : '');
    }
  }

  async function addDeck() {
    if (!deckName.trim()) return;
    try {
      await createDeck(deckName.trim());
      setDeckName('');
      reload();
    } catch (e) {
      Alert.alert('Could not create deck', e instanceof Error ? e.message : '');
    }
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={{ padding: space.screen, gap: 16, paddingBottom: 40 }}>
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Txt style={{ fontFamily: fonts.display, fontSize: 24 }}>{initial}</Txt>
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="heading">{displayName || 'Your profile'}</Txt>
            <Txt variant="small">{session?.user.email}</Txt>
          </View>
        </View>

        {loading && !data ? (
          <ActivityIndicator color={colors.cobalt} />
        ) : (
          <>
            <View style={styles.panel}>
              <Txt variant="smallStrong" nativeID="name-label">
                Name Lexi uses
              </Txt>
              <TextInput accessibilityLabelledBy="name-label" value={displayName} onChangeText={setName} onBlur={saveName} placeholder="Your first name" placeholderTextColor={colors.mutedIcon} style={styles.input} />
              <Txt variant="smallStrong" style={{ marginTop: 12 }}>
                Learning
              </Txt>
              <Txt variant="body">{(data?.profile?.learning_languages ?? []).join(', ') || 'Not set'}</Txt>
            </View>

            <View style={styles.panel}>
              <Txt variant="bodyStrong">Decks</Txt>
              {(data?.decks ?? []).map((d) => (
                <View key={d.id} style={styles.deckRow}>
                  <Txt variant="body" style={{ flex: 1 }} numberOfLines={1}>
                    {d.name}
                  </Txt>
                  <Txt variant="small">
                    {d.word_count} {d.word_count === 1 ? 'word' : 'words'}
                  </Txt>
                </View>
              ))}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <TextInput accessibilityLabel="New deck name" value={deckName} onChangeText={setDeckName} placeholder="New deck name" placeholderTextColor={colors.mutedIcon} style={[styles.input, { flex: 1, marginTop: 0 }]} onSubmitEditing={addDeck} />
                <Chunky color={colors.lime} radius={12} depth={3} onPress={addDeck} accessibilityLabel="Create deck" contentStyle={styles.addBtn}>
                  <Txt variant="bodyStrong">Add</Txt>
                </Chunky>
              </View>
            </View>
          </>
        )}

        <Chunky onPress={() => signOut()} accessibilityLabel="Sign out">
          <View style={{ paddingVertical: 13, alignItems: 'center' }}>
            <Txt variant="bodyStrong">Sign out</Txt>
          </View>
        </Chunky>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ground },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.lime,
    borderWidth: 2,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: { padding: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 18 },
  input: {
    marginTop: 6,
    backgroundColor: colors.ground,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink,
  },
  deckRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  addBtn: { paddingHorizontal: 16, height: 42, alignItems: 'center', justifyContent: 'center' },
});
