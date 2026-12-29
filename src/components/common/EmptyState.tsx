import { StyleSheet, Text, View } from 'react-native';
import { BookOpen, type LucideIcon } from 'lucide-react-native';

import { useTheme } from '@/src/theme';

export function EmptyState({
  icon: Icon = BookOpen,
  title,
  message,
}: {
  icon?: LucideIcon;
  title: string;
  message?: string;
}) {
  const colors = useTheme();
  return (
    <View style={styles.wrap}>
      <Icon size={48} color={colors.textMuted} strokeWidth={1.5} />
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      {message ? (
        <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  title: { fontSize: 17, fontWeight: '700', marginTop: 12 },
  message: { fontSize: 14, marginTop: 6, textAlign: 'center', lineHeight: 20 },
});
