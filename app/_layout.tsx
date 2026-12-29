import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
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
      <SafeAreaProvider>
        <StatusBar style={colors.isDark ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen
            name="vocabulary/add"
            options={{ presentation: 'modal', headerShown: true, title: 'New Card' }}
          />
          <Stack.Screen
            name="vocabulary/[id]"
            options={{ presentation: 'card', headerShown: true, title: 'Card' }}
          />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
