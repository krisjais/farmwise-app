import React from "react";
import { View } from "react-native";
import { Tabs } from "expo-router";
import { Home, MapPin, MessageSquareText, Tractor, User } from "lucide-react-native";
import { COLORS } from "@/theme/tokens";
import { TRANSLATIONS } from "@/i18n/translations";
import { useAppStore } from "@/stores/useAppStore";

export default function TabsLayout() {
  const locale = useAppStore((s) => s.locale);
  const t = TRANSLATIONS[locale].tabs;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.forest,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          display: "none",
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t.home,
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="farm"
        options={{
          title: t.myFarm,
          tabBarIcon: ({ color, size }) => <MapPin size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="moti"
        options={{
          title: t.moti,
          tabBarIcon: ({ focused }) => (
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                backgroundColor: focused ? COLORS.forest : COLORS.olive,
                justifyContent: "center",
                alignItems: "center",
                marginTop: -14,
                borderWidth: 3,
                borderColor: COLORS.white,
              }}
            >
              <MessageSquareText size={22} color={COLORS.white} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="equipment"
        options={{
          title: t.equipment,
          tabBarIcon: ({ color, size }) => <Tractor size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t.profile,
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
