import { View } from 'react-native';

import { Txt } from '@/components/Txt';
import { colors, fonts } from '@/theme/tokens';

type AvatarProps = {
  initial: string;
  color?: string;
  textColor?: string;
  size?: number;
  overlap?: boolean;
};

export function Avatar({ initial, color = colors.lime, textColor = colors.ink, size = 26, overlap }: AvatarProps) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        borderWidth: 2,
        borderColor: colors.ink,
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: overlap ? -8 : 0,
      }}>
      <Txt style={{ fontFamily: fonts.bodyBold, fontSize: size * 0.42, lineHeight: size * 0.6 }} color={textColor}>
        {initial}
      </Txt>
    </View>
  );
}

type StackProps = { people: { initial: string; color: string; textColor?: string }[] };

export function AvatarStack({ people }: StackProps) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {people.map((p, i) => (
        <Avatar key={p.initial + i} {...p} overlap={i > 0} />
      ))}
    </View>
  );
}
