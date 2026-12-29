import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';

import { useDatabase } from '@/src/hooks/useDatabase';
import { audioService } from '@/src/services/audio.service';
import { useSettingsStore } from '@/src/stores/settings.store';
import { useTheme } from '@/src/theme';

export default function RootLayout() {
  const db = useDatabase();
  const hydrate = useSettingsStore((s) => s.hydrate);
  const colors = useTheme();

  useEffect(() => {
    void audioService.init();
  }, []);

  useEffect(() => {
    if (db) void hydrate(db);
  }, [db, hydrate]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style={colors.isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="vocabulary/add"
          options={{ presentation: 'modal', headerShown: true, title: 'Add Word' }}
        />
        <Stack.Screen
          name="vocabulary/[id]"
          options={{ presentation: 'card', headerShown: true, title: 'Word' }}
        />
        <Stack.Screen
          name="decks/create"
          options={{ presentation: 'modal', headerShown: true, title: 'New Deck' }}
        />
        <Stack.Screen
          name="decks/[id]"
          options={{ headerShown: true, title: 'Deck' }}
        />
        <Stack.Screen
          name="study/[deckId]"
          options={{ headerShown: false, presentation: 'fullScreenModal' }}
        />
        <Stack.Screen
          name="statistics"
          options={{ headerShown: true, title: 'Statistics' }}
        />
      </Stack>
    </GestureHandlerRootView>
  );
}
