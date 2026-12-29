import { useColorScheme } from 'react-native';

import { useSettingsStore } from '@/src/stores/settings.store';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  danger: string;
  success: string;
  warning: string;
  card: string;
  tabBar: string;
  isDark: boolean;
}

const light: ThemeColors = {
  background: '#F6F5F1',
  surface: '#FFFFFF',
  surfaceAlt: '#EFEEE9',
  border: '#E3E1DA',
  text: '#1C1B17',
  textSecondary: '#5C5A52',
  textMuted: '#8A877C',
  accent: '#C2410C',
  accentSoft: '#FDE8D8',
  accentText: '#FFFFFF',
  danger: '#B3261E',
  success: '#2E7D32',
  warning: '#B26A00',
  card: '#FFFFFF',
  tabBar: '#FFFFFF',
  isDark: false,
};

const dark: ThemeColors = {
  background: '#16150F',
  surface: '#211F18',
  surfaceAlt: '#2A2820',
  border: '#3A372C',
  text: '#F2EFE6',
  textSecondary: '#B8B4A6',
  textMuted: '#8A8778',
  accent: '#F08A4B',
  accentSoft: '#3D2A1A',
  accentText: '#1C1B17',
  danger: '#F28B82',
  success: '#7BC47F',
  warning: '#F2B64C',
  card: '#211F18',
  tabBar: '#1D1B15',
  isDark: true,
};

export function useTheme(): ThemeColors {
  const scheme = useColorScheme();
  const theme = useSettingsStore((s) => s.theme);
  const isDark = theme === 'dark' || (theme === 'auto' && scheme === 'dark');
  return isDark ? dark : light;
}
