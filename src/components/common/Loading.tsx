import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/src/theme';

export function Loading({ label = 'Loading…' }: { label?: string }) {
  const colors = useTheme();
  return (
    <View style={styles.wrap}>
      <ActivityIndicator size="large" color={colors.accent} />
      <Text style={[styles.text, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  text: { fontSize: 14 },
});
