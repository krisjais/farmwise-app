import React, { useEffect, useState } from "react";
import "@/services/backgroundTracking";
import { ActivityIndicator, Platform, View } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AgentGuidanceProvider } from "@/components/AgentGuidanceContext";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import { COLORS } from "@/theme/tokens";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60_000,
    },
  },
});

function RootNavigator() {
  const { hydrated, onboardingDone, user, sessionToken, hydrate, setAuthSession, clearSession } =
    useAppStore();
  const segments = useSegments();
  const router = useRouter();
  const [webSessionChecked, setWebSessionChecked] = useState(Platform.OS !== "web");

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!hydrated || user || (Platform.OS === "web" ? webSessionChecked : !sessionToken)) return;
    const controller = new AbortController();
    farmwiseApi
      .me(controller.signal)
      .then((res) => {
        if (res.user) setAuthSession(res.user, sessionToken);
        else clearSession();
      })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setWebSessionChecked(true); });
    return () => controller.abort();
  }, [hydrated, sessionToken, user, webSessionChecked, setAuthSession, clearSession]);

  useEffect(() => {
    if (!hydrated || (!webSessionChecked && !user)) return;
    const top = segments[0] as string | undefined;
    if (!onboardingDone && top !== "onboarding") {
      router.replace("/onboarding");
      return;
    }
    if (onboardingDone && !user && top !== "auth" && top !== "onboarding") {
      router.replace("/auth");
      return;
    }
    if (onboardingDone && user && (top === "auth" || top === "onboarding" || !top)) {
      router.replace("/(tabs)");
    }
  }, [hydrated, onboardingDone, user, webSessionChecked, segments, router]);

  if (!hydrated || (!webSessionChecked && !user)) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.forest, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color={COLORS.gold} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.ivory } }}>
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="auth" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="soil" />
      <Stack.Screen name="scanner" />
      <Stack.Screen name="crops" />
      <Stack.Screen name="weather" />
      <Stack.Screen name="budget" />
      <Stack.Screen name="soil-centres" />
      <Stack.Screen name="activity" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <QueryClientProvider client={queryClient}>
          <AgentGuidanceProvider>
            <RootNavigator />
          </AgentGuidanceProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
