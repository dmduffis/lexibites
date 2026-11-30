import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SearchIcon } from '@/components/Icons';
import { Txt } from '@/components/Txt';
import { listBites } from '@/lib/api';
import { useLoad } from '@/lib/useLoad';
import { colors, fonts, space } from '@/theme/tokens';

export default function Bites() {
  const params = useLocalSearchParams<{ show?: string }>();
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<string | undefined>(params.show);
  const { data, loading, error, reload } = useLoad(() => listBites(500));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter((b) => {
      if (show && b.video_title !== show) return false;
      if (!q) return true;
      return [b.word, b.translation, b.context_sentence].some((t) => t?.toLowerCase().includes(q));
    });
  }, [data, query, show]);

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.head}>
        <Txt variant="title">Bites</Txt>
        <Txt variant="small" style={{ fontSize: 14, marginTop: 4 }}>
          Words you saved, with the line you heard them in
        </Txt>
        <View style={styles.search}>
          <SearchIcon size={18} color={colors.inkSoft} />
          <TextInput
            accessibilityLabel="Search bites"
            value={query}
            onChangeText={setQuery}
            placeholder="Search words and lines"
            placeholderTextColor={colors.mutedIcon}
            style={styles.searchInput}
          />
        </View>
        {show && (
          <Pressable onPress={() => setShow(undefined)} accessibilityRole="button" style={styles.filter}>
            <Txt variant="smallStrong" color="#FFFFFF" numberOfLines={1}>
              {show}  ✕
            </Txt>
          </Pressable>
        )}
      </View>

      {!data && loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.cobalt} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(b) => b.id}
          contentContainerStyle={{ paddingHorizontal: space.screen, paddingBottom: 40, gap: 10 }}
          refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}
          ListEmptyComponent={
            <Txt variant="small" style={{ marginTop: 24, textAlign: 'center' }}>
              {error ?? (query || show ? 'No bites match.' : 'No bites yet. Save words with the extension, or tap + to add one.')}
            </Txt>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push({ pathname: '/bite/[id]', params: { id: item.id } })}
              accessibilityRole="button"
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                <Txt style={{ fontFamily: fonts.jpBold, fontSize: 20, lineHeight: 28 }}>{item.word}</Txt>
                {item.translation ? (
                  <Txt variant="small" numberOfLines={1} style={{ flex: 1 }}>
                    {item.translation}
                  </Txt>
                ) : null}
              </View>
              {item.context_sentence ? (
                <Txt variant="small" numberOfLines={2} style={{ color: colors.ink, marginTop: 4 }}>
                  {item.context_sentence}
                </Txt>
              ) : null}
              {item.video_title ? (
                <Txt variant="small" numberOfLines={1} style={{ fontSize: 12, marginTop: 6 }}>
                  From {item.video_title}
                </Txt>
              ) : null}
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ground },
  head: { paddingHorizontal: space.screen, paddingTop: 14, paddingBottom: 12 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
  },
  searchInput: { flex: 1, paddingVertical: 11, fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  filter: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    marginTop: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: colors.ink,
    borderRadius: 10,
  },
  card: { padding: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 16 },
});
