import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Speech from "expo-speech";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw, Send, Volume2, VolumeX, Mic, MicOff, Sparkles, Square } from "lucide-react-native";
import { TRANSLATIONS } from "@/i18n/translations";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import { MotiMascot } from "@/components/MotiMascot";
import { MobileAppHeader } from "@/components/MobileAppHeader";
import { useAgentGuidance } from "@/components/AgentGuidanceContext";
import type { AgentAction, AssistantTurnResponse, FieldSummary } from "@/types/api";

interface MessageItem {
  id: string;
  role: "user" | "assistant";
  text: string;
  providerMode?: "gemini" | "rule_based";
  citations?: { sourceId: string; label: string; sourceName: string }[];
  action?: AssistantTurnResponse["action"];
  agentActions?: AgentAction[];
}

const SUGGESTED_QUESTIONS = [
  "Aaj baarish hogi?",
  "Mere khet ke liye kaunsi fasal achhi hai?",
  "Meri mitti ka pH kya hai?",
  "Mere aas-paas tractor ya pump mil sakta hai?",
];

const AGENT_SUGGESTIONS = [
  "Mujhe mitti test karwani hai",
  "Mere khet ke 10 km andar tractor dikhao",
  "Soybean aur cotton ka compare karo",
  "Hindi mein badlo",
];

type WebSpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export default function MotiScreen() {
  const { reportId } = useLocalSearchParams<{ reportId?: string }>();
  const { user, activeFieldId } = useAppStore();
  const fieldsQuery = useQuery({
    queryKey: ["fields", user?.id],
    enabled: Boolean(user),
    queryFn: ({ signal }) => farmwiseApi.getFields(signal).then((r) => r.fields),
  });
  const activeField = fieldsQuery.data?.find((f) => f.id === activeFieldId) ?? fieldsQuery.data?.[0];
  return <MotiConversation key={[user?.id, activeField?.id, reportId].join("|")} activeField={activeField} reportId={reportId} />;
}

