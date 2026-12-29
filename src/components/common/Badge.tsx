import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/src/theme';

export function Badge({ label, color }: { label: string; color?: string }) {
  const colors = useTheme();
  const bg = color ?? colors.accentSoft;
  const fg = color ? '#FFFFFF' : colors.accent;
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  text: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
});
