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
import { RotateCcw, Send, Volume2, VolumeX } from "lucide-react-native";
import { TRANSLATIONS } from "@/i18n/translations";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import { MotiMascot } from "@/components/MotiMascot";
import { MobileAppHeader } from "@/components/MobileAppHeader";
import type { AssistantTurnResponse, FieldSummary } from "@/types/api";

interface MessageItem {
  id: string;
  role: "user" | "assistant";
  text: string;
  providerMode?: "gemini" | "rule_based";
  citations?: { sourceId: string; label: string; sourceName: string }[];
  action?: AssistantTurnResponse["action"];
}

const SUGGESTED_QUESTIONS = [
  "Aaj baarish hogi?",
  "Mere khet ke liye kaunsi fasal achhi hai?",
  "Meri mitti ka pH kya hai?",
  "Mere aas-paas tractor ya pump mil sakta hai?",
];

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

  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const nextLocalMessage = useRef(0);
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
    setInput("");
    const userMsg: MessageItem = { id: `local-u-${nextLocalMessage.current++}`, role: "user", text: q };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const res = await farmwiseApi.askMoti({
        message: q,
        language: locale,
        fieldId: targetFieldId,
        reportId: reportId || undefined,
        conversationId,
      });
      setConversationId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          id: `local-a-${nextLocalMessage.current++}`,
          role: "assistant",
          text: res.turn.text,
          providerMode: res.turn.providerMode,
          citations: res.turn.citations,
          action: res.turn.action,
        },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "MOTI is temporarily unavailable.");
    } finally {
      setSending(false);
    }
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
    Speech.speak(msg.text, {
      language: locale,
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
              setMessages([]);
              setConversationId(undefined);
            }}
            accessibilityLabel="Start new conversation"
            style={styles.resetBtn}
          >
            <RotateCcw size={18} color="#062756" />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.chatScroll} keyboardShouldPersistTaps="handled">
          {messages.length === 0 && (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>{t.ruleBasedNote}</Text>
              <View style={styles.chipWrap}>
                {SUGGESTED_QUESTIONS.map((q) => (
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
                {m.action && /^\/(rentals|bookings)(\?|\/|$)/.test(m.action.href) && (
                  <Pressable accessibilityRole="link" onPress={() => openRentalAction(m.action!.href)} style={styles.chip}>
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
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={t.placeholder}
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
});
