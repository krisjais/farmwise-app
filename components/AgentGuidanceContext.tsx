import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import { Alert, Pressable, StyleSheet, Text, View, type LayoutRectangle } from "react-native";
import { useRouter } from "expo-router";
import * as Speech from "expo-speech";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowDown, ArrowUp, Sparkles, Square, Volume2, X } from "lucide-react-native";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import type { AgentAction, AgentInteractionMode } from "@/types/api";

export type VoiceAgentState = "idle" | "listening" | "processing" | "responding" | "executing";
type ViewHandle = ComponentRef<typeof View>;

interface HighlightState {
  targetId: string;
  screenId: string;
  instruction: string;
  arrowDirection?: "up" | "down" | "left" | "right";
}

interface PrefillRequest {
  formId: string;
  values: Record<string, unknown>;
  stamp: number;
}

interface AgentGuidanceContextValue {
  interactionMode: AgentInteractionMode;
  setInteractionMode: (mode: AgentInteractionMode) => void;
  voiceState: VoiceAgentState;
  setVoiceState: React.Dispatch<React.SetStateAction<VoiceAgentState>>;
  activeHighlight: HighlightState | null;
  lastActionFeedback: string | null;
  prefillRequest: PrefillRequest | null;
  clearPrefill: () => void;
  registerTarget: (id: string, node: ViewHandle | null) => void;
  executeAgentActions: (actions: AgentAction[], activeFieldId?: string | null) => Promise<void>;
  stopGuidance: () => void;
}

const AgentGuidanceContext = createContext<AgentGuidanceContextValue | null>(null);

const MOBILE_SCREEN_ROUTES: Record<string, string> = {
  dashboard: "/(tabs)",
  farm: "/(tabs)/farm",
  soil: "/soil",
  soil_report: "/scanner",
  soil_centres: "/soil-centres",
  compare: "/crops",
  budget: "/budget",
  rentals: "/(tabs)/equipment",
  bookings: "/(tabs)/equipment?view=bookings",
  tracking: "/(tabs)/equipment?view=bookings",
  owner: "/(tabs)/equipment",
  weather: "/weather",
};

