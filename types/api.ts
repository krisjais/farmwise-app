export type LocaleCode = "en-IN" | "hi-IN" | "mr-IN";
export type UserRole = "farmer" | "owner" | "reviewer" | "admin";

export interface SessionUser {
  id: string;
  name: string;
  roles: UserRole[];
  locale: LocaleCode;
  isDemo: boolean;
  sessionToken?: string;
}

export interface VillageMeta {
  villageCode: string;
  nameEn: string;
  talukaNameEn: string;
  districtNameEn: string;
  districtCode: string;
  centroid: { lat: number; lon: number };
}

export interface FieldSummary {
  id: string;
  name: string;
  villageCode: string;
  village: VillageMeta | null;
  districtCode: string;
  areaAcres: number;
  areaHectares: number;
  season: "kharif" | "rabi" | "summer";
  waterSource: string;
  waterReliability: "reliable" | "moderate" | "uncertain" | "rainfed_only" | "unknown";
  drainage: "well_drained" | "moderate" | "poor" | "unknown";
  previousCrop: string | null;
  plannedCrop: string | null;
  hasSavedPin: boolean;
  version: number;
}

export interface CropCardSummary {
  cropId: string;
  cropName: { en: string; hi: string; mr: string };
  status: string;
  suitabilityLabel: string;
  confidence: "high" | "medium" | "low";
  waterRequirement: "high" | "medium" | "low" | null;
  sowingWindow: string | null;
  durationDays: string | null;
  recommendedVariety: string | null;
  primaryReason: string;
  limitingFactor: string | null;
  unansweredQuestion: string | null;
  missingInputs: string[];
  sourceAttribution: string | null;
}

export interface CostLine {
  id: string;
  category:
    | "seed"
    | "labour"
    | "inputs"
    | "irrigation"
    | "equipment_estimate"
    | "equipment_rental"
    | "transport"
    | "other";
  label: string;
  amountPaise: number;
  active: boolean;
  isActual?: boolean;
}

export interface EquipmentSummaryItem {
  id: string;
  title: string;
  category: string;
  villageCode: string;
  villageName: string;
  sameVillage: boolean;
  distanceKm: number | null;
  distanceKind?: "straight_line_km" | null;
  isDemoListing: boolean;
  unitLabel: string;
  totalPaise: number;
  baseRatePaise: number;
  deliveryPaise: number;
  refundableDepositPaise: number;
  referencePaise: number | null;
  savingPaise: number;
  savingPct: number;
  quoteCount: number;
  availableToday: boolean;
}

export interface FieldDashboardSnapshot {
  dashboardVersion: string;
  generatedAt: string;
  mode: string;
  isDemoEnvironment: boolean;
  field: {
    id: string;
    name: string;
    villageCode: string;
    villageName: string;
    talukaName: string;
    districtName: string;
    districtCode: string;
    areaAcres: number;
    areaHectares: number;
    season: "kharif" | "rabi" | "summer";
    plannedCrop: string | null;
    previousCrop: string | null;
    waterSource: string;
    waterReliability: string;
    drainage: string;
    hasSavedPin: boolean;
    version: number;
  };
  weather: {
    data: {
      provider: string;
      source: string;
      freshness: string;
      retrievedAt: string;
      validUntil: string;
      current: {
        tempC: number | null;
        feelsLikeC: number | null;
        humidityPct: number | null;
        windSpeedKmh: number | null;
        conditionLabel: string;
      };
      peakRainWindow: {
        probabilityPct: number | null;
        summaryText: string;
      };
      warning: {
        active: boolean;
        confirmedClear: boolean;
        note: string;
      };
      hourly: Array<{
        intervalLabel: string;
        tempC: number | null;
        rainProbabilityPct: number | null;
        precipitationMm: number | null;
        conditionLabel: string;
      }>;
      rows: Array<{
        date: string;
        tempMaxC: number | null;
        tempMinC: number | null;
        precipitationMm: number | null;
        rainProbabilityMaxPct: number | null;
      }>;
    } | null;
    metadata: { source: string; retrievedAt: string; freshness: string };
  };
  soil: {
    confirmedReading: { value: number | null; unit: string; sourceName: string; observedAt: string } | null;
    mapEstimate: {
      value: number | null;
      status: string;
      datasetVersion: string;
      additionalProperties?: {
        clayPct: number | null;
        sandPct: number | null;
        siltPct: number | null;
        organicCarbonGkg: number | null;
        totalNitrogenGkg: number | null;
        textureClass: string | null;
        note: string;
      };
    } | null;
    needsSoilTest: boolean;
    metadata: { source: string; retrievedAt: string; freshness: string };
  };
  crops: {
    items: CropCardSummary[];
    metadata: { source: string; freshness: string };
  };
  earnings: {
    plan: {
      id: string;
      name: string;
      cropId: string;
      version: number;
      totalCostPaise: number;
      projectedNetPaise: number;
      isLoss: boolean;
      breakEvenPerQuintalPaise: number | null;
      expectedSaleableQuintals: number;
      expectedPricePerQuintalPaise: number;
      costLines: CostLine[];
    } | null;
    mandi: {
      observations: Array<{
        id: string;
        market: string;
        district: string;
        commodity: string;
        variety: string;
        arrivalDate: string;
        minPricePaise: number;
        modalPricePaise: number;
        maxPricePaise: number;
        isHistorical: boolean;
        isDemoData: boolean;
      }>;
      note: string;
      freshness: string;
    };
  };
  equipment: {
    items: EquipmentSummaryItem[];
  };
  prioritisedNextStep: {
    id: string;
    title: string;
    question: string;
    reason: string;
    ctaLabel: string;
    ctaHref: string;
  };
}

