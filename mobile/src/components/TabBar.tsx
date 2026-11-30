import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Fragment, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AddMenu } from '@/components/AddMenu';
import { Chunky } from '@/components/Chunky';
import { BoltIcon, ClipIcon, MeIcon, PathIcon, PlusIcon } from '@/components/Icons';
import { Txt } from '@/components/Txt';
import { colors, fonts } from '@/theme/tokens';

const items: Record<string, { label: string; Icon: typeof PathIcon }> = {
  index: { label: 'Path', Icon: PathIcon },
  prompts: { label: 'Prompts', Icon: BoltIcon },
  bites: { label: 'Bites', Icon: ClipIcon },
  me: { label: 'Me', Icon: MeIcon },
};

export function TabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {state.routes.map((route, i) => {
        const item = items[route.name];
        if (!item) return null;
        const focused = state.index === i;
        const tint = focused ? colors.cobalt : colors.inkSoft;
        const tab = (
          <Pressable
            key={route.key}
            onPress={() => navigateToTab(route.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            style={styles.item}>
            <item.Icon color={tint} strokeWidth={focused ? 2.4 : 2} />
            <Txt variant="tiny" color={tint} style={{ fontFamily: focused ? fonts.bodyBold : fonts.bodySemi }}>
              {item.label}
            </Txt>
          </Pressable>
        );
        // The + sits in the middle, after the second tab.
        if (i !== 1) return tab;
        return (
          <Fragment key={route.key}>
            {tab}
            <View style={styles.centerSlot}>
              <Chunky
                color={colors.lime}
                radius={18}
                depth={4}
                borderWidth={3}
                onPress={() => setMenuOpen(true)}
                accessibilityLabel="Add a bite"
                contentStyle={styles.centerFace}>
                <PlusIcon />
              </Chunky>
            </View>
          </Fragment>
        );
      })}
      <AddMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
    paddingTop: 10,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  item: { alignItems: 'center', gap: 2, minWidth: 56, minHeight: 44 },
  centerSlot: { marginTop: -14 },
  centerFace: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
});
