import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chunky } from '@/components/Chunky';
import { BackIcon } from '@/components/Icons';
import { Lexicat } from '@/components/Lexicat';
import { Txt } from '@/components/Txt';
import { askLexi, getChatSession, listMessages } from '@/lib/api';
import type { ChatMessage, ChatSession } from '@/lib/types';
import { colors, fonts, space } from '@/theme/tokens';

type Msg = Pick<ChatMessage, 'id' | 'role' | 'content'>;

export default function Chat() {
  const { id, q } = useLocalSearchParams<{ id: string; q?: string }>();
  const [session, setSession] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  async function send(text: string) {
    setThinking(true);
    setError(null);
    if (text) setMessages((m) => [...m, { id: `local-${Date.now()}`, role: 'user', content: text }]);
    try {
      const reply = await askLexi(id, text);
      setMessages((m) => [...m, { id: `lexi-${Date.now()}`, role: 'assistant', content: reply.text }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lexi could not respond right now.');
    } finally {
      setThinking(false);
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const [s, existing] = await Promise.all([getChatSession(id), listMessages(id)]);
      setSession(s);
      setMessages(existing);
      // A new session: ask Lexi for her first reply, then the user's question if they typed one.
      if (existing.length === 0) {
        await send('');
        if (q) await send(q);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const title = session && !session.opened_via_toolbar ? session.word : 'Lexi';

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <Chunky edge={colors.ink} depth={3} radius={14} onPress={() => router.back()} accessibilityLabel="Back" contentStyle={styles.iconBtn}>
          <BackIcon />
        </Chunky>
        <View style={{ flex: 1 }}>
          <Txt style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 24 }} numberOfLines={1}>
            {title}
          </Txt>
          {session?.video_title ? (
            <Txt variant="small" numberOfLines={1}>
              From {session.video_title}
            </Txt>
          ) : null}
        </View>
        <Lexicat size={32} label="" />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: space.screen, gap: 10 }}
          renderItem={({ item }) => (
            <View style={[styles.bubble, item.role === 'user' ? styles.mine : styles.theirs]}>
              <Txt style={{ fontSize: 15, lineHeight: 22 }} color={item.role === 'user' ? '#FFFFFF' : colors.ink}>
                {item.content}
              </Txt>
            </View>
          )}
          ListFooterComponent={
            <View style={{ marginTop: 6 }}>
              {thinking && <ActivityIndicator color={colors.cobalt} style={{ alignSelf: 'flex-start' }} />}
              {error && (
                <Txt variant="small" color={colors.cobaltDeep}>
                  {error}
                </Txt>
              )}
            </View>
          }
        />
        <View style={styles.composer}>
          <TextInput
            accessibilityLabel="Message Lexi"
            value={input}
            onChangeText={setInput}
            placeholder="Ask about this word"
            placeholderTextColor={colors.mutedIcon}
            style={styles.input}
            multiline
          />
          <Chunky
            color={colors.cobalt}
            radius={12}
            depth={3}
            accessibilityLabel="Send"
            onPress={() => {
              const text = input.trim();
              if (!text || thinking) return;
              setInput('');
              send(text);
            }}
            contentStyle={styles.send}>
            <Txt variant="bodyStrong" color="#FFFFFF">
              ↑
            </Txt>
          </Chunky>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ground },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.screen, paddingTop: 8 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  bubble: { maxWidth: '85%', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 18 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderBottomLeftRadius: 6 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.cobalt, borderBottomRightRadius: 6 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.ground,
    borderRadius: 12,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink,
  },
  send: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
});
