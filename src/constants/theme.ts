import { Platform } from 'react-native';

export const theme = {
  background: '#F6F1E8',
  card: '#FFFBF5',
  ink: '#1C1917',
  muted: '#78716C',
  line: '#E7D9C9',
  accent: '#C4553A',
  accentPressed: '#A3442E',
  onAccent: '#FFFBF5',
  good: '#1F6B4A',
  goodBg: '#E5F2EB',
  danger: '#9F1239',
  chip: '#F3E6D8',
} as const;

export const fonts = {
  display: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }),
  body: Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui' }),
};
