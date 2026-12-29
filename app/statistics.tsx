import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/src/components/common/Card';
import { Loading } from '@/src/components/common/Loading';
import { Screen } from '@/src/components/common/Screen';
import { StatCard } from '@/src/components/dashboard/StatCard';
import { WeeklyChart } from '@/src/components/dashboard/WeeklyChart';
import { useDashboard } from '@/src/features/statistics/useDashboard';
import { useTheme } from '@/src/theme';

const RATING_META = [
  { key: 'again', label: 'Again', color: '#B3261E' },
  { key: 'hard', label: 'Hard', color: '#B26A00' },
  { key: 'good', label: 'Good', color: '#2E7D32' },
  { key: 'easy', label: 'Easy', color: '#1D4ED8' },
] as const;

export default function StatisticsScreen() {
  const colors = useTheme();
  const { stats, distribution, breakdown, loading } = useDashboard();

  if (loading && !stats) return <Loading />;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.statGrid}>
          <StatCard label="Total reviews" value={distribution?.total ?? 0} />
          <StatCard label="Day streak" value={stats?.streakDays ?? 0} accent />
          <StatCard label="Words learned" value={stats?.wordsLearned ?? 0} />
          <StatCard label="In learning" value={stats?.wordsLearning ?? 0} />
        </View>

        <Card>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Weekly activity</Text>
          <WeeklyChart data={stats?.weeklyActivity ?? [0, 0, 0, 0, 0, 0, 0]} />
        </Card>

        <Card>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Rating distribution</Text>
          {RATING_META.map(({ key, label, color }) => {
            const count = distribution?.[key] ?? 0;
            const pct = distribution && distribution.total > 0 ? (count / distribution.total) * 100 : 0;
            return (
              <View key={key} style={styles.distRow}>
                <Text style={[styles.distLabel, { color }]}>{label}</Text>
                <View style={[styles.distTrack, { backgroundColor: colors.surfaceAlt }]}>
                  <View style={[styles.distFill, { width: `${pct}%`, backgroundColor: color }]} />
                </View>
                <Text style={[styles.distCount, { color: colors.textSecondary }]}>{count}</Text>
              </View>
            );
          })}
        </Card>

        <Card>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Word status</Text>
          <StatusRow label="New" count={breakdown?.newWords ?? 0} colors={colors} />
          <StatusRow label="Learning" count={breakdown?.learning ?? 0} colors={colors} />
          <StatusRow label="Review" count={breakdown?.review ?? 0} colors={colors} />
        </Card>
        <View style={{ height: 32 }} />
      </ScrollView>
    </Screen>
  );
}

function StatusRow({
  label,
  count,
  colors,
}: {
  label: string;
  count: number;
  colors: ReturnType<typeof useTheme>;
}) {
  return (
    <View style={styles.statusRow}>
      <Text style={{ color: colors.textSecondary, fontSize: 14 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }}>{count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingTop: 8 },
  title: { fontSize: 28, fontWeight: '800', marginBottom: 16 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: 14 },
  distRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  distLabel: { width: 52, fontSize: 13, fontWeight: '700' },
  distTrack: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
  distFill: { height: '100%', borderRadius: 5 },
  distCount: { width: 36, textAlign: 'right', fontSize: 13, fontWeight: '600' },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
});
