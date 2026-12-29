import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/src/components/common/Button';
import { Card } from '@/src/components/common/Card';
import { Input } from '@/src/components/common/Input';
import { useDatabase } from '@/src/hooks/useDatabase';
import { deckInputSchema, type DeckInput } from '@/src/domain/services/validation';
import { createDeck } from '@/src/database/repositories/decks.repository';
import { useTheme } from '@/src/theme';
import { JLPT_LEVELS, type JlptLevel } from '@/src/types/models';
import { Pressable } from 'react-native';

const COLORS = ['#C2410C', '#2563EB', '#047857', '#7C3AED', '#BE185D', '#B45309', '#0E7490', '#4D7C0F'];

export default function CreateDeckScreen() {
  const colors = useTheme();
  const db = useDatabase();
  const [saving, setSaving] = useState(false);
  const [color, setColor] = useState<string>(COLORS[0]);

  const { control, handleSubmit, formState: { errors } } = useForm<DeckInput>({
    resolver: zodResolver(deckInputSchema),
    defaultValues: { name: '', description: '', jlptLevel: undefined, color },
  });

  const onSubmit = handleSubmit(async (values) => {
    if (!db || saving) return;
    setSaving(true);
    try {
      const deck = await createDeck(db, { ...values, color });
      router.replace(`/decks/${deck.id}`);
    } catch (e) {
      Alert.alert('Could not create deck', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setSaving(false);
    }
  });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Controller
        control={control}
        name="name"
        render={({ field: { onChange, value } }) => (
          <Input label="Deck name *" value={value} onChangeText={onChange} placeholder="JLPT N5" error={errors.name?.message} />
        )}
      />
      <Controller
        control={control}
        name="description"
        render={({ field: { onChange, value } }) => (
          <Input label="Description" value={value ?? ''} onChangeText={onChange} placeholder="What is this deck for?" multiline />
        )}
      />
      <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>JLPT LEVEL (OPTIONAL)</Text>
      <Controller
        control={control}
        name="jlptLevel"
        render={({ field: { onChange, value } }) => (
          <View style={styles.chipWrap}>
            <Pressable
              onPress={() => onChange(null)}
              style={[styles.chip, { backgroundColor: !value ? colors.accent : colors.surfaceAlt }]}
              accessibilityRole="button"
            >
              <Text style={{ color: !value ? colors.accentText : colors.text, fontWeight: '600', fontSize: 13 }}>None</Text>
            </Pressable>
            {JLPT_LEVELS.map((l) => (
              <Pressable
                key={l}
                onPress={() => onChange(l as JlptLevel)}
                style={[styles.chip, { backgroundColor: value === l ? colors.accent : colors.surfaceAlt }]}
                accessibilityRole="button"
              >
                <Text style={{ color: value === l ? colors.accentText : colors.text, fontWeight: '600', fontSize: 13 }}>{l}</Text>
              </Pressable>
            ))}
          </View>
        )}
      />
      <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>COLOR</Text>
      <View style={styles.colorRow}>
        {COLORS.map((c) => (
          <Pressable
            key={c}
            onPress={() => setColor(c)}
            accessibilityRole="button"
            accessibilityLabel={`Color ${c}`}
            style={[styles.colorDot, { backgroundColor: c, borderColor: color === c ? colors.text : 'transparent' }]}
          />
        ))}
      </View>
      <Card style={styles.hint}>
        <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
          Words are not added to the deck automatically — you can add them from the deck screen after creating it.
        </Text>
      </Card>
      <Button title={saving ? 'Creating…' : 'Create deck'} onPress={() => void onSubmit()} loading={saving} />
      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingTop: 12 },
  groupLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: 8, marginBottom: 8, marginLeft: 2 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  chip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  colorRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  colorDot: { width: 36, height: 36, borderRadius: 18, borderWidth: 3 },
  hint: { marginBottom: 16 },
});
