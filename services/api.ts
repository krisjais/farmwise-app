import { Platform } from "react-native";
import Constants from "expo-constants";
import { useAppStore } from "@/stores/useAppStore";
import type {
  AgentAction,
  AgentInteractionMode,
  AssistantTurnResponse,
  FieldDashboardSnapshot,
  FieldSummary,
  LocaleCode,
  SessionUser,
  SoilCentresResponse,
  SoilReportDoc,
  VillageMeta,
  CostLine,
} from "@/types/api";
import type { Coordinates, RentalAction, RentalAsset, RentalBooking, RentalQuote, TransportMode, TransportPolicy } from "@/types/rentals";
import type { DeliveryUpdate, TrackingAction, TrackingLeg, TrackingPoint, TrackingSnapshot } from "@/types/tracking";

function trackingPath(bookingId: string, leg: TrackingLeg) {
  return `/bookings/${encodeURIComponent(bookingId)}/tracking/${leg}`;
}

function resolveApiOrigin(): string {
  const envOrigin = process.env.EXPO_PUBLIC_API_ORIGIN?.trim();
  if (envOrigin) return envOrigin.replace(/\/$/, "");

  if (Platform.OS === "web" && typeof window !== "undefined") {
    return `http://${window.location.hostname}:4000`;
  }

  // In Expo Go on a physical phone, hostUri is "<PC_LAN_IP>:8081"
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { manifest2?: { extra?: { expoClient?: { hostUri?: string } } } })
      .manifest2?.extra?.expoClient?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return `http://${host}:4000`;
    }
  }
  return "http://10.0.2.2:4000";
}

const API_ORIGIN = resolveApiOrigin();

export class ApiError extends Error {
  status: number;
  code: string;
  retryable: boolean;

