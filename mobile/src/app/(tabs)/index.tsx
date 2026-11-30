import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chunky } from '@/components/Chunky';
import { ClipIcon, PlayIcon } from '@/components/Icons';
import { Lexicat } from '@/components/Lexicat';
import { Txt } from '@/components/Txt';
import { bitesThisWeek, getProfile, listBites, listDecks, recentShows, startOpenChat, streakFromBites } from '@/lib/api';
import { useLoad } from '@/lib/useLoad';
import { colors, fonts, space } from '@/theme/tokens';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Home() {
  const { data, loading, error, reload } = useLoad(async () => {
    const [profile, bites, decks] = await Promise.all([getProfile(), listBites(500), listDecks()]);
    return { profile, bites, decks };
  });
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);

  const bites = data?.bites ?? [];
  const firstName = data?.profile?.display_name?.split(' ')[0];
  const shows = recentShows(bites);
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  async function ask() {
    if (asking) return;
    setAsking(true);
    try {
      const session = await startOpenChat(data?.profile?.native_language ?? 'en');
      router.push({ pathname: '/chat/[id]', params: { id: session.id, q: question.trim() } });
      setQuestion('');
    } finally {
      setAsking(false);
    }
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Txt variant="small">{today}</Txt>
            <Txt variant="title" style={{ marginTop: 6 }}>
              {greeting()}
              {firstName ? `,\n${firstName}` : ''}
            </Txt>
          </View>
          <Lexicat size={72} blink />
        </View>

        {!data && loading && <ActivityIndicator style={{ marginTop: 40 }} color={colors.cobalt} />}
        {error && (
          <Txt variant="small" color={colors.cobaltDeep} style={{ marginTop: 16 }}>
            {error}
          </Txt>
        )}

        {data && (
          <>
            <View style={styles.grid}>
              <Stat bg={colors.cobalt} border={colors.cobaltDeep} labelColor={colors.cobaltOnText} valueColor="#FFFFFF" label="Bites saved" value={bites.length} note={`${bitesThisWeek(bites)} this week`} />
              <Stat bg={colors.lime} border={colors.limeDeep} label="Streak" value={streakFromBites(bites)} note="days in a row" />
              <Stat bg={colors.cobaltTint} border="#C9D3FF" labelColor={colors.cobaltDeep} label="Decks" value={data.decks.length} note="to study" />
              <Stat bg={colors.surface} border={colors.line} labelColor={colors.inkSoft} label="Shows" value={shows.length} note="you learned from" />
            </View>

            <View style={styles.panel}>
              <View style={styles.panelHead}>
                <Txt variant="bodyStrong">Pick up where you left off</Txt>
              </View>
              {shows.length === 0 ? (
                <Txt variant="small">
                  Save words from YouTube or Netflix with the Lexicat extension, or tap + to add one here.
                </Txt>
              ) : (
                shows.map((s) => (
                  <Chunky key={s.title} edge={colors.line} depth={3} radius={12} onPress={() => router.navigate({ pathname: '/bites', params: { show: s.title } })}>
                    <View style={styles.showRow}>
                      <View style={styles.showIcon}>
                        <PlayIcon size={14} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Txt variant="bodyStrong" numberOfLines={1} style={{ fontSize: 14 }}>
                          {s.title}
                        </Txt>
                        <Txt variant="small" style={{ fontSize: 12 }}>
                          {s.count} {s.count === 1 ? 'bite' : 'bites'} saved
                        </Txt>
                      </View>
                      <ClipIcon size={18} color={colors.inkSoft} />
                    </View>
                  </Chunky>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>

      <View style={styles.ask}>
        <Txt variant="small" nativeID="ask-label">
          Ask Lexi anything
        </Txt>
        <View style={styles.askRow}>
          <View style={styles.lexiChip}>
            <Lexicat size={18} label="" />
            <Txt variant="tiny" style={{ fontFamily: fonts.bodyBold }}>
              Lexi
            </Txt>
          </View>
          <TextInput
            accessibilityLabelledBy="ask-label"
            value={question}
            onChangeText={setQuestion}
            placeholder="How do I order politely?"
            placeholderTextColor={colors.mutedIcon}
            style={styles.askInput}
            onSubmitEditing={ask}
            returnKeyType="send"
          />
          <Chunky color={colors.cobalt} radius={10} depth={3} onPress={ask} accessibilityLabel="Ask Lexi" contentStyle={styles.send}>
            {asking ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Txt variant="bodyStrong" color="#FFFFFF">↑</Txt>}
          </Chunky>
        </View>
      </View>
    </SafeAreaView>
  );
}

function Stat({
  bg,
  border,
  label,
  value,
  note,
  labelColor = colors.ink,
  valueColor = colors.ink,
}: {
  bg: string;
  border: string;
  label: string;
  value: number;
  note: string;
  labelColor?: string;
  valueColor?: string;
}) {
  return (
    <View style={[styles.stat, { backgroundColor: bg, borderColor: border }]} accessible accessibilityLabel={`${label}: ${value} ${note}`}>
      <Txt variant="smallStrong" color={labelColor}>
        {label}
      </Txt>
      <Txt style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 34, marginTop: 8 }} color={valueColor}>
        {value}
      </Txt>
      <Txt variant="small" color={labelColor} style={{ fontSize: 12 }}>
        {note}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ground },
  scroll: { paddingHorizontal: space.screen, paddingBottom: 140 },
  header: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 14, gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  stat: { width: '48.4%', padding: 14, borderRadius: 16, borderWidth: 1 },
  panel: {
    marginTop: 16,
    padding: 14,
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
  },
  panelHead: { paddingBottom: 4 },
  showRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12 },
  showIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.cobalt, alignItems: 'center', justifyContent: 'center' },
  ask: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 12,
    padding: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
  },
  askRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  lexiChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingLeft: 4,
    paddingRight: 8,
    backgroundColor: colors.muted,
    borderRadius: 8,
  },
  askInput: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.ink, paddingVertical: 6 },
  send: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