export function AgentGuidanceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { setLocale } = useAppStore();

  const [interactionMode, setInteractionMode] = useState<AgentInteractionMode>("agent");
  const [voiceState, setVoiceState] = useState<VoiceAgentState>("idle");
  const [activeHighlight, setActiveHighlight] = useState<HighlightState | null>(null);
  const [spotRect, setSpotRect] = useState<LayoutRectangle | null>(null);
  const [lastActionFeedback, setLastActionFeedback] = useState<string | null>(null);
  const [prefillRequest, setPrefillRequest] = useState<PrefillRequest | null>(null);

  const targetsRef = useRef<Map<string, ViewHandle>>(new Map());
  const cancelledRef = useRef(false);

  const registerTarget = useCallback((id: string, node: ViewHandle | null) => {
    if (node) targetsRef.current.set(id, node);
    else targetsRef.current.delete(id);
  }, []);

  const stopGuidance = useCallback(() => {
    cancelledRef.current = true;
    Speech.stop();
    setActiveHighlight(null);
    setSpotRect(null);
    setVoiceState("idle");
    setLastActionFeedback(null);
  }, []);

  useEffect(() => {
    if (!activeHighlight) {
      setSpotRect(null);
      return;
    }
    let alive = true;
    let tries = 0;

    const measureTarget = () => {
      if (!alive) return;
      const node = targetsRef.current.get(activeHighlight.targetId);
      if (node && typeof node.measureInWindow === "function") {
        node.measureInWindow((x, y, width, height) => {
          if (alive && width > 0 && height > 0) {
            setSpotRect({ x, y, width, height });
          }
        });
        return;
      }
      if (tries < 12) {
        tries += 1;
        setTimeout(measureTarget, 220);
      }
    };
    measureTarget();

    return () => {
      alive = false;
    };
  }, [activeHighlight]);

  const executeAgentActions = useCallback(
    async (actions: AgentAction[], fieldOverride?: string | null) => {
      if (!Array.isArray(actions) || actions.length === 0) return;
      cancelledRef.current = false;
      setVoiceState("executing");

      for (const action of actions) {
        if (cancelledRef.current) break;

        if (action.type === "NAVIGATE" && action.screenId && MOBILE_SCREEN_ROUTES[action.screenId]) {
          const targetRoute = MOBILE_SCREEN_ROUTES[action.screenId];
          setLastActionFeedback(`Opened ${action.screenId.replace("_", " ")}`);
          if (action.screenId === "bookings" || action.screenId === "tracking") {
            router.push({ pathname: "/(tabs)/equipment", params: { view: "bookings" } });
          } else {
            router.push(targetRoute as any);
          }
        } else if (action.type === "APPLY_RENTAL_FILTER") {
          setLastActionFeedback(
            `Filtered ${action.category ?? "equipment"} within ${action.radiusKm ?? "10"} km`
          );
          router.push({
            pathname: "/(tabs)/equipment",
            params: {
              category: action.category ?? "all",
              radiusKm: action.radiusKm ?? "10",
              transportMode: action.transportMode ?? "",
              view: action.view ?? "list",
            },
          });
        } else if (action.type === "OPEN_TRACKING" && action.bookingId) {
          setLastActionFeedback("Opened live equipment tracking");
          router.push({
            pathname: "/tracking/[id]",
            params: { id: action.bookingId, leg: action.leg ?? "delivery" },
          });
        } else if (action.type === "OPEN_REPORT") {
          setLastActionFeedback("Opened soil report scanner");
          router.push("/scanner");
        } else if (action.type === "CHANGE_LANGUAGE" && action.locale) {
          await setLocale(action.locale);
          await farmwiseApi.updatePreferences(action.locale).catch(() => {});
          setLastActionFeedback(
            action.locale === "hi-IN" ? "भाषा: हिन्दी" : action.locale === "mr-IN" ? "भाषा: मराठी" : "Language: English"
          );
        } else if (action.type === "OPEN_FARM_SELECTOR") {
          setLastActionFeedback("Opened farm manager");
          router.push("/(tabs)/farm");
        } else if (action.type === "OPEN_MODAL" && action.modalId === "farm_location" && fieldOverride) {
          router.push({ pathname: "/farm-location", params: { fieldId: fieldOverride } });
        } else if (action.type === "PREFILL_FORM" && action.formId && action.values) {
          setPrefillRequest({ formId: action.formId, values: action.values, stamp: Date.now() });
          setLastActionFeedback("Prefilled draft fields — please review before saving");
        } else if (action.type === "HIGHLIGHT_COMPONENT" && action.targetId && action.screenId) {
          setActiveHighlight({
            targetId: action.targetId,
            screenId: action.screenId,
            instruction: action.instruction ?? "Review highlighted section.",
            arrowDirection: action.arrowDirection,
          });
        } else if (action.type === "REQUEST_CONFIRMATION" && action.summary) {
          const target = MOBILE_SCREEN_ROUTES[action.targetScreenId ?? "dashboard"] ?? "/(tabs)";
          Alert.alert("Farmer Confirmation Required", action.summary, [
            { text: "Cancel", style: "cancel" },
            { text: "Review & Proceed", onPress: () => router.push(target as any) },
          ]);
        } else if (action.type === "SPEAK_RESPONSE" && action.text) {
          setVoiceState("responding");
          Speech.stop();
          const lang = /[\u0900-\u097F]/.test(action.text) ? action.locale ?? "hi-IN" : action.locale ?? "en-IN";
          Speech.speak(action.text, {
            language: lang,
            onDone: () => setVoiceState("idle"),
            onError: () => setVoiceState("idle"),
          });
        }
      }

      if (!cancelledRef.current) {
        setTimeout(() => {
          setVoiceState((prev) => (prev === "executing" ? "idle" : prev));
        }, 500);
      }
    },
    [router, setLocale]
  );

  return (
    <AgentGuidanceContext.Provider
      value={{
        interactionMode,
        setInteractionMode,
        voiceState,
        setVoiceState,
        activeHighlight,
        lastActionFeedback,
        prefillRequest,
        clearPrefill: () => setPrefillRequest(null),
        registerTarget,
        executeAgentActions,
        stopGuidance,
      }}
    >
      {children}

      {activeHighlight && (
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          {spotRect && (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: Math.max(4, spotRect.x - 4),
                top: Math.max(4, spotRect.y - 4),
                width: spotRect.width + 8,
                height: spotRect.height + 8,
                borderRadius: 16,
                borderWidth: 2.5,
                borderColor: "#57B809",
                backgroundColor: "rgba(87, 184, 9, 0.06)",
              }}
            />
          )}

          <View
            pointerEvents="box-none"
            style={[styles.bannerWrap, { top: Math.max(insets.top + 56, 68) }]}
          >
            <View style={styles.bannerCard}>
              <View style={styles.iconCircle}>
                {activeHighlight.arrowDirection === "up" ? (
                  <ArrowUp size={16} color="#3E8805" />
                ) : (
                  <ArrowDown size={16} color="#3E8805" />
                )}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={styles.eyebrowRow}>
                  <Sparkles size={12} color="#57B809" />
                  <Text style={styles.eyebrow}>MOTI AGENT GUIDE</Text>
                </View>
                <Text style={styles.instruction}>{activeHighlight.instruction}</Text>
              </View>
              <Pressable
                accessibilityLabel="Speak guidance"
                onPress={() => Speech.speak(activeHighlight.instruction, { language: "hi-IN" })}
                style={styles.speakBtn}
              >
                <Volume2 size={15} color="#007A6E" />
              </Pressable>
              <Pressable accessibilityLabel="Stop guidance" onPress={stopGuidance} style={styles.stopBtn}>
                <Square size={12} color="#9D2020" />
                <Text style={styles.stopText}>Stop</Text>
              </Pressable>
              <Pressable accessibilityLabel="Dismiss guidance" onPress={() => setActiveHighlight(null)} style={styles.closeBtn}>
                <X size={16} color="#5C728A" />
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </AgentGuidanceContext.Provider>
  );
}

export function GuidanceTarget({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  const { registerTarget } = useAgentGuidance();
  const ref = useRef<ViewHandle | null>(null);

  useEffect(() => {
    registerTarget(id, ref.current);
    return () => registerTarget(id, null);
  }, [id, registerTarget]);

  return (
    <View ref={ref} collapsable={false}>
      {children}
    </View>
  );
}

export function useAgentGuidance() {
  const ctx = useContext(AgentGuidanceContext);
  if (!ctx) {
    throw new Error("useAgentGuidance must be used inside AgentGuidanceProvider");
  }
  return ctx;
}

const styles = StyleSheet.create({
  bannerWrap: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 90,
  },
  bannerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#C7EE94",
    padding: 12,
    shadowColor: "#062756",
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  iconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#ECFAD9",
    justifyContent: "center",
    alignItems: "center",
  },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  eyebrow: { fontSize: 10, fontWeight: "800", color: "#007A6E", letterSpacing: 0.5 },
  instruction: { fontSize: 12, fontWeight: "600", color: "#062756", lineHeight: 17 },
  speakBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#E0F2EF",
    justifyContent: "center",
    alignItems: "center",
  },
  stopBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 32,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: "#FEE2E2",
  },
  stopText: { fontSize: 11, fontWeight: "700", color: "#9D2020" },
  closeBtn: { padding: 4 },
});
