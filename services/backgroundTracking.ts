import { Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import * as TaskManager from "expo-task-manager";
import { ApiError, farmwiseApi } from "@/services/api";
import { SECURE_TOKEN_KEY } from "@/stores/useAppStore";
import type { TrackingLeg, TrackingPoint } from "@/types/tracking";

const TASK = "farmwise-booking-delivery";
const CONTEXT = "fw-tracking-consent";
const BACKGROUND_TOKEN = "fw-tracking-session";
export interface TrackContext { id: string; leg: TrackingLeg; runId: string; expiresAt: number }

export function pointFromLocation(fix: Location.LocationObject, runId: string): TrackingPoint | null {
  const accuracy = fix.coords.accuracy;
  if (accuracy === null || accuracy <= 0 || accuracy > 150 || Date.now() - fix.timestamp > 90_000) return null;
  return { runId, latitude: fix.coords.latitude, longitude: fix.coords.longitude, accuracyM: accuracy, capturedAt: fix.timestamp };
}

export async function stopBackgroundSharing(runId?: string) {
  if (Platform.OS === "web") return;
  if (runId) {
    const stored = await SecureStore.getItemAsync(CONTEXT);
    if (!stored || (JSON.parse(stored) as TrackContext).runId !== runId) return;
  }
  await SecureStore.deleteItemAsync(CONTEXT);
  await SecureStore.deleteItemAsync(BACKGROUND_TOKEN);
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
}

if (Platform.OS !== "web" && !TaskManager.isTaskDefined(TASK)) {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
    const stored = await SecureStore.getItemAsync(CONTEXT);
    const token = await SecureStore.getItemAsync(BACKGROUND_TOKEN);
    if (!stored || !token || error) { await stopBackgroundSharing().catch(() => {}); return; }
    const context = JSON.parse(stored) as TrackContext;
    if (context.expiresAt <= Date.now()) { await stopBackgroundSharing(context.runId); return; }
    const fix = data?.locations.at(-1);
    const point = fix ? pointFromLocation(fix, context.runId) : null;
    if (!point) return;
    try {
      await farmwiseApi.sendTrackingPoint(context.id, context.leg, point, token);
    } catch (reason) {
      if (reason instanceof ApiError && [401, 403, 404, 409].includes(reason.status)) await stopBackgroundSharing(context.runId);
    }
  });
}

export async function requestTripBackgroundPermission() {
  if (Platform.OS === "web" || Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    !(await TaskManager.isAvailableAsync())) return false;
  return (await Location.requestBackgroundPermissionsAsync()).granted;
}

export async function startBackgroundSharing(context: TrackContext, notificationTitle: string, notificationBody: string) {
  await stopBackgroundSharing();
  // Keep a lock-screen credential only for this opted-in trip.
  const token = await SecureStore.getItemAsync(SECURE_TOKEN_KEY);
  if (!token) throw new Error("Tracking requires a local session");
  try {
    await SecureStore.setItemAsync(CONTEXT, JSON.stringify(context), { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK });
    await SecureStore.setItemAsync(BACKGROUND_TOKEN, token, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK });
    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.Balanced, timeInterval: 9000, distanceInterval: 20,
      deferredUpdatesInterval: 12000, deferredUpdatesDistance: 30,
      pausesUpdatesAutomatically: true, showsBackgroundLocationIndicator: true,
      foregroundService: { notificationTitle, notificationBody, killServiceOnDestroy: true },
    });
  } catch (error) {
    await stopBackgroundSharing(context.runId).catch(() => {});
    throw error;
  }
}
