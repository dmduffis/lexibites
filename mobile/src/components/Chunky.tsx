import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from '@/theme/tokens';

type Props = {
  children: ReactNode;
  /** Face color of the raised surface. */
  color?: string;
  /** Border + drop edge color. */
  edge?: string;
  /** How far the surface sits above its edge, in px. */
  depth?: number;
  radius?: number;
  borderWidth?: number;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
};

/**
 * The app's signature "press-me" surface: a solid face sitting on a darker
 * edge. Pressing pushes the face down onto the edge.
 */
export function Chunky({
  children,
  color = colors.surface,
  edge = colors.ink,
  depth = 4,
  radius = 14,
  borderWidth = 2,
  onPress,
  accessibilityLabel,
  style,
  contentStyle,
}: Props) {
  const face = (pressed: boolean) => (
    <View style={[{ borderRadius: radius, backgroundColor: edge, paddingBottom: depth }, style]}>
      <View
        style={[
          {
            borderRadius: radius,
            backgroundColor: color,
            borderWidth,
            borderColor: edge,
            transform: [{ translateY: pressed ? depth : 0 }],
          },
          contentStyle,
        ]}>
        {children}
      </View>
    </View>
  );

  if (!onPress) return face(false);

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
      {({ pressed }) => face(pressed)}
    </Pressable>
  );
}
