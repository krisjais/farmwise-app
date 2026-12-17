import React, { useRef, useState } from "react";
import {
  Dimensions,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Animated, { useAnimatedStyle, useReducedMotion, withSpring } from "react-native-reanimated";
import { COLORS, RADII } from "@/theme/tokens";
import { TRANSLATIONS } from "@/i18n/translations";
import { useAppStore } from "@/stores/useAppStore";
import type { LocaleCode } from "@/types/api";

const SLIDE_IMAGES = [
  require("../assets/images/chapter2-soil.jpg"),
  require("../assets/images/crop-soybean.jpg"),
  require("../assets/images/chapter8-sunrise.jpg"),
];

const SCREEN_W = Dimensions.get("window").width;
const CARD_W = Math.min(SCREEN_W - 40, 480);

function AnimatedDot({ active }: { active: boolean }) {
  const reduced = useReducedMotion();
  const animStyle = useAnimatedStyle(() => ({
    width: reduced ? (active ? 26 : 8) : withSpring(active ? 26 : 8, { damping: 18, stiffness: 180 }),
    backgroundColor: active ? COLORS.forest : COLORS.border,
  }));
  return <Animated.View style={[styles.dot, animStyle]} />;
}

export default function OnboardingScreen() {
  const router = useRouter();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const { locale, setLocale, completeOnboarding } = useAppStore();
  const [step, setStep] = useState(0);
  const t = TRANSLATIONS[locale].onboarding;

  const finish = async () => {
    await completeOnboarding();
    router.replace("/auth");
  };

  const goToStep = (nextIdx: number) => {
    setStep(nextIdx);
    scrollRef.current?.scrollTo({ x: nextIdx * CARD_W, animated: true });
  };

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / CARD_W);
    if (idx >= 0 && idx <= 2 && idx !== step) {
      setStep(idx);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topRow}>
        <Image source={require("../assets/images/farmwise-logo.png")} style={styles.logo} resizeMode="contain" />
        <Pressable onPress={finish} style={styles.skipBtn}>
          <Text style={styles.skipText}>{t.skip}</Text>
        </Pressable>
      </View>

      {/* Language Selector */}
      <View style={styles.langRow}>
        {(
          [
            { code: "en-IN", label: "English" },
            { code: "hi-IN", label: "हिन्दी" },
            { code: "mr-IN", label: "मराठी" },
          ] as Array<{ code: LocaleCode; label: string }>
        ).map((item) => {
          const active = locale === item.code;
          return (
            <Pressable
              key={item.code}
              onPress={() => setLocale(item.code)}
              style={[styles.langPill, active && styles.langPillActive]}
            >
              <Text style={[styles.langText, active && styles.langTextActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Smooth Horizontal Paged Carousel */}
      <View style={{ width: CARD_W, alignSelf: "center" }}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onMomentumEnd}
          decelerationRate="fast"
          snapToInterval={CARD_W}
          snapToAlignment="center"
        >
          {t.slides.map((slide, idx) => (
            <View key={idx} style={[styles.card, { width: CARD_W }]}>
              <Image source={SLIDE_IMAGES[idx]} style={styles.heroImg} resizeMode="cover" />
              <View style={styles.cardBody}>
                <Text style={styles.stepLabel}>0{idx + 1} / 03</Text>
                <Text style={styles.title}>{slide.title}</Text>
                <Text style={styles.subtitle}>{slide.subtitle}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      </View>

      <View style={styles.footer}>
        <View style={styles.dots}>
          {[0, 1, 2].map((i) => (
            <AnimatedDot key={i} active={step === i} />
          ))}
        </View>

        <Pressable
          onPress={() => {
            if (step < 2) goToStep(step + 1);
            else finish();
          }}
          style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] }]}
        >
          <Text style={styles.primaryBtnText}>{step < 2 ? t.next : t.getStarted}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ivory, padding: 20, justifyContent: "space-between" },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  logo: { width: 120, height: 36 },
  skipBtn: { padding: 8 },
  skipText: { color: COLORS.textSecondary, fontWeight: "600", fontSize: 14 },
  langRow: { flexDirection: "row", gap: 8, justifyContent: "center" },
  langPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.full,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  langPillActive: { backgroundColor: COLORS.forest, borderColor: COLORS.forest },
  langText: { fontSize: 13, fontWeight: "600", color: COLORS.textPrimary },
  langTextActive: { color: COLORS.white },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  heroImg: { width: "100%", height: 250 },
  cardBody: { padding: 22, gap: 8 },
  stepLabel: { fontSize: 12, fontWeight: "700", color: COLORS.earth },
  title: { fontSize: 23, fontWeight: "700", color: COLORS.textPrimary },
  subtitle: { fontSize: 14, lineHeight: 21, color: COLORS.textSecondary },
  footer: { gap: 16 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 8 },
  dot: { height: 8, borderRadius: 4 },
  primaryBtn: {
    backgroundColor: COLORS.forest,
    borderRadius: RADII.md,
    paddingVertical: 16,
    alignItems: "center",
  },
  primaryBtnText: { color: COLORS.white, fontSize: 16, fontWeight: "700" },
});
