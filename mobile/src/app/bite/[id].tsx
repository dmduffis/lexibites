import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chunky } from '@/components/Chunky';
import { BackIcon } from '@/components/Icons';
import { Txt } from '@/components/Txt';
import { addBiteToDeck, deleteBite, getBite, listDecks, startChatFromBite } from '@/lib/api';
import { useLoad } from '@/lib/useLoad';
import { colors, fonts, space } from '@/theme/tokens';

function formatTime(s: number | null) {
  if (s == null) return null;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export default function BiteDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading } = useLoad(async () => ({ bite: await getBite(id), decks: await listDecks() }));
  const [busy, setBusy] = useState(false);
  const bite = data?.bite;

  async function askLexi() {
    if (!bite || busy) return;
    setBusy(true);
    try {
      const session = await startChatFromBite(bite);
      router.push({ pathname: '/chat/[id]', params: { id: session.id } });
    } catch (e) {
      Alert.alert('Could not open Lexi', e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  }

  function chooseDeck() {
    if (!bite || !data) return;
    if (data.decks.length === 0) {
      Alert.alert('No decks yet', 'Create a deck from the Me tab first.');
      return;
    }
    Alert.alert('Add to deck', undefined, [
      ...data.decks.slice(0, 6).map((d) => ({
        text: d.name,
        onPress: async () => {
          try {
            await addBiteToDeck(d.id, bite.id);
            Alert.alert('Added', `Saved to ${d.name}.`);
          } catch (e) {
            Alert.alert('Could not add', e instanceof Error ? e.message : '');
          }
        },
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  function remove() {
    if (!bite) return;
    Alert.alert('Delete this bite?', 'It will be removed everywhere, including the extension and web.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteBite(bite.id);
          router.back();
        },
      },
    ]);
  }

  const time = formatTime(bite?.media_time_seconds ?? null);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <Chunky edge={colors.ink} depth={3} radius={14} onPress={() => router.back()} accessibilityLabel="Back" contentStyle={styles.iconBtn}>
          <BackIcon />
        </Chunky>
      </View>

      {loading && !data ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.cobalt} />
      ) : !bite ? (
        <Txt variant="small" style={{ margin: 20 }}>
          This bite no longer exists.
        </Txt>
      ) : (
        <ScrollView contentContainerStyle={{ padding: space.screen, gap: 14 }}>
          <View>
            <Txt style={{ fontFamily: fonts.jpBold, fontSize: 36, lineHeight: 48 }}>{bite.word}</Txt>
            {bite.translation ? <Txt style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 26 }}>{bite.translation}</Txt> : null}
          </View>

          {bite.context_sentence ? (
            <View style={styles.panel}>
              <Txt variant="smallStrong">The line you heard</Txt>
              <Txt style={{ fontFamily: fonts.jp, fontSize: 17, lineHeight: 26, marginTop: 4 }}>{bite.context_sentence}</Txt>
            </View>
          ) : null}

          {bite.video_title ? (
            <Pressable
              disabled={!bite.source_url}
              onPress={() => bite.source_url && Linking.openURL(bite.source_url)}
              accessibilityRole="link"
              style={styles.panel}>
              <Txt variant="smallStrong">From</Txt>
              <Txt variant="bodyStrong" style={{ marginTop: 2 }}>
                {bite.video_title}
              </Txt>
              {time ? <Txt variant="small">Saved at {time}</Txt> : null}
            </Pressable>
          ) : null}

          <Chunky color={colors.cobalt} onPress={askLexi} accessibilityLabel="Ask Lexi about this word">
            <View style={styles.button}>
              {busy ? <ActivityIndicator color="#FFFFFF" /> : <Txt variant="bodyStrong" color="#FFFFFF">Ask Lexi about this word</Txt>}
            </View>
          </Chunky>
          <Chunky onPress={chooseDeck} accessibilityLabel="Add to a deck">
            <View style={styles.button}>
              <Txt variant="bodyStrong">Add to a deck</Txt>
            </View>
          </Chunky>
          <Txt variant="smallStrong" accessibilityRole="button" onPress={remove} style={{ textAlign: 'center', marginTop: 6 }}>
            Delete bite
          </Txt>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ground },
  top: { paddingHorizontal: space.screen, paddingTop: 8 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  panel: { padding: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 16 },
  button: { paddingVertical: 13, alignItems: 'center' },
});
