import { Text, type TextProps, type TextStyle } from 'react-native';

import { colors, fonts } from '@/theme/tokens';

type Variant =
  | 'hero' // big numbers
  | 'title' // screen titles
  | 'heading' // section headings
  | 'cardTitle'
  | 'body'
  | 'bodyStrong'
  | 'small'
  | 'smallStrong'
  | 'tiny'
  | 'jp'
  | 'jpLarge';

const variants: Record<Variant, TextStyle> = {
  hero: { fontFamily: fonts.display, fontSize: 52, lineHeight: 54 },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, letterSpacing: -0.5 },
  heading: { fontFamily: fonts.display, fontSize: 20, lineHeight: 24 },
  cardTitle: { fontFamily: fonts.display, fontSize: 18, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21 },
  bodyStrong: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.inkSoft },
  smallStrong: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18, color: colors.inkSoft },
  tiny: { fontFamily: fonts.bodySemi, fontSize: 11, lineHeight: 14 },
  jp: { fontFamily: fonts.jp, fontSize: 17, lineHeight: 26 },
  jpLarge: { fontFamily: fonts.jpBold, fontSize: 32, lineHeight: 42 },
};

type Props = TextProps & {
  variant?: Variant;
  color?: string;
};

export function Txt({ variant = 'body', color, style, ...rest }: Props) {
  return (
    <Text
      {...rest}
      style={[{ color: colors.ink }, variants[variant], color ? { color } : null, style]}
    />
  );
}
