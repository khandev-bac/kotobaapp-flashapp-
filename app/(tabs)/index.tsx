import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Flame } from 'lucide-react-native';

import { Button } from '@/src/components/common/Button';
import { Card } from '@/src/components/common/Card';
import { EmptyState } from '@/src/components/common/EmptyState';
import { Loading } from '@/src/components/common/Loading';
import { StatCard } from '@/src/components/dashboard/StatCard';
import { WeeklyChart } from '@/src/components/dashboard/WeeklyChart';
import { VocabularyListItem } from '@/src/components/vocabulary/VocabularyListItem';
import { useDashboard } from '@/src/features/statistics/useDashboard';
import { useTheme } from '@/src/theme';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const colors = useTheme();
  const { stats, recent, loading, reload } = useDashboard();

  if (loading && !stats) return <Loading />;

  const remaining = stats ? Math.max(0, stats.dailyGoal - stats.reviewedToday) : 0;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}
      refreshControl={undefined}
    >
      <View style={styles.header}>
        <View>
          <Text style={[styles.greeting, { color: colors.textSecondary }]}>{greeting()}!</Text>
          <Text style={[styles.title, { color: colors.text }]}>Japanese Learning</Text>
        </View>
        <View style={[styles.streak, { backgroundColor: colors.accentSoft }]}>
          <Flame size={18} color={colors.accent} />
          <Text style={[styles.streakText, { color: colors.accent }]}>{stats?.streakDays ?? 0}</Text>
        </View>
      </View>

      {stats && stats.totalWords === 0 ? (
        <Card style={styles.emptyCard}>
          <EmptyState
            title="Start your Japanese journey"
            message="Add your first vocabulary word to begin learning."
          />
          <Button title="Add your first word" onPress={() => router.push('/vocabulary/add')} />
        </Card>
      ) : (
        <>
          <View style={styles.statGrid}>
            <StatCard label="Total words" value={stats?.totalWords ?? 0} />
            <StatCard label="Learned" value={stats?.wordsLearned ?? 0} />
            <StatCard label="Learning" value={stats?.wordsLearning ?? 0} />
            <StatCard label="Due now" value={stats?.dueToday ?? 0} accent />
          </View>

          <Card style={styles.progressCard}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Today's progress</Text>
            <View style={styles.progressRows}>
              <ProgressRow label="Reviewed" value={stats?.reviewedToday ?? 0} colors={colors} />
              <ProgressRow label="New words" value={stats?.newToday ?? 0} colors={colors} />
              <ProgressRow label="Goal" value={stats?.dailyGoal ?? 20} colors={colors} />
              <ProgressRow label="Remaining" value={remaining} colors={colors} highlight />
            </View>
            <View style={styles.progressBarTrack}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${Math.min(100, ((stats?.reviewedToday ?? 0) / Math.max(1, stats?.dailyGoal ?? 20)) * 100)}%`,
                    backgroundColor: colors.accent,
                  },
                ]}
              />
            </View>
          </Card>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>This week</Text>
            <WeeklyChart data={stats?.weeklyActivity ?? [0, 0, 0, 0, 0, 0, 0]} />
          </Card>

          <View style={styles.actions}>
            <Button
              title="Start Learning"
              size="lg"
              onPress={() => router.push('/study/all')}
              style={styles.startButton}
            />
            {(stats?.dueToday ?? 0) > 0 ? (
              <Text style={[styles.dueHint, { color: colors.textSecondary }]}>
                {stats?.dueToday} card{stats?.dueToday === 1 ? '' : 's'} waiting for you
              </Text>
            ) : null}
          </View>

          {recent.length > 0 ? (
            <View style={styles.recent}>
              <View style={styles.recentHeader}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent words</Text>
                <Pressable onPress={() => router.push('/(tabs)/vocabulary')} accessibilityRole="button">
                  <Text style={[styles.seeAll, { color: colors.accent }]}>See all</Text>
                </Pressable>
              </View>
              {recent.map((v) => (
                <VocabularyListItem
                  key={v.id}
                  item={v}
                  onPress={() => router.push(`/vocabulary/${v.id}`)}
                />
              ))}
            </View>
          ) : null}
        </>
      )}
      <View style={{ height: 24 }} />
      <Button title="Refresh" variant="ghost" size="sm" onPress={() => void reload()} />
    </ScrollView>
  );
}

function ProgressRow({
  label,
  value,
  colors,
  highlight,
}: {
  label: string;
  value: number;
  colors: ReturnType<typeof useTheme>;
  highlight?: boolean;
}) {
  return (
    <View style={styles.progressRow}>
      <Text style={[styles.progressLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text
        style={[
          styles.progressValue,
          { color: highlight ? colors.accent : colors.text },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingTop: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  greeting: { fontSize: 14 },
  title: { fontSize: 28, fontWeight: '800', marginTop: 2 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  streakText: { fontWeight: '800', fontSize: 15 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  progressCard: { marginBottom: 14 },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: 12 },
  progressRows: { gap: 8, marginBottom: 14 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { fontSize: 14 },
  progressValue: { fontSize: 14, fontWeight: '700' },
  progressBarTrack: { height: 8, borderRadius: 4, backgroundColor: '#00000015', overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 4 },
  actions: { marginVertical: 18, alignItems: 'center' },
  startButton: { width: '100%' },
  dueHint: { marginTop: 10, fontSize: 13 },
  recent: { marginTop: 6 },
  recentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  seeAll: { fontWeight: '600', fontSize: 14 },
  emptyCard: { alignItems: 'center' },
});
