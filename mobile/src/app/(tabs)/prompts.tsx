import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chunky } from '@/components/Chunky';
import { CopyIcon } from '@/components/Icons';
import { Lexicat } from '@/components/Lexicat';
import { Txt } from '@/components/Txt';
import { colors, fonts, space } from '@/theme/tokens';

// Starter library. Ratings and "learners like you" need the prompts tables described in mobile/README.md.
const PROMPTS = [
  {
    id: 'regular',
    title: 'Order like a regular',
    description: 'A ramen shop owner takes your order and corrects you after each reply.',
    text: 'Roleplay as the owner of a tiny ramen shop in Japan. I am a customer who is a beginner in Japanese. Speak only simple Japanese, wait for my reply each time, and after each of my replies give one short correction in English.',
    featured: true,
  },
  {
    id: 'polite',
    title: 'Rude or polite?',
    description: 'Sort every line of a scene by politeness and get the shop-safe version.',
    text: 'I will paste lines from a show. For each line, tell me how polite or rude it is, who could say it to whom, and give a polite version I could use with a shop clerk.',
  },
  {
    id: 'shadow',
    title: 'Shadow 5 lines',
    description: 'Repeat lines from a show and get notes on rhythm and pitch.',
    text: 'Give me 5 short lines a character might say in a slice-of-life anime, with romaji. After I type how I said each one, give me tips on rhythm and pitch accent.',
  },
  {
    id: 'quiz',
    title: 'Quiz my bites',
    description: 'Paste your saved words and get a quick quiz, one question at a time.',
    text: 'I will paste words I saved while watching shows. Quiz me on them one at a time, mixing meaning, reading and using them in a short sentence. Tell me if I am right before the next question.',
  },
];

export default function Prompts() {
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(id: string, text: string) {
    await Clipboard.setStringAsync(text);
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 1800);
  }

  const [featured, ...rest] = PROMPTS;

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.screen, paddingBottom: 40 }}>
        <Txt variant="title" style={{ marginTop: 14 }}>
          Prompts
        </Txt>
        <Txt variant="small" style={{ fontSize: 14, marginTop: 4 }}>
          Copy one into ChatGPT or Claude to practice
        </Txt>

        <View style={styles.featured}>
          <View style={{ flex: 1 }}>
            <Txt variant="smallStrong" color={colors.cobaltDeep}>
              Prompt of the month
            </Txt>
            <Txt style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 26, marginTop: 4 }}>{featured.title}</Txt>
            <Txt variant="small" style={{ color: colors.ink, marginTop: 6 }}>
              {featured.description}
            </Txt>
          </View>
          <Lexicat size={44} label="" />
        </View>
        <View style={{ marginTop: 10 }}>
          <Chunky color={colors.cobalt} onPress={() => copy(featured.id, featured.text)} accessibilityLabel={`Copy ${featured.title}`}>
            <View style={styles.button}>
              <Txt variant="bodyStrong" color="#FFFFFF">
                {copied === featured.id ? 'Copied' : 'Copy prompt'}
              </Txt>
            </View>
          </Chunky>
        </View>

        <View style={{ gap: 10, marginTop: 18 }}>
          {rest.map((p) => (
            <View key={p.id} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Txt variant="bodyStrong">{p.title}</Txt>
                <Txt variant="small" style={{ marginTop: 2 }}>
                  {p.description}
                </Txt>
              </View>
              <Chunky edge={colors.ink} depth={3} radius={12} onPress={() => copy(p.id, p.text)} accessibilityLabel={`Copy ${p.title}`} contentStyle={styles.copy}>
                {copied === p.id ? <Txt variant="tiny">Copied</Txt> : <CopyIcon />}
              </Chunky>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ground },
  featured: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
    padding: 16,
    backgroundColor: colors.cobaltTint,
    borderWidth: 1,
    borderColor: '#C9D3FF',
    borderRadius: 18,
  },
  button: { paddingVertical: 12, alignItems: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
  },
  copy: { width: 48, height: 44, alignItems: 'center', justifyContent: 'center' },
});
