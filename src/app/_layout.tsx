import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { WorkspaceProvider } from "@/data/workspace";
import { useColorScheme } from "react-native";

import { DailyConfettiOverlay } from "@/components/daily-confetti-overlay";

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <WorkspaceProvider>
        <>
          <Stack>
            <Stack.Screen name="settings" options={{ headerShown: false }} />
            <Stack.Screen name="spark" options={{ title: "Spark", headerShown: false }} />
            <Stack.Screen name="index" options={{ title: "Threads", headerShown: false }} />
            <Stack.Screen
              name="create"
              options={{ title: "New thread", presentation: "modal" }}
            />
            <Stack.Screen name="thread/[id]" options={{ title: "Thread", headerShown: false }} />
            <Stack.Screen name="session" options={{ title: "Record session", headerShown: false }} />
          </Stack>
          <DailyConfettiOverlay />
        </>
      </WorkspaceProvider>
    </ThemeProvider>
  );
}