  constructor(message: string, status = 500, code = "API_ERROR", retryable = false) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number; tokenOverride?: string } = {}
): Promise<T> {
  const { timeoutMs = 12_000, signal: externalSignal, tokenOverride, ...fetchOpts } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const abortRequest = () => controller.abort();
  if (externalSignal?.aborted) abortRequest();
  else externalSignal?.addEventListener("abort", abortRequest, { once: true });

  const token = tokenOverride ?? useAppStore.getState().sessionToken;
  const headers = new Headers(fetchOpts.headers);
  if (!headers.has("Content-Type") && fetchOpts.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  try {
    const res = await fetch(`${API_ORIGIN}/api/v1${path}`, {
      ...fetchOpts,
      ...(Platform.OS === "web" && { credentials: "include" as const }),
      headers,
      signal: controller.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 401 && !tokenOverride) {
      await useAppStore.getState().clearSession();
    }
    if (!res.ok) {
      const errObj = json?.error;
      throw new ApiError(
        errObj?.message || `Request failed (${res.status})`,
        res.status,
        errObj?.code || "API_ERROR",
        Boolean(errObj?.retryable)
      );
    }
    return json as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(
      `Cannot reach backend at ${API_ORIGIN}. Make sure backend is running on port 4000 and both devices are on the same Wi-Fi.`,
      0,
      "NETWORK_ERROR",
      true
    );
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", abortRequest);
  }
}

export const farmwiseApi = {
  // Auth
  me: (signal?: AbortSignal) => request<{ user: SessionUser | null }>("/me", { signal }),
  login: (contact: string, password: string) =>
    request<{ user: SessionUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ contact, password }),
    }),
  register: (payload: {
    name: string;
    contact: string;
    password: string;
    role: "farmer" | "owner";
    locale: LocaleCode;
  }) =>
    request<{ user: SessionUser }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  demoLogin: (userId: "u_meera" | "u_suresh" | "u_kiran" | "u_bidkin_owner" | "u_reviewer" | "u_admin" = "u_meera") =>
    request<{ user: SessionUser }>("/auth/demo-login", {
      method: "POST",
      body: JSON.stringify({ userId }),
    }),
  updatePreferences: (locale: LocaleCode) =>
    request<{ ok: boolean; locale: LocaleCode }>("/me", {
      method: "PATCH",
      body: JSON.stringify({ locale }),
    }),
  logout: () => request<{ ok: boolean }>("/auth/session", { method: "DELETE" }),

  // Locations & Farms
  searchLocations: (q?: string, signal?: AbortSignal) =>
    request<{ villages: VillageMeta[] }>(`/locations${q ? `?q=${encodeURIComponent(q)}` : ""}`, { signal }),
  resolveCoordinates: async (lat: number, lon: number) => {
    const res = await request<{ valid: boolean; candidates: VillageMeta[]; reason?: string }>("/locations/resolve", {
      method: "POST",
      body: JSON.stringify({ lat, lon, mode: "pin" }),
    });
    return { valid: res.valid, village: res.candidates?.[0] as VillageMeta, candidates: res.candidates ?? [] };
  },
  getFields: (signal?: AbortSignal) => request<{ fields: FieldSummary[] }>("/fields", { signal }),
  createField: (payload: Record<string, unknown>) =>
    request<{ field: FieldSummary }>("/fields", { method: "POST", body: JSON.stringify(payload) }),
  updateField: (fieldId: string, payload: Record<string, unknown>) =>
    request<{ field: FieldSummary }>(`/fields/${encodeURIComponent(fieldId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // Dashboard Snapshot (Single Source of Truth)
  getFieldDashboard: (fieldId: string, refreshWeather = false, signal?: AbortSignal) =>
    request<FieldDashboardSnapshot>(
      `/fields/${encodeURIComponent(fieldId)}/dashboard${refreshWeather ? "?refreshWeather=1" : ""}`,
      { signal }
    ),

  // Soil Health & Reports
  getSoilProfile: (fieldId: string, signal?: AbortSignal) =>
    request<{ evidence: unknown[]; mapEstimate: unknown }>(`/fields/${encodeURIComponent(fieldId)}/soil`, {
      signal,
    }),
  getReports: (fieldId: string, signal?: AbortSignal) =>
    request<{ reports: SoilReportDoc[] }>(`/reports?fieldId=${encodeURIComponent(fieldId)}`, { signal }),
  extractReport: (payload: {
    fieldId: string;
    fileName: string;
    mimeType?: string;
    fileBase64?: string;
    manualOnly?: boolean;
  }) =>
    request<{ report: SoilReportDoc }>("/reports/extract", {
      method: "POST",
      timeoutMs: 25_000,
      body: JSON.stringify(payload),
    }),
  confirmReport: (reportId: string, payload: Record<string, unknown>) =>
    request<{ report: SoilReportDoc }>(`/reports/${encodeURIComponent(reportId)}/confirm`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  analyzeReport: (reportId: string, locale: LocaleCode) =>
    request<{ report: SoilReportDoc; analysis: { explanation: string; model: string } }>(
      `/reports/${encodeURIComponent(reportId)}/analyze`,
      { method: "POST", timeoutMs: 25_000, body: JSON.stringify({ locale }) }
    ),

  // Crops & Weather
  compareCrops: (payload: Record<string, unknown>, signal?: AbortSignal) =>
    request<{ results: unknown[] }>("/comparisons", {
      method: "POST",
      signal,
      body: JSON.stringify(payload),
    }),
  getWeather: (villageCode: string, signal?: AbortSignal) =>
    request<unknown>(`/weather?villageCode=${encodeURIComponent(villageCode)}`, { signal }),

  // Plans & Budget
  getPlans: (fieldId: string, signal?: AbortSignal) =>
    request<{ plans: unknown[]; unassignedRentals?: CostLine[] }>(`/plans?fieldId=${encodeURIComponent(fieldId)}`, { signal }),
  createPlan: (payload: Record<string, unknown>) =>
    request<{ plan: unknown }>("/plans", { method: "POST", body: JSON.stringify(payload) }),
  savePlanScenario: (planId: string, payload: Record<string, unknown>) =>
    request<{ plan: unknown }>(`/plans/${encodeURIComponent(planId)}/scenarios`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Equipment & Bookings
  getAssets: (params: { category?: string; fieldId?: string; maxDistanceKm?: string; radiusKm?: string; sortBy?: string; startDate?: string; endDate?: string; maxPayablePaise?: string; transportMode?: string; includeHeld?: string }, signal?: AbortSignal) => {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) qs.set(key, value);
    return request<{ assets: RentalAsset[]; referenceField: { id: string; name: string; coordinates: Coordinates | null } | null }>(`/assets?${qs}`, { signal });
  },
  getSaleListings: (fieldId: string, radiusKm = 10, signal?: AbortSignal) => request<{ listings: any[]; radiusKm: number; locationKind: string }>(`/sales?fieldId=${encodeURIComponent(fieldId)}&radiusKm=${radiusKm}`, { signal }),
  createSaleListing: (payload: Record<string, unknown>) => request<{ listing: { id: string } }>("/sales", { method: "POST", body: JSON.stringify(payload) }),
  mySaleListings: (signal?: AbortSignal) => request<{ listings: any[] }>("/sales/mine", { signal }),
  updateSaleListing: (id: string, payload: Record<string, unknown>) => request<{ id: string; saleStatus: string }>(`/sales/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) }),
  makeSaleOffer: (id: string, amountPaise: number) => request<{ id: string }>(`/sales/${encodeURIComponent(id)}/offers`, { method: "POST", body: JSON.stringify({ amountPaise }) }),
  getBookings: (signal?: AbortSignal) => request<{ bookings: RentalBooking[] }>("/bookings", { signal }),
  createQuote: (assetId: string, payload: { startDate: string; endDate: string; fieldId?: string; transportMode: TransportMode }) =>
    request<{ quote: RentalQuote }>(`/assets/${encodeURIComponent(assetId)}/quote`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createBooking: (quote: RentalQuote, budget?: { planId?: string; replaceLineId?: string }) =>
    request<{ booking: RentalBooking }>("/bookings", {
      method: "POST", headers: { "Idempotency-Key": `mobile-${quote.id}` },
      body: JSON.stringify({ quoteId: quote.id, termsVersion: quote.termsVersion, consentAccepted: true, ...budget }),
    }),
  createRentalAsset: (payload: { title: string; category: string; villageCode: string; baseRatePaise: number; refundableDepositPaise: number; transportPolicy: TransportPolicy }) =>
    request<{ asset: { id: string; moderationState: string; eligibility: { explanation: string } } }>("/assets", {
      method: "POST", body: JSON.stringify({ ...payload, allCostsKnown: true }),
    }),
  rentalBookingAction: (booking: RentalBooking, action: RentalAction) =>
    request<{ booking: RentalBooking; budgetNotice?: string }>(`/bookings/${encodeURIComponent(booking.id)}/actions`, {
      method: "POST", body: JSON.stringify({ action, expectedVersion: booking.version }),
    }),
  updateRentalTransport: (asset: RentalAsset, transportPolicy: TransportPolicy) =>
    request<{ id: string; termsVersion: number; transportPolicy: TransportPolicy }>(`/assets/${encodeURIComponent(asset.id)}/transport`, {
      method: "PATCH", body: JSON.stringify({ expectedTermsVersion: asset.termsVersion, transportPolicy }),
    }),
  updateEquipmentLocation: (asset: RentalAsset, villageCode: string) =>
    request<{ villageName: string }>(`/assets/${encodeURIComponent(asset.id)}/location`, {
      method: "PATCH", body: JSON.stringify({ expectedTermsVersion: asset.termsVersion, villageCode }),
    }),
  rentalRoute: (assetId: string, fieldId: string, mode: string, signal?: AbortSignal) =>
    request<{ road: { path: Coordinates[] } | null }>(`/assets/${encodeURIComponent(assetId)}/route-preview?fieldId=${encodeURIComponent(fieldId)}&transportMode=${encodeURIComponent(mode)}`, { signal }),
  readTracking: (id: string, leg: TrackingLeg, after: string, signal?: AbortSignal) =>
    request<TrackingSnapshot>(`${trackingPath(id, leg)}?after=${encodeURIComponent(after)}`, { timeoutMs: 16_000, signal }),
  getDeliveryUpdates: (signal?: AbortSignal) => request<{ updates: DeliveryUpdate[] }>("/delivery-notifications", { signal }),
  changeTracking: (id: string, leg: TrackingLeg, action: TrackingAction) =>
    request<TrackingSnapshot>(trackingPath(id, leg) + "/actions", { method: "POST", body: JSON.stringify(action) }),
  trackingHandoverCode: (id: string, leg: TrackingLeg) =>
    request<{ code: string; expiresAt: string }>(trackingPath(id, leg) + "/code", { method: "POST" }),
  sendTrackingPoint: (id: string, leg: TrackingLeg, point: TrackingPoint, tokenOverride?: string) =>
    request<unknown>(trackingPath(id, leg) + "/location", { method: "POST", timeoutMs: 8000, body: JSON.stringify(point), tokenOverride }),

  // Soil testing centres (Find Soil Testing Centre)
  getSoilCentres: (fieldId?: string | null, signal?: AbortSignal) =>
    request<SoilCentresResponse>(
      fieldId ? `/soil-centres?fieldId=${encodeURIComponent(fieldId)}` : "/soil-centres/public",
      { signal }
    ),

  // MOTI AI Assistant
  getConversations: (fieldId: string, signal?: AbortSignal) =>
    request<{ conversation: { id: string; messages: unknown[] } | null }>(
      `/assistant/conversations?fieldId=${encodeURIComponent(fieldId)}`,
      { signal }
    ),
  askMoti: (payload: {
    message: string;
    language: LocaleCode;
    fieldId: string;
    reportId?: string;
    conversationId?: string;
    mode?: "auto" | "local_summary";
    interactionMode?: AgentInteractionMode;
  }) =>
    request<{
      conversationId: string;
      turn: {
        text: string;
        citations: AssistantTurnResponse["citations"];
        followUpQuestion: string | null;
        action: AssistantTurnResponse["action"];
        interactionMode?: AgentInteractionMode;
        agentActions?: AgentAction[];
        providerMode: "gemini" | "rule_based";
      };
    }>("/assistant/ask", { method: "POST", timeoutMs: 20_000, body: JSON.stringify(payload) }),
};
