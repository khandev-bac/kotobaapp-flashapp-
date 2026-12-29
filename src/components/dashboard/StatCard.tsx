import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/src/components/common/Card';
import { useTheme } from '@/src/theme';

export function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: number | string;
  accent?: boolean;
}) {
  const colors = useTheme();
  return (
    <Card style={styles.card}>
      <Text style={[styles.value, { color: accent ? colors.accent : colors.text }]}>{value}</Text>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, paddingVertical: 16, paddingHorizontal: 12, minWidth: 0 },
  value: { fontSize: 26, fontWeight: '800' },
  label: { fontSize: 12, marginTop: 4, fontWeight: '500' },
});
