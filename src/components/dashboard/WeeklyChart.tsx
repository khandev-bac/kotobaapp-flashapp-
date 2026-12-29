import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/src/theme';

const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function WeeklyChart({ data }: { data: number[] }) {
  const colors = useTheme();
  const max = Math.max(1, ...data);
  const today = new Date();
  // data is oldest->today; derive weekday labels ending today.
  const labels = data.map((_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (data.length - 1 - i));
    return DAY_LABELS[d.getDay()];
  });

  return (
    <View style={styles.wrap}>
      {data.map((count, i) => (
        <View key={i} style={styles.col}>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.bar,
                {
                  height: Math.max(4, (count / max) * 72),
                  backgroundColor: count > 0 ? colors.accent : colors.surfaceAlt,
                },
              ]}
            />
          </View>
          <Text style={[styles.label, { color: colors.textMuted }]}>{labels[i]}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 110 },
  col: { alignItems: 'center', flex: 1 },
  barTrack: { height: 80, justifyContent: 'flex-end' },
  bar: { width: 22, borderRadius: 8 },
  label: { fontSize: 11, marginTop: 6, fontWeight: '600' },
});
