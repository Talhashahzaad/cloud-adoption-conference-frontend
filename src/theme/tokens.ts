import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Design tokens.
 *
 * Values are taken from the colours and sizes the existing screens already used, consolidated
 * so new and reworked screens stop hard-coding them. The app is intentionally light-only
 * (app.json `userInterfaceStyle: "light"`), so there is a single palette.
 */
export const colors = {
  primary: '#7C3AED',
  primaryPressed: '#6B35EA',
  primarySoft: '#F2ECFF',
  primaryText: '#6F32E5',

  background: '#F7F8FC',
  surface: '#FFFFFF',
  surfaceMuted: '#FBFBFD',
  adminBar: '#101A30',

  text: '#1E273B',
  textSecondary: '#4B5568',
  // 5.0:1 on white, 4.7:1 on the app background. The previous #97A1B2 / #A9B0BF greys (2.6:1, 2.2:1)
  // failed WCAG AA for body text.
  textMuted: '#667085',
  placeholder: '#8A93A3',
  onPrimary: '#FFFFFF',

  border: '#DDE3ED',
  borderStrong: '#C3CBD9',
  divider: '#E7EAF0',

  success: '#067647',
  successSoft: '#E7F8F3',
  warning: '#B54708',
  warningSoft: '#FEF4E6',
  danger: '#C4232F',
  dangerSoft: '#FDECEE',
  info: '#1D4ED8',
  infoSoft: '#EAF1FF',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

export const radius = { sm: 8, md: 10, lg: 14, xl: 20, pill: 999 } as const;

/** Minimum interactive size: 44pt on iOS, 48dp on Android. */
export const touchTarget = Platform.OS === 'android' ? 48 : 44;

export const iconSize = { sm: 16, md: 20, lg: 24 } as const;

/** One system font family; weights limited to the four the platforms render consistently. */
export const typography = {
  screenTitle: { fontSize: 26, lineHeight: 32, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  sectionTitle: { fontSize: 18, lineHeight: 24, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400', color: colors.text },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600', color: colors.text },
  secondary: { fontSize: 13, lineHeight: 18, fontWeight: '400', color: colors.textMuted },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: colors.textSecondary },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500', color: colors.textMuted },
  button: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
} as const satisfies Record<string, TextStyle>;

export const elevation = {
  card: Platform.select<ViewStyle>({
    android: { elevation: 2 },
    default: {
      shadowColor: '#1C2238',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
    },
  }) as ViewStyle,
} as const;

export const layout = { screenPadding: spacing.lg, maxContentWidth: 560 } as const;
