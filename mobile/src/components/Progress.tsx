import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colors } from '@/theme/tokens';

type RingProps = {
  /** 0–1 */
  value: number;
  size?: number;
  stroke?: number;
  track?: string;
  fill?: string;
  children?: React.ReactNode;
};

export function ProgressRing({
  value,
  size = 88,
  stroke = 12,
  track = colors.cobaltRing,
  fill = colors.lime,
  children,
}: RingProps) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={fill}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c * clamped} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

type BarProps = { value: number; height?: number; track?: string; fill?: string };

export function ProgressBar({ value, height = 10, track = colors.line, fill = colors.cobalt }: BarProps) {
  const pct = `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` as const;
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <View style={{ width: pct, height: '100%', borderRadius: height / 2, backgroundColor: fill }} />
    </View>
  );
}