function MotiConversation({ activeField, reportId }: { activeField?: FieldSummary; reportId?: string }) {
  const router = useRouter();
  const { locale } = useAppStore();
  const t = TRANSLATIONS[locale].moti;
  const {
    interactionMode,
    setInteractionMode,
    voiceState,
    setVoiceState,
    executeAgentActions,
    stopGuidance,
  } = useAgentGuidance();

  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const nextLocalMessage = useRef(0);
  const recognitionRef = useRef<WebSpeechRecognition | null>(null);
  const targetFieldId = activeField?.id ?? null;

  useEffect(() => {
    if (!targetFieldId) return;
    const controller = new AbortController();
    farmwiseApi
      .getConversations(targetFieldId, controller.signal)
      .then((res) => {
        if (res.conversation && Array.isArray(res.conversation.messages)) {
          setConversationId(res.conversation.id);
          setMessages(res.conversation.messages as MessageItem[]);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [targetFieldId]);

  const sendMessage = async (textOverride?: string) => {
    const q = (textOverride ?? input).trim();
    if (!q || !targetFieldId || sending) return;
    setErrorMsg(null);
    setVoiceNote(null);
    setInput("");
    const userMsg: MessageItem = { id: `local-u-${nextLocalMessage.current++}`, role: "user", text: q };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);
    if (interactionMode === "agent") {
      setVoiceState("processing");
    }

    try {
      const res = await farmwiseApi.askMoti({
        message: q,
        language: locale,
        fieldId: targetFieldId,
        reportId: reportId || undefined,
        conversationId,
        interactionMode,
      });
      setConversationId(res.conversationId);
      const actions = Array.isArray(res.turn.agentActions) ? res.turn.agentActions : [];
      setMessages((prev) => [
        ...prev,
        {
          id: `local-a-${nextLocalMessage.current++}`,
          role: "assistant",
          text: res.turn.text,
          providerMode: res.turn.providerMode,
          citations: res.turn.citations,
          action: res.turn.action,
          agentActions: actions,
        },
      ]);
      if (interactionMode === "agent" && actions.length > 0) {
        await executeAgentActions(actions, targetFieldId);
      } else {
        setVoiceState("idle");
      }
    } catch (err) {
      setVoiceState("idle");
      setErrorMsg(err instanceof Error ? err.message : "MOTI is temporarily unavailable.");
    } finally {
      setSending(false);
    }
  };

  const togglePushToTalk = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      setVoiceState("idle");
      return;
    }

    if (Platform.OS === "web" && typeof window !== "undefined") {
      const w = window as unknown as {
        SpeechRecognition?: new () => WebSpeechRecognition;
        webkitSpeechRecognition?: new () => WebSpeechRecognition;
      };
      const SpeechRec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.lang = locale;
        rec.continuous = false;
        rec.interimResults = false;
        rec.onresult = (evt) => {
          const transcript = evt.results?.[0]?.[0]?.transcript?.trim();
          setListening(false);
          if (transcript) {
            if (interactionMode === "agent") {
              void sendMessage(transcript);
            } else {
              setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
              setVoiceState("idle");
            }
          } else {
            setVoiceState("idle");
          }
        };
        rec.onerror = (evt) => {
          setListening(false);
          setVoiceState("idle");
          setVoiceNote(
            evt.error === "not-allowed"
              ? "Microphone permission denied. Use text commands below."
              : "Could not hear clearly. Please type or tap mic again."
          );
        };
        rec.onend = () => {
          setListening(false);
          setVoiceState((prev) => (prev === "listening" ? "idle" : prev));
        };
        recognitionRef.current = rec;
        setVoiceNote(null);
        setListening(true);
        setVoiceState("listening");
        rec.start();
        return;
      }
    }

    setVoiceNote(
      "Voice recognition requires Chrome/Web Speech or a dev-client build. On Expo Go you can type any Hinglish, Hindi, or Marathi command below and MOTI will still speak responses aloud."
    );
  };

  function openRentalAction(href: string) {
    const [path, query] = href.split("?");
    const search = new URLSearchParams(query);
    const trackingId = /^\/bookings\/([^/]+)\/track$/.exec(path)?.[1];
    if (trackingId) {
      router.push({ pathname: "/tracking/[id]", params: { id: trackingId, leg: search.get("leg") === "collection" ? "collection" : "delivery" } });
      return;
    }
    router.push({
      pathname: "/(tabs)/equipment",
      params: {
        view: path === "/bookings" ? "bookings" : "list",
        category: search.get("category") ?? "all",
        radiusKm: search.get("radiusKm") ?? "",
        startDate: search.get("startDate") ?? "",
        endDate: search.get("endDate") ?? "",
        transportMode: search.get("transportMode") ?? "",
        planId: "",
        replaceLineId: "",
      },
    });
  }

  const toggleSpeak = (msg: MessageItem) => {
    if (speakingId === msg.id) {
      Speech.stop();
      setSpeakingId(null);
      return;
    }
    Speech.stop();
    setSpeakingId(msg.id);
    const spokenLang = /[\u0900-\u097F]/.test(msg.text) ? "hi-IN" : locale;
    Speech.speak(msg.text, {
      language: spokenLang,
      onDone: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  return (
    <View style={styles.container}>
      <MobileAppHeader />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={80}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <MotiMascot active={sending} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{t.title}</Text>
              <Text style={styles.sub} numberOfLines={1}>
                {activeField
                  ? `Active: ${activeField.name} (${activeField.village?.nameEn ?? activeField.villageCode})`
                  : "Select a farm in My Farm"}
                {reportId ? " · Soil Report Attached" : ""}
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => {
              stopGuidance();
              setMessages([]);
              setConversationId(undefined);
            }}
            accessibilityLabel="Start new conversation"
            style={styles.resetBtn}
          >
            <RotateCcw size={18} color="#062756" />
          </Pressable>
        </View>

        <View style={styles.modeRow}>
          <View style={styles.modePill}>
            <Pressable
              onPress={() => setInteractionMode("assistant")}
              style={[styles.modeTab, interactionMode === "assistant" && styles.modeTabActive]}
            >
              <Text style={[styles.modeTabText, interactionMode === "assistant" && styles.modeTabTextActive]}>
                Assistant
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setInteractionMode("agent")}
              style={[styles.modeTab, interactionMode === "agent" && styles.modeTabActiveAgent]}
            >
              <Sparkles size={13} color={interactionMode === "agent" ? "#FFFFFF" : "#007A6E"} />
              <Text style={[styles.modeTabText, interactionMode === "agent" && styles.modeTabTextActive]}>
                Agent Mode
              </Text>
            </Pressable>
          </View>
          {voiceState !== "idle" && (
            <Pressable onPress={stopGuidance} style={styles.stateStopPill}>
              <Square size={12} color="#B91C1C" />
              <Text style={styles.stateStopText}>{voiceState.toUpperCase()} · Stop</Text>
            </Pressable>
          )}
        </View>

        {voiceNote && (
          <View style={styles.voiceNoteBar}>
            <Text style={styles.voiceNoteText}>{voiceNote}</Text>
          </View>
        )}

        <ScrollView contentContainerStyle={styles.chatScroll} keyboardShouldPersistTaps="handled">
          {messages.length === 0 && (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>
                {interactionMode === "agent"
                  ? "Agent Mode ready: ask MOTI to open soil testing labs, find 10 km tractors, switch language, or guide your screens."
                  : t.ruleBasedNote}
              </Text>
              <View style={styles.chipWrap}>
                {(interactionMode === "agent" ? AGENT_SUGGESTIONS : SUGGESTED_QUESTIONS).map((q) => (
                  <Pressable key={q} onPress={() => sendMessage(q)} style={styles.chip}>
                    <Text style={styles.chipText}>{q}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {messages.map((m) => {
            const isUser = m.role === "user";
            return (
              <View key={m.id} style={[styles.bubble, isUser ? styles.userBubble : styles.botBubble]}>
                <Text style={[styles.bubbleText, isUser && { color: "#FFFFFF" }]}>{m.text}</Text>
                {m.action && (
                  <Pressable
                    accessibilityRole="link"
                    onPress={() => {
                      if (/^\/(rentals|bookings)(\?|\/|$)/.test(m.action!.href)) openRentalAction(m.action!.href);
                      else if (m.action!.href.startsWith("/compare")) router.push("/crops");
                      else if (m.action!.href.startsWith("/budget")) router.push("/budget");
                      else if (m.action!.href.startsWith("/dashboard#hourly-forecast")) router.push("/weather");
                      else if (m.action!.href.includes("soil")) router.push("/soil");
                      else router.push("/(tabs)/farm");
                    }}
                    style={styles.chip}
                  >
                    <Text style={{ color: "#007A6E", fontWeight: "700" }}>{m.action.label}</Text>
                  </Pressable>
                )}
                {!isUser && (
                  <View style={styles.botFooter}>
                    <Text style={styles.modeText}>
                      {m.providerMode === "gemini" ? "Gemini Grounded" : "Rule-based Verified"}
                    </Text>
                    <Pressable onPress={() => toggleSpeak(m)} style={styles.speakBtn}>
                      {speakingId === m.id ? (
                        <VolumeX size={16} color="#DC2626" />
                      ) : (
                        <Volume2 size={16} color="#007A6E" />
                      )}
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })}

          {sending && (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color="#007A6E" />
              <Text style={styles.loadingText}>Checking farm records...</Text>
            </View>
          )}

          {errorMsg && <Text style={styles.error}>{errorMsg}</Text>}
        </ScrollView>

        <View style={styles.inputRow}>
          <Pressable
            onPress={togglePushToTalk}
            accessibilityLabel="Push to talk voice command"
            style={[styles.micBtn, listening && styles.micBtnActive]}
          >
            {listening ? <MicOff size={18} color="#FFFFFF" /> : <Mic size={18} color="#007A6E" />}
          </Pressable>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={interactionMode === "agent" ? "Command MOTI (Hindi, Marathi, Hinglish)..." : t.placeholder}
            placeholderTextColor="#5C728A"
            style={styles.input}
            multiline
          />
          <Pressable
            onPress={() => sendMessage()}
            disabled={!input.trim() || !targetFieldId || sending}
            style={[styles.sendBtn, (!input.trim() || !targetFieldId) && { opacity: 0.5 }]}
          >
            <Send size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8F6" },
  header: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#DCE7E1",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  title: { fontSize: 16, fontWeight: "700", color: "#062756" },
  sub: { fontSize: 12, color: "#007A6E" },
  resetBtn: { padding: 8 },
  chatScroll: { padding: 14, gap: 12, flexGrow: 1 },
  emptyBox: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: "#DCE7E1" },
  emptyTitle: { fontSize: 13, color: "#334E68" },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { backgroundColor: "#ECFAD9", borderWidth: 1, borderColor: "#C7EE94", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  chipText: { fontSize: 12, fontWeight: "700", color: "#062756" },
  bubble: { maxWidth: "86%", borderRadius: 16, padding: 14, gap: 6 },
  userBubble: { alignSelf: "flex-end", backgroundColor: "#062756" },
  botBubble: { alignSelf: "flex-start", backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DCE7E1" },
  bubbleText: { fontSize: 14, lineHeight: 20, color: "#062756" },
  botFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 },
  modeText: { fontSize: 10, fontWeight: "700", color: "#007A6E" },
  speakBtn: { padding: 4 },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  loadingText: { fontSize: 12, color: "#5C728A" },
  error: { color: "#DC2626", fontSize: 13 },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    padding: 12,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#DCE7E1",
  },
  input: {
    flex: 1,
    backgroundColor: "#F4F8F6",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    paddingHorizontal: 12,
    paddingVertical: 10,
    maxHeight: 100,
    fontSize: 14,
    color: "#062756",
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#007A6E",
    justifyContent: "center",
    alignItems: "center",
  },
  micBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#ECFAD9",
    borderWidth: 1,
    borderColor: "#C7EE94",
    justifyContent: "center",
    alignItems: "center",
  },
  micBtnActive: {
    backgroundColor: "#DC2626",
    borderColor: "#DC2626",
  },
  modeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#DCE7E1",
  },
  modePill: {
    flexDirection: "row",
    backgroundColor: "#F4F8F6",
    borderRadius: 999,
    padding: 3,
    gap: 4,
  },
  modeTab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  modeTabActive: {
    backgroundColor: "#062756",
  },
  modeTabActiveAgent: {
    backgroundColor: "#007A6E",
  },
  modeTabText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334E68",
  },
  modeTabTextActive: {
    color: "#FFFFFF",
  },
  stateStopPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  stateStopText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#B91C1C",
  },
  voiceNoteBar: {
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#FDE68A",
  },
  voiceNoteText: {
    fontSize: 11,
    color: "#92400E",
    lineHeight: 16,
  },
});