export interface SoilReportDoc {
  id: string;
  fieldId: string;
  fileName: string;
  status: "draft" | "confirmed";
  labName: string | null;
  testDate: string | null;
  fertilizerGuidance: string | null;
  readings: Array<{
    key: string;
    label: string;
    value: number | null;
    unit: string;
    referenceRange: string | null;
    labClassification: "within_range" | "attention" | "outside_range" | "missing";
  }>;
  aiAnalyses?: Array<{
    id: string;
    locale: string;
    explanation: string;
    model: string;
    generatedAt: string;
  }>;
}

export type AgentInteractionMode = "assistant" | "agent";

export interface AgentAction {
  type:
    | "NAVIGATE"
    | "SCROLL_TO_SECTION"
    | "HIGHLIGHT_COMPONENT"
    | "OPEN_MODAL"
    | "OPEN_REPORT"
    | "PREFILL_FORM"
    | "APPLY_RENTAL_FILTER"
    | "OPEN_TRACKING"
    | "CHANGE_LANGUAGE"
    | "OPEN_FARM_SELECTOR"
    | "SPEAK_RESPONSE"
    | "REQUEST_CONFIRMATION";
  screenId?: string;
  sectionId?: string;
  targetId?: string;
  instruction?: string;
  arrowDirection?: "up" | "down" | "left" | "right";
  modalId?: string;
  reportId?: string;
  fieldId?: string;
  formId?: string;
  values?: Record<string, unknown>;
  category?: string;
  radiusKm?: string;
  transportMode?: string;
  view?: "list" | "map";
  bookingId?: string;
  leg?: "delivery" | "collection";
  locale?: LocaleCode;
  text?: string;
  operation?: string;
  targetScreenId?: string;
  summary?: string;
  requiresExplicitConfirm?: boolean;
}

export interface SoilTestingCentre {
  id: string;
  institutionType: "kvk" | "government_lab";
  name: Record<LocaleCode, string>;
  address: string;
  taluka: string;
  district: string;
  state: string;
  services: string[];
  officialPortalUrl: string;
  directionsUrl: string;
  distanceKm: number | null;
  distanceKind: "straight_line_km" | null;
  hoursNote: string;
  feeNote: string;
  verificationNote: string;
}

export interface SoilCentresResponse {
  centres: SoilTestingCentre[];
  hasSavedPin: boolean;
  officialShcPortal: string;
  locationBasis: string;
  samplingGuide: string[];
  fieldId: string | null;
  fieldName: string | null;
}

export interface AssistantTurnResponse {
  answer: string;
  languageDetected: string;
  citations: Array<{
    sourceId: string;
    label: string;
    sourceName: string;
  }>;
  followUpQuestion: string | null;
  action: {
    id: string;
    label: string;
    href: string;
  } | null;
  providerMode: "gemini" | "rule_based";
  interactionMode?: AgentInteractionMode;
  agentActions?: AgentAction[];
}
