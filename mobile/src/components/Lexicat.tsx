import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Image, View } from 'react-native';

const logo = require('@/assets/brand/lexicat.png');
const RATIO = 686 / 600; // height / width of the logo file

type Props = { size?: number; blink?: boolean; label?: string };

/** The Lexicat logo. With `blink`, an eyelid closes over the eyes every few seconds. */
export function Lexicat({ size = 44, blink = false, label = 'Lexicat' }: Props) {
  const height = Math.round(size * RATIO);
  const lid = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!blink) return;
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || cancelled) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.delay(4200),
          Animated.timing(lid, { toValue: 1, duration: 110, useNativeDriver: true }),
          Animated.timing(lid, { toValue: 0, duration: 140, useNativeDriver: true }),
        ]),
      );
      loop.start();
    });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [blink, lid]);

  // Eye positions measured from the logo file, as fractions of its size.
  const eyes = [
    { left: 0.03, top: 0.49, width: 0.12, height: 0.13 },
    { left: 0.23, top: 0.515, width: 0.255, height: 0.145 },
  ];

  return (
    <View style={{ width: size, height }} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Image source={logo} style={{ width: size, height }} resizeMode="contain" />
      {blink &&
        eyes.map((e, i) => (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: e.left * size,
              top: e.top * height,
              width: e.width * size,
              height: e.height * height,
              borderRadius: e.height * height,
              backgroundColor: '#1C1C1C',
              transform: [{ translateY: -(e.height * height) / 2 }, { scaleY: lid }, { translateY: (e.height * height) / 2 }],
            }}
          />
        ))}
    </View>
  );
}
