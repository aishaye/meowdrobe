import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { fontAssets } from '@/theme/fonts'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { AuthRepoProvider } from '@/features/account/AuthRepoProvider'
import { AuthGate } from '@/features/auth/AuthGate'
import { IntakeProvider } from '@/features/intake/IntakeProvider'
import { OnboardingProvider, useOnboarding } from '@/features/onboarding/OnboardingProvider'
import { DataGate } from '@/data/DataGate'
import { createSupabaseAuth } from '@/data/repos/auth.supabase'
import { readStoredSession, supabase } from '@/data/supabase'
import { queryClient } from '@/data/query-client'
import { createPersistOptions } from '@/data/persist'
import { TourHost } from '@/features/tour/TourHost'
import { ToastProvider } from '@/ui/Toast'

const authRepo = createSupabaseAuth(supabase)
// Один persister на процесс: в рендере каждый рендер RootLayout создавал бы новый.
const persistOptions = createPersistOptions()

SplashScreen.preventAutoHideAsync().catch(() => {})

function RootStack() {
  const { needsOnboarding } = useOnboarding()
  if (needsOnboarding === null) return null
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={needsOnboarding}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={!needsOnboarding}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" options={{ presentation: 'formSheet', headerShown: true, title: 'Settings' }} />
        <Stack.Screen name="intake/choose" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.5, 1], sheetGrabberVisible: true }} />
        <Stack.Screen name="intake/review" options={{ presentation: 'formSheet', sheetAllowedDetents: [1], gestureEnabled: false, headerShown: true, title: 'Check the details' }} />
        <Stack.Screen name="item/move" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.5, 1], sheetGrabberVisible: true }} />
        <Stack.Screen name="cat" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.6, 1], sheetGrabberVisible: true }} />
        <Stack.Screen name="help/[slug]" />
        <Stack.Screen name="starter-wardrobe" options={{ presentation: 'modal' }} />
        <Stack.Screen name="suitcase" />
        <Stack.Screen name="weather-city" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.7, 1], sheetGrabberVisible: true }} />
      </Stack.Protected>
    </Stack>
  )
}

export default function RootLayout() {
  const [loaded, error] = useFonts(fontAssets)
  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync()
  }, [loaded, error])
  if (!loaded && !error) return null
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
            <ToastProvider>
              <AuthRepoProvider repo={authRepo}>
                <AuthProvider client={supabase} readStoredSession={readStoredSession}>
                  <AuthGate>
                    <DataGate>
                      <OnboardingProvider>
                        <TourHost>
                          <IntakeProvider>
                            <StatusBar style="dark" />
                            <RootStack />
                          </IntakeProvider>
                        </TourHost>
                      </OnboardingProvider>
                    </DataGate>
                  </AuthGate>
                </AuthProvider>
              </AuthRepoProvider>
            </ToastProvider>
          </PersistQueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
