import React, { useEffect, useRef, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Location from "expo-location";
import { MobileAppHeader } from "@/components/MobileAppHeader";
import { RentalFieldMap } from "@/components/RentalFieldMap";
import { rentalText, trackingErrorLabel, type RentalLabel } from "@/i18n/rentalText";
import { ApiError, farmwiseApi } from "@/services/api";
import { pointFromLocation, requestTripBackgroundPermission, startBackgroundSharing, stopBackgroundSharing } from "@/services/backgroundTracking";
import { useAppStore } from "@/stores/useAppStore";
import type { TrackingAction, TrackingLeg, TrackingSnapshot } from "@/types/tracking";
import { formatINR } from "@/utils/format";

const time = (locale: string, value: string) => new Intl.DateTimeFormat(locale, {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
}).format(new Date(value));

const apiError = (error: unknown) => error instanceof ApiError ? trackingErrorLabel(error.code) : "failed";

function Control({ label, onPress, disabled = false, selected }: {
  label: string; onPress: () => void; disabled?: boolean; selected?: boolean;
}) {
  return <Pressable accessibilityRole={selected === undefined ? "button" : "checkbox"} accessibilityState={{ disabled, checked: selected }}
    onPress={onPress} disabled={disabled} style={[styles.button, disabled && { opacity: 0.45 }]}>
    <Text style={styles.buttonText}>{selected !== undefined ? (selected ? "✓  " : "○  ") : ""}{label}</Text>
  </Pressable>;
}

export default function DeliveryTrackingRoute() {
  const { id, leg } = useLocalSearchParams<{ id: string; leg?: string }>();
  const user = useAppStore((s) => s.user?.id);
  return <TrackingWorkspace key={`${id}:${leg}:${user}`} bookingId={id ?? ""} leg={leg === "collection" ? "collection" : "delivery"} />;
}

function TrackingWorkspace({ bookingId, leg }: { bookingId: string; leg: TrackingLeg }) {
  const router = useRouter();
  const locale = useAppStore((store) => store.locale);
  const tr = rentalText(locale);
  const [snapshot, setSnapshot] = useState<TrackingSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<RentalLabel | null>(null);
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const [background, setBackground] = useState(false);
  const [foregroundRun, setForegroundRun] = useState<string | null>(null);
  const [schedule, setSchedule] = useState("");
  const [code, setCode] = useState("");
  const [issued, setIssued] = useState<{ code: string; expiresAt: string } | null>(null);
  const cursor = useRef("");
  const sendAt = useRef(0);
  const backgroundRun = useRef<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function update() {
      while (!controller.signal.aborted) {
        try {
          const result = await farmwiseApi.readTracking(bookingId, leg, cursor.current, controller.signal);
          if (controller.signal.aborted) return;
          cursor.current = result.cursor;
          setSnapshot(result); setConnected(true);
          if (!result.sharing && backgroundRun.current) {
            void stopBackgroundSharing(backgroundRun.current).catch(() => {});
            backgroundRun.current = null;
          }
        } catch (reason) {
          if (controller.signal.aborted) return;
          if (reason instanceof ApiError && [401, 403, 404].includes(reason.status)) {
            setSnapshot(null); setError("restricted"); return;
          }
          setConnected(false);
          await new Promise((resolve) => setTimeout(resolve, 1700));
        }
      }
    }
    void update();
    return () => controller.abort();
  }, [bookingId, leg]);

  const publish = snapshot?.sharing && snapshot.runId === foregroundRun ? foregroundRun : null;
  useEffect(() => {
    if (!publish) return;
    let disposed = false;
    let subscription: Location.LocationSubscription | undefined;
    Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, timeInterval: 6500, distanceInterval: 12 }, (fix) => {
      if (disposed || Date.now() - sendAt.current < 6000) return;
      const point = pointFromLocation(fix, publish);
      if (!point) { setError("invalidGps"); return; }
      sendAt.current = Date.now();
      void farmwiseApi.sendTrackingPoint(bookingId, leg, point).then(() => {
        setError((current) => current === "invalidGps" ? null : current);
      }).catch((reason: unknown) => {
        if (reason instanceof ApiError && [401, 403, 409].includes(reason.status)) setForegroundRun(null);
        else if (reason instanceof ApiError && reason.status === 422) setError("invalidGps");
      });
    }).then((sub) => { if (disposed) sub.remove(); else subscription = sub; }).catch(() => setError("invalidGps"));
    return () => { disposed = true; subscription?.remove(); };
  }, [publish, bookingId, leg]);

  async function submit(action: TrackingAction) {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      let useBackground = false;
      if (action.action === "start") {
        if (!consent) return;
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!permission.granted) { setError("denied"); return; }
        if (background) useBackground = await requestTripBackgroundPermission().catch(() => false);
        if (background && !useBackground) { setError("backgroundUnavailable"); return; }
      }
      if (["arrive", "stop", "confirm"].includes(action.action)) {
        setForegroundRun(null);
        if (snapshot?.runId) await stopBackgroundSharing(snapshot.runId).catch(() => {});
      }
      const result = await farmwiseApi.changeTracking(bookingId, leg, action);
      setSnapshot(result); setConnected(true);
      if (action.action === "start" && result.runId) {
        if (useBackground && result.shareUntil) {
          try {
            await startBackgroundSharing({ id: bookingId, leg, runId: result.runId, expiresAt: Date.parse(result.shareUntil) }, tr("tracking"), tr("shareHint"));
            backgroundRun.current = result.runId;
          } catch {
            setError("backgroundUnavailable");
            setForegroundRun(result.runId);
          }
        } else setForegroundRun(result.runId);
      }
    } catch (reason) { setError(apiError(reason)); }
    finally { setBusy(false); }
  }

  function scheduleTrip() {
    const date = new Date(schedule.trim().replace(" ", "T") + ":00+05:30");
    if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(schedule.trim()) || !Number.isFinite(date.getTime())) { setError("invalidSchedule"); return; }
    void submit({ action: "schedule", scheduledAt: date.toISOString() });
  }

  const operator = snapshot?.role === "operator";
  const point = snapshot?.destination?.coordinates;
  const starts = snapshot && ["prepared", "scheduled", "paused"].includes(snapshot.status);
  const stageIndex = !snapshot ? 0
    : snapshot.status === "handed_over" ? 4
    : snapshot.status === "arrived" ? 3
    : ["started", "en_route", "paused"].includes(snapshot.status) ? 2
    : ["prepared", "scheduled"].includes(snapshot.status) ? 1
    : 0;
  const stepKeys = ["stepConfirm", "stepPrepare", "stepWay", "stepArrive", "stepHandover"] as const;
  const quickSchedule = (dayOffset: number, hour: string) => {
    const base = new Date(Date.now() + dayOffset * 86_400_000);
    const istDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(base);
    setSchedule(`${istDate} ${hour}`);
  };
  return <View style={styles.page}>
    <MobileAppHeader />
    <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.backRow}>
        <Text style={styles.backText}>← {tr("tracking")}</Text>
      </Pressable>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>{tr(operator ? leg === "delivery" ? "manage" : "manageCollection" : leg === "delivery" ? "tracking" : "trackCollection")}</Text>
        {snapshot && <>
          <Text style={styles.subText}>{snapshot.equipment} · {snapshot.startDate} → {snapshot.endDate}</Text>
          <View style={styles.badgeRow}>
            <View style={styles.tealPill}><Text style={styles.tealPillText}>{tr(snapshot.status)}</Text></View>
            <View style={[styles.statusPill, { backgroundColor: connected ? "#ECFAD9" : "#FEE2E2" }]}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: connected ? "#3E8805" : "#9D2020" }}>
                {tr(connected ? "connected" : "offline")}
              </Text>
            </View>
            {snapshot.demo && <View style={[styles.statusPill, { backgroundColor: "#FEF3C7" }]}><Text style={{ fontSize: 11, fontWeight: "700", color: "#92400E" }}>{tr("demo")}</Text></View>}
          </View>
          {snapshot.enabled && (
            <View style={styles.stepperRow}>
              {stepKeys.map((key, idx) => {
                const done = idx <= stageIndex;
                const current = idx === stageIndex;
                return (
                  <View key={key} style={{ flex: 1, gap: 4 }}>
                    <View style={[styles.stepBar, { backgroundColor: current ? "#007A6E" : done ? "#57B809" : "#DCE7E1" }]} />
                    <Text style={[styles.stepLabel, { color: done ? "#062756" : "#5C728A" }]} numberOfLines={2}>{tr(key)}</Text>
                  </View>
                );
              })}
            </View>
          )}
        </>}
        {error && <Text accessibilityRole="alert" style={styles.errBox}>{tr(error)}</Text>}
        {!snapshot && !error && <Text style={styles.subText}>{tr("loading")}</Text>}
      </View>
      {snapshot && <>
        <View style={styles.card}>
          {point && <RentalFieldMap key={point.join(",")} origin={point} vehicle={snapshot.vehicle?.coordinates} path={snapshot.path} label={tr("tracking")} recenterLabel={tr("center")} />}
          {!point && snapshot.enabled && <Text style={styles.warnBox}>{tr("pinHelp")}</Text>}
          <View style={styles.metricGrid}>
            <View style={styles.metricTile}>
              <Text style={styles.metricLabel}>{tr("remaining")}</Text>
              <Text style={[styles.metricValue, { color: "#007A6E" }]}>{connected && snapshot.remainingKm != null ? `${snapshot.remainingKm.toFixed(1)} ${tr(snapshot.distanceKind === "road" ? "road" : "straight")}` : "—"}</Text>
            </View>
            <View style={styles.metricTile}>
              <Text style={styles.metricLabel}>{tr("eta")}</Text>
              <Text style={styles.metricValue}>{connected && snapshot.etaMinutes != null ? `${snapshot.etaMinutes} ${tr("minutes")}` : "—"}</Text>
            </View>
            <View style={styles.metricTile}>
              <Text style={styles.metricLabel}>GPS</Text>
              <Text style={styles.metricValue}>{tr(connected ? snapshot.gps : "offline")}</Text>
            </View>
            <View style={styles.metricTile}>
              <Text style={styles.metricLabel}>{tr("payable")}</Text>
              <Text style={styles.metricValue}>{snapshot.payablePaise != null ? formatINR(snapshot.payablePaise) : "—"}</Text>
            </View>
          </View>
          <Text style={styles.metaLine}>{tr("farmPin")} · {snapshot.destination?.name ?? "—"}</Text>
          <Text style={styles.metaLine}>{tr("lastUpdate")} · {snapshot.lastUpdateAt ? time(locale, snapshot.lastUpdateAt) : "—"}</Text>
          {snapshot.scheduledAt && <Text style={styles.metaLine}>{tr("scheduled")} · {time(locale, snapshot.scheduledAt)}</Text>}
        </View>
        {snapshot.enabled && <View style={styles.card}>
          {operator && point && <Control label={tr("navigation")} onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${point[1]},${point[0]}`).catch(() => setError("failed"))} />}
          {operator && leg === "delivery" && snapshot.status === "pending" && <Control label={tr("prepare")} disabled={busy} onPress={() => void submit({ action: "prepare" })} />}
          {operator && leg === "collection" && snapshot.status === "pending" && <>
            <Text style={styles.subText}>{tr("scheduleHint")}</Text>
            <View style={styles.badgeRow}>
              <Pressable onPress={() => quickSchedule(0, "17:00")} style={styles.presetChip}><Text style={styles.presetText}>Today 5:00 PM</Text></Pressable>
              <Pressable onPress={() => quickSchedule(1, "09:00")} style={styles.presetChip}><Text style={styles.presetText}>Tomorrow 9:00 AM</Text></Pressable>
              <Pressable onPress={() => quickSchedule(1, "17:00")} style={styles.presetChip}><Text style={styles.presetText}>Tomorrow 5:00 PM</Text></Pressable>
            </View>
            <TextInput style={styles.input} accessibilityLabel={tr("scheduleHint")} value={schedule} onChangeText={setSchedule} placeholder="YYYY-MM-DD HH:mm" />
            <Control label={tr("schedule")} disabled={busy} onPress={scheduleTrip} />
          </>}
          {operator && starts && <>
            <Control label={tr("shareHint")} selected={consent} onPress={() => setConsent((v) => !v)} />
            <Control label={tr("background")} selected={background} onPress={() => setBackground((v) => !v)} />
            <Control label={tr(leg === "delivery" ? "start" : "startCollection")} disabled={!consent || busy || !point} onPress={() => void submit({ action: "start", consent: true })} />
          </>}
          {operator && snapshot.sharing && <Control label={tr("stop")} disabled={busy} onPress={() => void submit({ action: "stop" })} />}
          {operator && ["started", "en_route", "paused"].includes(snapshot.status) && <Control label={tr("arrive")} disabled={busy} onPress={() => void submit({ action: "arrive" })} />}
          {snapshot.status === "arrived" && (operator ? <>
            <TextInput style={styles.input} keyboardType="number-pad" maxLength={6} accessibilityLabel={tr("enterCode")} placeholder={tr("enterCode")} value={code} onChangeText={setCode} />
            <Control label={tr("confirm")} disabled={busy || !/^\d{6}$/.test(code)} onPress={() => void submit({ action: "confirm", code })} />
          </> : <>
            <Control label={tr("confirm")} disabled={busy} onPress={() => void submit({ action: "confirm" })} />
            <Control label={tr("code")} onPress={() => {
              void farmwiseApi.trackingHandoverCode(bookingId, leg).then(setIssued).catch((reason) => setError(apiError(reason)));
            }} />
            {issued && (
              <View style={styles.otpBox}>
                <Text style={styles.otpLabel}>Share this 6-digit handover code with the owner</Text>
                <Text style={styles.otpValue}>{issued.code}</Text>
                <Text style={styles.metaLine}>Expires {time(locale, issued.expiresAt)}</Text>
              </View>
            )}
          </>)}
        </View>}
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.title}>{tr("timeline")}</Text>
          {snapshot.events.slice().reverse().map((event, i) => <Text key={i} style={styles.metaLine}>• {tr(event.status)} · {time(locale, event.at)}</Text>)}
        </View>
      </>}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F4F8F6" },
  backRow: { alignSelf: "flex-start", paddingVertical: 6, paddingHorizontal: 2 },
  backText: { color: "#007A6E", fontSize: 15, fontWeight: "700" },
  title: { color: "#062756", fontSize: 19, fontWeight: "800" },
  subText: { color: "#334E68", fontSize: 13, fontWeight: "500" },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" },
  tealPill: { backgroundColor: "#E0F2EF", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  tealPillText: { color: "#007A6E", fontSize: 12, fontWeight: "700" },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  stepperRow: { flexDirection: "row", gap: 6, marginTop: 6 },
  stepBar: { height: 6, borderRadius: 999 },
  stepLabel: { fontSize: 10, fontWeight: "700" },
  card: { padding: 14, borderRadius: 16, backgroundColor: "#fff", borderColor: "#DCE7E1", borderWidth: 1, gap: 10 },
  metricGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  metricTile: { width: "48%", backgroundColor: "#F4F8F6", borderRadius: 12, padding: 10, borderWidth: 1, borderColor: "#DCE7E1", gap: 3 },
  metricLabel: { fontSize: 10, fontWeight: "700", color: "#5C728A", textTransform: "uppercase" },
  metricValue: { fontSize: 15, fontWeight: "800", color: "#062756" },
  metaLine: { fontSize: 12, color: "#334E68" },
  errBox: { color: "#9D2020", backgroundColor: "#FEE2E2", padding: 10, borderRadius: 10, fontSize: 13, fontWeight: "600" },
  warnBox: { color: "#92400E", backgroundColor: "#FEF3C7", padding: 10, borderRadius: 10, fontSize: 13 },
  presetChip: { backgroundColor: "#F4F8F6", borderWidth: 1, borderColor: "#DCE7E1", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  presetText: { fontSize: 12, fontWeight: "600", color: "#062756" },
  otpBox: { backgroundColor: "#ECFAD9", borderWidth: 1, borderColor: "#C7EE94", borderRadius: 12, padding: 14, gap: 4 },
  otpLabel: { fontSize: 12, fontWeight: "700", color: "#3E8805" },
  otpValue: { fontSize: 26, fontWeight: "800", color: "#062756", letterSpacing: 4 },
  button: { minHeight: 46, backgroundColor: "#007A6E", borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, justifyContent: "center", alignSelf: "stretch" },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 14, textAlign: "center" },
  input: { minHeight: 46, borderColor: "#A8BFB4", borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, backgroundColor: "#FFFFFF", color: "#062756" },
});

