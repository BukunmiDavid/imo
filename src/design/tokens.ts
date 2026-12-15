export const colors = {
  navy: '#23235A',
  navyDeep: '#1A1A46',
  navySoft: '#35357A',
  coral: '#E84A3F',
  coralDeep: '#C92F28',
  coralLight: '#FF6A5E',
  amber: '#F2B44C',
  amberDeep: '#F0932B',
  amberSoft: '#FFF4DB',
  paper: '#FFFFFF',
  canvas: '#F6F5FB',
  soft: '#F1F1F8',
  line: '#E7E7F0',
  ink: '#23235A',
  muted: '#5B5B7D',
  mutedSoft: '#8A8AA0',
  coralSoft: '#FDEBE9',
  success: '#1E8E5A',
  successSoft: '#E6F5EC',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  displaySemi: 'SpaceGrotesk_600SemiBold',
  body: 'PublicSans_400Regular',
  medium: 'PublicSans_500Medium',
  semi: 'PublicSans_600SemiBold',
  bold: 'PublicSans_700Bold',
  extra: 'PublicSans_800ExtraBold',
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export const shadow = {
  card: {
    shadowColor: colors.navy,
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  float: {
    shadowColor: colors.navy,
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
} as const;
