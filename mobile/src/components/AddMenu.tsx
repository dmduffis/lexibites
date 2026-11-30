import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Alert, Animated, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Chunky } from '@/components/Chunky';
import { Txt } from '@/components/Txt';
import { colors, fonts } from '@/theme/tokens';

type Option = {
  key: string;
  label: string;
  color: string;
  icon: (c: string) => React.ReactNode;
  iconColor: string;
  onPress: () => void;
};

const soon = (what: string) =>
  Alert.alert(`${what} is coming soon`, 'For now, add a word or paste a line. Shows save bites through the Lexicat browser extension.');

const OPTIONS: Option[] = [
  {
    key: 'word',
    label: 'Add word',
    color: colors.surface,
    iconColor: colors.ink,
    icon: (c) => (
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path d="M12 5v14M5 12h14" stroke={c} strokeWidth={2.6} strokeLinecap="round" />
      </Svg>
    ),
    onPress: () => router.push('/add-word'),
  },
  {
    key: 'record',
    label: 'Record',
    color: colors.lime,
    iconColor: colors.ink,
    icon: (c) => (
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Rect x={9} y={3} width={6} height={11} rx={3} fill="none" stroke={c} strokeWidth={2.4} />
        <Path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke={c} strokeWidth={2.4} strokeLinecap="round" />
      </Svg>
    ),
    onPress: () => soon('Recording'),
  },
  {
    key: 'scan',
    label: 'Scan',
    color: colors.cobalt,
    iconColor: '#FFFFFF',
    icon: (c) => (
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke={c} strokeWidth={2.2} strokeLinejoin="round" />
        <Circle cx={12} cy={13} r={3.5} fill="none" stroke={c} strokeWidth={2.2} />
      </Svg>
    ),
    onPress: () => soon('Scanning'),
  },
  {
    key: 'paste',
    label: 'Paste line',
    color: colors.surface,
    iconColor: colors.ink,
    icon: (c) => (
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Rect x={5} y={4} width={14} height={17} rx={2} fill="none" stroke={c} strokeWidth={2.4} />
        <Path d="M8.5 10h7M8.5 14h7M8.5 18h4" fill="none" stroke={c} strokeWidth={2.2} strokeLinecap="round" />
      </Svg>
    ),
    onPress: () => router.push({ pathname: '/add-word', params: { mode: 'line' } }),
  },
];

// Fan angles in degrees, measured from the right, opening upward.
const ANGLES = [160, 120, 60, 20];
const RADIUS = 120;

export function AddMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const anims = useRef(OPTIONS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (!open) return;
    anims.forEach((a) => a.setValue(0));
    Animated.stagger(
      45,
      anims.map((a) => Animated.spring(a, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true })),
    ).start();
  }, [open, anims]);

  const cx = width / 2;
  const cy = insets.bottom + 42; // distance of the + button's center from the bottom

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.dim} onPress={onClose} accessibilityLabel="Close menu" />
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        <Txt style={[styles.title, { bottom: cy + RADIUS + 70 }]} color="#FFFFFF">
          Add a bite
        </Txt>
        {OPTIONS.map((o, i) => {
          const rad = (ANGLES[i] * Math.PI) / 180;
          const x = cx + RADIUS * Math.cos(rad);
          const y = cy + RADIUS * Math.sin(rad);
          const a = anims[i];
          return (
            <Animated.View
              key={o.key}
              style={[
                styles.item,
                {
                  left: x - 40,
                  bottom: y - 31,
                  opacity: a,
                  transform: [
                    { translateX: a.interpolate({ inputRange: [0, 1], outputRange: [cx - x, 0] }) },
                    { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [y - cy, 0] }) },
                    { scale: a },
                  ],
                },
              ]}>
              <Chunky
                color={o.color}
                radius={31}
                depth={4}
                accessibilityLabel={o.label}
                onPress={() => {
                  onClose();
                  o.onPress();
                }}
                contentStyle={styles.circle}>
                {o.icon(o.iconColor)}
              </Chunky>
              <Txt variant="smallStrong" color="#FFFFFF" style={{ textAlign: 'center', marginTop: 6 }}>
                {o.label}
              </Txt>
            </Animated.View>
          );
        })}
        <View style={[styles.close, { left: cx - 28, bottom: cy - 28 }]}>
          <Chunky color={colors.surface} radius={18} depth={4} borderWidth={3} onPress={onClose} accessibilityLabel="Close" contentStyle={styles.closeFace}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path d="M6 6l12 12M18 6L6 18" stroke={colors.ink} strokeWidth={2.8} strokeLinecap="round" />
            </Svg>
          </Chunky>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(18,19,26,0.62)' },
  title: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: fonts.display, fontSize: 22 },
  item: { position: 'absolute', width: 80, alignItems: 'center' },
  circle: { width: 62, height: 62, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute' },
  closeFace: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
});
