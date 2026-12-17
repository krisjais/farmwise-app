export type TrackingLeg = "delivery" | "collection";
export interface TrackingSnapshot {
  bookingId: string;
  equipment: string;
  bookingState: string;
  role: "operator" | "renter";
  leg: TrackingLeg;
  legs: TrackingLeg[];
  enabled: boolean;
  demo: boolean;
  status: "pending" | "prepared" | "scheduled" | "started" | "en_route" | "arrived" | "handed_over" | "paused";
  sharing: boolean;
  runId: string | null;
  shareUntil: string | null;
  gps: "live" | "waiting" | "stale" | "off";
  destination: { coordinates: [number, number]; name: string } | null;
  vehicle: { coordinates: [number, number]; accuracyM: number } | null;
  lastUpdateAt: string | null;
  remainingKm: number | null;
  distanceKind: "road" | "straight_line" | null;
  etaMinutes: number | null;
  path: [number, number][] | null;
  scheduledAt: string | null;
  events: { status: TrackingSnapshot["status"]; at: string }[];
  totalPaise: number | null;
  payablePaise: number | null;
  startDate: string;
  endDate: string;
  cursor: string;
}

export interface DeliveryUpdate {
  bookingId: string;
  equipment: string;
  leg: TrackingLeg;
  status: TrackingSnapshot["status"];
  at: string;
  canOpenTracking: boolean;
}

export function bookingTrackingLinks(mode: string | undefined, state: string): TrackingLeg[] {
  if (state === "CONFIRMED" && (mode === "delivery_collection" || mode === "delivery_only")) return ["delivery"];
  if (state === "ACTIVE" && (mode === "delivery_collection" || mode === "collection_only")) return ["collection"];
  return [];
}

export type TrackingAction = { action: "prepare" | "arrive" | "stop" } | { action: "start"; consent: true }
  | { action: "schedule"; scheduledAt: string } | { action: "confirm"; code?: string };
export interface TrackingPoint { runId: string; latitude: number; longitude: number; accuracyM: number; capturedAt: number }

