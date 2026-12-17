import type { TrackingSnapshot } from "./tracking";

export const transportLabels = {
  delivery_collection: "Delivery and collection",
  delivery_only: "Delivery only",
  collection_only: "Collection only",
  self_pickup: "Self-pickup",
} as const;
export type TransportMode = keyof typeof transportLabels;
export const transportVehicles = ["light_goods", "utility", "flatbed", "heavy_carrier", "owner_arranged"] as const;
export type TransportVehicle = (typeof transportVehicles)[number];
export interface TransportDetails {
  equipmentWeightKg?: number;
  equipmentSize?: string;
  equipmentQuantity?: number;
  vehicle?: TransportVehicle;
}
export type Coordinates = [longitude: number, latitude: number];

export interface TransportPolicy extends TransportDetails {
  modes: TransportMode[];
  maxDeliveryRadiusKm: number;
  deliveryBasePaise: number;
  deliveryPerKmPaise: number;
  collectionBasePaise: number;
  collectionPerKmPaise: number;
}

export interface RentalTransport {
  details?: TransportDetails;
  mode: TransportMode;
  pricingBasis: "fixed" | "road" | "straight_line" | "self_pickup";
  deliveryPaise: number;
  collectionPaise: number;
  deliveryEtaMinutes: number | null;
  collectionEtaMinutes: number | null;
}

export interface RentalCharges {
  baseRatePaise: number;
  chargeableUnits: number;
  deliveryPaise: number;
  returnPaise: number;
  fuelPaise: number;
  operatorPaise: number;
  mandatoryFeesPaise: number;
  applicableTaxesPaise: number;
}

export interface RentalPrice {
  eligible: boolean;
  totalPaise: number;
  cashDuePaise: number;
  refundableDepositPaise: number;
  savingPct: number;
  referencePaise: number | null;
  quoteCount: number;
}

export interface RentalAsset {
  id: string;
  title: string;
  category: string;
  ownerId: string;
  ownerName: string;
  villageName: string;
  termsVersion: number;
  isDemoListing: boolean;
  moderationState: string;
  distanceKm: number | null;
  roadDistanceKm: number | null;
  deliveryEtaMinutes: number | null;
  publicLocation: { coordinates: Coordinates } | null;
  transportModes: TransportMode[];
  transportPolicy: TransportPolicy | null;
  transport: RentalTransport | null;
  charges: RentalCharges;
  eligibility: RentalPrice;
}

export interface RentalQuote {
  id: string;
  termsVersion: number;
  distanceKm: number | null;
  roadDistanceKm: number | null;
  eligibility: RentalPrice;
  charges: RentalCharges;
  transport: RentalTransport;
}

export interface RentalBooking {
  id: string;
  assetTitle: string;
  startDate: string;
  endDate: string;
  renterId: string;
  ownerId: string;
  state: string;
  version: number;
  paymentAck: string;
  transport?: RentalTransport;
  tracking?: Partial<Record<"delivery" | "collection", { status: TrackingSnapshot["status"] }>>;
  eligibility: RentalPrice;
}

export type RentalAction = "accept" | "decline" | "cancel" | "handover" | "return" | "payment_renter_reported" | "payment_owner_confirmed";

export function rentalLocalDate(offsetDays = 0) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + offsetDays * 86_400_000));
}

export function rentalDistance({ distanceKm, roadDistanceKm }: { distanceKm: number | null; roadDistanceKm: number | null }) {
  return roadDistanceKm != null ? `${roadDistanceKm} km by road`
    : distanceKm != null ? `${distanceKm} km straight-line` : "";
}
