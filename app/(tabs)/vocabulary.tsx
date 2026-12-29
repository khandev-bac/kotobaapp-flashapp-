import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Plus, Search, X } from 'lucide-react-native';

import { EmptyState } from '@/src/components/common/EmptyState';
import { Loading } from '@/src/components/common/Loading';
import { VocabularyListItem } from '@/src/components/vocabulary/VocabularyListItem';
import {
  useDebouncedValue,
  useVocabularyList,
} from '@/src/features/vocabulary/useVocabularyList';
import { JLPT_LEVELS, PARTS_OF_SPEECH, type JlptLevel, type PartOfSpeech } from '@/src/types/models';
import { useTheme } from '@/src/theme';

export default function VocabularyScreen() {
  const colors = useTheme();
  const [search, setSearch] = useState('');
  const [jlpt, setJlpt] = useState<JlptLevel | null>(null);
  const [pos, setPos] = useState<PartOfSpeech | null>(null);
  const [sort, setSort] = useState<'newest' | 'japanese'>('newest');
  const debouncedSearch = useDebouncedValue(search);

  const options = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      jlptLevel: jlpt,
      partOfSpeech: pos,
      sort,
    }),
    [debouncedSearch, jlpt, pos, sort],
  );
  const { items, total, loading, loadingMore, loadMore } = useVocabularyList(options);

  const clearFilters = () => {
    setSearch('');
    setJlpt(null);
    setPos(null);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Vocabulary</Text>
        <Pressable
          onPress={() => router.push('/vocabulary/add')}
          accessibilityRole="button"
          accessibilityLabel="Add word"
          style={[styles.addBtn, { backgroundColor: colors.accent }]}
        >
          <Plus size={20} color={colors.accentText} />
        </Pressable>
      </View>

      <View style={[styles.searchWrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Search size={18} color={colors.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search Japanese or English…"
          placeholderTextColor={colors.textMuted}
          style={[styles.searchInput, { color: colors.text }]}
          autoCapitalize="none"
          returnKeyType="search"
        />
        {search ? (
          <Pressable onPress={() => setSearch('')} hitSlop={8} accessibilityLabel="Clear search">
            <X size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.filters}>
        <FilterChip
          label="JLPT"
          options={['All', ...JLPT_LEVELS]}
          value={jlpt ?? 'All'}
          onChange={(v) => setJlpt(v === 'All' ? null : (v as JlptLevel))}
        />
        <FilterChip
          label="Type"
          options={['All', ...PARTS_OF_SPEECH.slice(0, 6)]}
          value={pos ?? 'All'}
          onChange={(v) => setPos(v === 'All' ? null : (v as PartOfSpeech))}
        />
        <Chip
          label={sort === 'newest' ? 'Newest' : 'A–Z'}
          active
          onPress={() => setSort(sort === 'newest' ? 'japanese' : 'newest')}
        />
        {jlpt || pos || search ? (
          <Chip label="Clear" onPress={clearFilters} />
        ) : null}
      </View>

      <Text style={[styles.count, { color: colors.textMuted }]}>
        {total} word{total === 1 ? '' : 's'}
      </Text>

      {loading ? (
        <Loading />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <VocabularyListItem
              item={item}
              onPress={() => router.push(`/vocabulary/${item.id}`)}
            />
          )}
          contentContainerStyle={styles.list}
          onEndReached={() => void loadMore()}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={
            <EmptyState
              title="No words found"
              message={search || jlpt || pos ? 'Try adjusting your search or filters.' : 'Add your first word to get started.'}
            />
          }
          ListFooterComponent={
            loadingMore ? () => <Loading label="Loading more…" /> : undefined
          }
          keyboardShouldPersistTaps="handled"
        />
      )}
    </View>
  );
}

function Chip({
  label,
  onPress,
  active,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
}) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={[
        styles.chip,
        {
          backgroundColor: active ? colors.accent : colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <Text style={[styles.chipText, { color: active ? colors.accentText : colors.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function FilterChip({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const colors = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Chip
        label={`${label}: ${value === 'All' ? 'All' : value}`}
        active={value !== 'All'}
        onPress={() => setOpen((o) => !o)}
      />
      {open ? (
        <View style={[styles.dropdown, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {options.map((opt) => (
            <Pressable
              key={opt}
              onPress={() => {
                onChange(opt);
                setOpen(false);
              }}
              style={styles.dropdownItem}
              accessibilityRole="button"
            >
              <Text style={{ color: colors.text, fontWeight: opt === value ? '700' : '400' }}>{opt}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 12 },
  title: { fontSize: 28, fontWeight: '800' },
  addBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 46,
  },
  searchInput: { flex: 1, fontSize: 15, height: '100%' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, marginTop: 12, zIndex: 10 },
  chip: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7 },
  chipText: { fontSize: 13, fontWeight: '600' },
  dropdown: {
    position: 'absolute',
    top: 38,
    left: 0,
    borderRadius: 12,
    borderWidth: 1,
    minWidth: 140,
    paddingVertical: 4,
    zIndex: 20,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  dropdownItem: { paddingHorizontal: 14, paddingVertical: 10 },
  count: { fontSize: 12, paddingHorizontal: 20, marginTop: 12, marginBottom: 4 },
  list: { paddingHorizontal: 20, paddingBottom: 24 },
});
