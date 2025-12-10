import { useIsFocused } from "@react-navigation/native";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Alert, Platform, View } from "react-native";
import { Button, Divider, Surface, Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

// Basic config to make sure notifications show up even when app is open
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Using this hook to check if the screen is currently visible.
  const isFocused = useIsFocused();

  // Changed this to useState (instead of useRef) because we need the useEffect
  // to re-run automatically when the loading finishes.
  const [isWebViewLoaded, setIsWebViewLoaded] = useState(false);
  const [hasNotified, setHasNotified] = useState(false);

  // --- NOTIFICATION LIGIC ---
  const lastNotificationResponse = Notifications.useLastNotificationResponse();

  // Handle cold starts (when app is closed)
  useEffect(() => {
    if (
      lastNotificationResponse &&
      lastNotificationResponse.actionIdentifier ===
        Notifications.DEFAULT_ACTION_IDENTIFIER
    ) {
      const data = lastNotificationResponse.notification.request.content.data;
      if (data?.url) {
        router.push(data.url as any);
      }
    }
  }, [lastNotificationResponse, router]);

  // Handle notifications when app is already running
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data;
        if (data?.url) {
          router.push(data.url as any);
        }
      }
    );
    return () => subscription.remove();
  }, [router]);

  // Setup permissions on mount
  useEffect(() => {
    (async () => {
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("default", {
          name: "default",
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: "#FF231F7C",
        });
      }
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== "granted") {
        console.log("Permission not granted");
      }
    })();
  }, []);

  // --- WEBVIEW LOAD HANDLER ---

  // Simple handler to just update state when the webview is done
  const handleWebViewLoad = () => {
    setIsWebViewLoaded(true);
  };

  // This is the fix for the Android vs iOS difference.
  // We wait until the page is loaded AND the user is actually looking at the screen (isFocused).
  // This prevents the notification from popping up while the user is watching a video.
  useEffect(() => {
    const sendAlert = async () => {
      // Check if loaded, currently focused, and hasn't sent the alert yet
      if (isWebViewLoaded && isFocused && !hasNotified) {
        // Mark true so we don't spam notifications if the user switches tabs back and forth
        setHasNotified(true);

        await Notifications.scheduleNotificationAsync({
          content: {
            title: "🌐 Ready to Browse",
            body: "The House of Edtech portal has finished loading.",
            sound: true,
            data: { url: "/video" },
          },
          trigger: null,
        });
      }
    };

    sendAlert();
  }, [isWebViewLoaded, isFocused, hasNotified]);

  // --- MANUAL SCHEDULE BUTTONS ---
  const scheduleNotification = async (
    seconds: number,
    type: "order" | "promo"
  ) => {
    const title = type === "order" ? "📦 Order Update" : "🎉 Special Offer";
    const body =
      type === "order"
        ? "Your package has been shipped!"
        : "You've unlocked a 50% discount.";

    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true, data: { url: "/video" } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
        repeats: false,
      },
    });
    Alert.alert("Scheduled", `Notification arriving in ${seconds} seconds.`);
  };

  return (
    <View style={{ paddingTop: insets.top - 10 }} className="flex-1 bg-white">
      <StatusBar style="dark" />
      <View className="px-5 py-4 bg-white flex-row items-center justify-between">
        <View className="flex-1">
          <Text variant="titleMedium" className="font-bold text-gray-900">
            House of Edtech
          </Text>
          <Text variant="bodySmall" className="text-gray-500">
            BROWSER PORTAL
          </Text>
        </View>
      </View>
      <Divider />

      <View className="flex-1 overflow-hidden bg-gray-50">
        <WebView
          source={{ uri: "https://houseofedtech.in/" }}
          className="flex-1"
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={true}
          // Just updating state here, letting the useEffect handle the actual notification logic
          onLoadEnd={handleWebViewLoad}
        />
      </View>

      <Surface
        elevation={4}
        className="bg-white pt-6 pb-2 rounded-t-3xl shadow-xl"
      >
        <View className="px-6 mb-6">
          <Text
            variant="labelSmall"
            className="text-gray-500 font-bold mb-3 uppercase tracking-wider"
          >
            Local Notifications
          </Text>
          <View className="flex-row gap-4">
            <View className="flex-1">
              <Button
                mode="outlined"
                onPress={() => scheduleNotification(2, "order")}
                icon="package-variant-closed"
                className="rounded-xl border-gray-200 w-full"
                contentStyle={{ height: 50 }}
                textColor="#1F2937"
              >
                2s Alert
              </Button>
            </View>
            <View className="flex-1">
              <Button
                mode="contained"
                onPress={() => scheduleNotification(5, "promo")}
                icon="fire"
                className="rounded-xl bg-gray-900 w-full"
                contentStyle={{ height: 50 }}
              >
                5s Alert
              </Button>
            </View>
          </View>
        </View>

        <View className="px-6 mb-6">
          <Text
            variant="labelSmall"
            className="text-gray-500 font-bold mb-3 uppercase tracking-wider"
          >
            Navigation
          </Text>
          <Button
            mode="contained"
            onPress={() => router.push("/video")}
            icon="television-play"
            contentStyle={{ flexDirection: "row-reverse", height: 56 }}
            className="rounded-2xl bg-blue-600 shadow-blue-200"
            labelStyle={{ fontSize: 16, fontWeight: "bold" }}
          >
            Watch Live Stream
          </Button>
        </View>
      </Surface>
    </View>
  );
}
