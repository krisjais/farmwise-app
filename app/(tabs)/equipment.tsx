import React, { useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { FadeInDown, useReducedMotion } from "react-native-reanimated";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MapPin, X } from "lucide-react-native";
import { useAppStore } from "@/stores/useAppStore";
import { ApiError, farmwiseApi } from "@/services/api";
import { ProvenanceTag } from "@/components/ProvenanceTag";
import { MobileAppHeader } from "@/components/MobileAppHeader";
import { MobileSectionBanner } from "@/components/MobileSectionBanner";
import { RentalFieldMap } from "@/components/RentalFieldMap";
import { GuidanceTarget } from "@/components/AgentGuidanceContext";
import { rentalText } from "@/i18n/rentalText";
import { bookingTrackingLinks } from "@/types/tracking";
import { formatINR } from "@/utils/format";
import { rentalLocalDate, transportLabels, transportVehicles, type Coordinates, type RentalAction, type RentalAsset, type RentalBooking, type RentalQuote, type TransportMode, type TransportPolicy, type TransportVehicle } from "@/types/rentals";

const CATEGORIES = [
  { id: "all", label: "All" }, { id: "tractor", label: "Tractors" },
  { id: "pump", label: "Pumps" }, { id: "pipes", label: "Pipes" }, { id: "generator", label: "Generators" },
];
const MODES = Object.entries(transportLabels) as [TransportMode, string][];
const RADII = ["10", "15", "25", "50"] as const;

function EquipmentSummary({ asset }: { asset: RentalAsset }) {
  const tr = rentalText(useAppStore((store) => store.locale));
  const distance = asset.roadDistanceKm != null ? `${asset.roadDistanceKm} ${tr("road")}`
    : asset.distanceKm != null ? `${asset.distanceKm} ${tr("straight")}` : tr("distanceUnknown");
  const displayPrice = asset.transport ? asset.eligibility.totalPaise : asset.charges.baseRatePaise;
  return <>
    <View style={styles.badgeRow}>
      <Text style={styles.distBadge}>{distance}</Text>
      {asset.deliveryEtaMinutes != null && <Text style={styles.locText}>{asset.deliveryEtaMinutes} {tr("minutes")}</Text>}
    </View>
    <Text style={styles.title}>{asset.title}</Text>
    <View style={styles.locRow}><MapPin size={14} color="#007A6E" /><Text style={styles.locText}>{asset.villageName} · {asset.ownerName}</Text></View>
    <View style={styles.priceBox}>
      <View style={{ flex: 1 }}>
        <Text style={styles.medianText}>{asset.transport ? tr("oneDay") : tr("hire")}</Text>
        <Text style={styles.price}>{formatINR(displayPrice)} <Text style={styles.medianText}>/ {tr("dayUnit")}</Text></Text>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text style={styles.catText}>{asset.transport ? tr(asset.transport.mode) : tr("noTransport")}</Text>
        {asset.eligibility.refundableDepositPaise > 0 && (
          <Text style={styles.medianText}>+ {formatINR(asset.eligibility.refundableDepositPaise)} deposit</Text>
        )}
      </View>
    </View>
  </>;
}

function Chip({ label, chosen, onPress }: { label: string; chosen?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: Boolean(chosen) }} onPress={onPress} style={[styles.catPill, chosen && styles.catPillActive]}>
    <Text style={[styles.catText, chosen && styles.catTextActive]}>{label}</Text>
  </Pressable>;
}

function DateFields({ start, end, setStart, setEnd, busy = false }: {
  start: string; end: string; setStart: (value: string) => void; setEnd: (value: string) => void; busy?: boolean;
}) {
  const tr = rentalText(useAppStore((store) => store.locale));
  const presets = [
    { label: tr("quickToday"), s: 0, e: 1 },
    { label: tr("quickTomorrow"), s: 1, e: 2 },
    { label: tr("quickTwoDays"), s: 1, e: 3 },
    { label: tr("quickThreeDays"), s: 1, e: 4 },
  ];
  return <View style={{ gap: 8 }}>
    <View style={styles.catRow}>
      {presets.map((preset) => {
        const ps = rentalLocalDate(preset.s);
        const pe = rentalLocalDate(preset.e);
        return (
          <Chip
            key={preset.label}
            label={preset.label}
            chosen={start === ps && end === pe}
            onPress={() => { if (!busy) { setStart(ps); setEnd(pe); } }}
          />
        );
      })}
    </View>
    <View style={styles.catRow}>
      <View style={{ flex: 1, minWidth: 130 }}>
        <Text style={styles.locText}>{tr("datesFrom")}</Text>
        <TextInput accessibilityLabel={tr("datesFrom")} style={styles.search} placeholder="YYYY-MM-DD" editable={!busy} value={start} onChangeText={setStart} maxLength={10} />
      </View>
      <View style={{ flex: 1, minWidth: 130 }}>
        <Text style={styles.locText}>{tr("datesUntil")}</Text>
        <TextInput accessibilityLabel={tr("datesUntil")} style={styles.search} placeholder="YYYY-MM-DD" editable={!busy} value={end} onChangeText={setEnd} maxLength={10} />
      </View>
    </View>
  </View>;
}

function Receipt({ quote }: { quote: RentalQuote }) {
  const tr = rentalText(useAppStore((store) => store.locale));
  const { charges, eligibility, transport } = quote;
  const specs = transport.details;
  const lines = [
    [`${tr("hire")} × ${charges.chargeableUnits}`, charges.baseRatePaise * charges.chargeableUnits],
    [tr("delivery"), charges.deliveryPaise], [tr("collection"), charges.returnPaise],
    [tr("additional"), charges.fuelPaise + charges.operatorPaise + charges.mandatoryFeesPaise + charges.applicableTaxesPaise],
    [tr("deposit"), eligibility.refundableDepositPaise], [tr("payable"), eligibility.cashDuePaise],
  ] as const;
  return <View style={{ gap: 6 }}>
    <Text style={styles.title}>{tr(transport.mode)}</Text>
    <Text style={styles.locText}>{quote.roadDistanceKm != null ? `${quote.roadDistanceKm} ${tr("road")}` : quote.distanceKm != null ? `${quote.distanceKm} ${tr("straight")}` : tr("distanceUnknown")}</Text>
    {transport.deliveryEtaMinutes != null && <Text style={styles.locText}>{tr("delivery")} · {transport.deliveryEtaMinutes} {tr("minutes")}</Text>}
    {transport.collectionEtaMinutes != null && <Text style={styles.locText}>{tr("collection")} · {transport.collectionEtaMinutes} {tr("minutes")}</Text>}
    {specs?.equipmentWeightKg != null && <Text style={styles.locText}>{tr("weight")} · {specs.equipmentWeightKg}</Text>}
    {specs?.equipmentSize && <Text style={styles.locText}>{tr("size")} · {specs.equipmentSize}</Text>}
    {specs?.equipmentQuantity != null && <Text style={styles.locText}>{tr("quantity")} · {specs.equipmentQuantity}</Text>}
    {specs?.vehicle && <Text style={styles.locText}>{tr("vehicleType")} · {tr(specs.vehicle)}</Text>}
    {lines.map(([label, value]) => <View key={label} style={styles.priceBox}>
      <Text style={styles.catText}>{label}</Text><Text style={styles.catText}>{formatINR(value)}</Text>
    </View>)}
  </View>;
}

function TransportEditor({ asset, children, onSave }: {
  asset?: RentalAsset; children?: ReactNode; onSave: (policy: TransportPolicy) => Promise<string | void>;
}) {
  const tr = rentalText(useAppStore((store) => store.locale));
  const [modes, setModes] = useState<TransportMode[]>(asset?.transportPolicy?.modes ?? ["delivery_collection"]);
  const [radius, setRadius] = useState(String(asset?.transportPolicy?.maxDeliveryRadiusKm ?? 10));
  const [delivery, setDelivery] = useState(String((asset?.transportPolicy?.deliveryBasePaise ?? asset?.charges.deliveryPaise ?? 5000) / 100));
  const [deliveryKm, setDeliveryKm] = useState(String((asset?.transportPolicy?.deliveryPerKmPaise ?? 0) / 100));
  const [collection, setCollection] = useState(String((asset?.transportPolicy?.collectionBasePaise ?? asset?.charges.returnPaise ?? 0) / 100));
  const [collectionKm, setCollectionKm] = useState(String((asset?.transportPolicy?.collectionPerKmPaise ?? 0) / 100));
  const [saving, setSaving] = useState(false);
  const [weight, setWeight] = useState(String(asset?.transportPolicy?.equipmentWeightKg ?? ""));
  const [quantity, setQuantity] = useState(String(asset?.transportPolicy?.equipmentQuantity ?? ""));
  const [size, setSize] = useState(asset?.transportPolicy?.equipmentSize ?? "");
  const [vehicle, setVehicle] = useState<TransportVehicle | undefined>(asset?.transportPolicy?.vehicle);

  async function save() {
    setSaving(true);
    try {
      const message = await onSave({
        modes, maxDeliveryRadiusKm: Number(radius),
        deliveryBasePaise: Math.round(Number(delivery) * 100), deliveryPerKmPaise: Math.round(Number(deliveryKm) * 100),
        collectionBasePaise: Math.round(Number(collection) * 100), collectionPerKmPaise: Math.round(Number(collectionKm) * 100),
        equipmentWeightKg: weight.trim() ? Number(weight) : undefined, equipmentQuantity: quantity.trim() ? Number(quantity) : undefined,
        equipmentSize: size.trim() || undefined, vehicle,
      });
      Alert.alert(asset ? "Transport saved" : "Listing submitted", message ?? "Future quotes use the new terms.");
    } catch (error) {
      Alert.alert("Could not save", error instanceof Error ? error.message : "Try again.");
    } finally {
      setSaving(false);
    }
  }

  return <View style={styles.cardBody}>
    <Text style={styles.title}>{asset?.title ?? "New equipment listing"}</Text>
    {children}
    <View style={styles.catRow}>
      {MODES.map(([value]) => <Chip key={value} label={tr(value)} chosen={modes.includes(value)}
        onPress={() => setModes((current) => current.includes(value) ? current.filter((mode) => mode !== value) : [...current, value])} />)}
    </View>
    {([
      ["Maximum delivery radius (km)", radius, setRadius], ["Delivery base (₹)", delivery, setDelivery],
      ["Delivery per km (₹)", deliveryKm, setDeliveryKm], ["Collection base (₹)", collection, setCollection],
      ["Collection per km (₹)", collectionKm, setCollectionKm],
      [tr("weight"), weight, setWeight], [tr("quantity"), quantity, setQuantity],
    ] as const).map(([label, value, change]) => <View key={label}>
      <Text style={styles.locText}>{label}</Text>
      <TextInput accessibilityLabel={label} keyboardType="decimal-pad" style={styles.search} value={value} onChangeText={change} />
    </View>)}
    <Text style={styles.locText}>{tr("size")}</Text>
    <TextInput accessibilityLabel={tr("size")} style={styles.search} value={size} onChangeText={setSize} maxLength={60} />
    <Text style={styles.locText}>{tr("vehicleType")}</Text>
    <View style={styles.catRow}>{transportVehicles.map((value) => <Chip key={value} label={tr(value)} chosen={vehicle === value} onPress={() => setVehicle(vehicle === value ? undefined : value)} />)}</View>
    <Pressable accessibilityRole="button" disabled={saving || !modes.length} style={[styles.bookBtn, saving || !modes.length ? { opacity: 0.5 } : null]} onPress={() => void save()}>
      <Text style={styles.bookText}>{saving ? "Saving…" : asset ? "Save transport terms" : "Submit listing"}</Text>
    </Pressable>
  </View>;
}

function NewListing({ onDone }: { onDone: () => void }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("pipes");
  const [villageCode, setVillageCode] = useState("");
  const [rate, setRate] = useState("");
  const [deposit, setDeposit] = useState("0");
  const villages = useQuery({ queryKey: ["rental-villages"], queryFn: ({ signal }) => farmwiseApi.searchLocations(undefined, signal) });
  return <TransportEditor onSave={async (transportPolicy) => {
    if (!title.trim() || !villageCode || !rate.trim()) throw new Error("Enter a title, pickup village, and daily hire rate.");
    if (![Number(rate), Number(deposit)].every((value) => Number.isFinite(value) && value >= 0)) {
      throw new Error("Enter valid hire and deposit amounts.");
    }
    const { asset } = await farmwiseApi.createRentalAsset({
      title: title.trim(), category, villageCode, baseRatePaise: Math.round(Number(rate) * 100),
      refundableDepositPaise: Math.round(Number(deposit) * 100), transportPolicy,
    });
    onDone();
    return asset.moderationState === "published" ? "Equipment is listed." : asset.eligibility.explanation;
  }}>
    <TextInput accessibilityLabel="Equipment title" value={title} onChangeText={setTitle} placeholder="Equipment title" style={styles.search} />
    <View style={styles.catRow}>{CATEGORIES.filter((item) => item.id !== "all").map((item) => (
      <Chip key={item.id} label={item.label} chosen={category === item.id} onPress={() => setCategory(item.id)} />
    ))}</View>
    <Text style={styles.catText}>Pickup village</Text>
    {villages.error && <Text accessibilityRole="alert" style={styles.locText}>{villages.error.message}</Text>}
    <View style={styles.catRow}>{villages.data?.villages.map((village) => (
      <Chip key={village.villageCode} label={village.nameEn} chosen={villageCode === village.villageCode} onPress={() => setVillageCode(village.villageCode)} />
    ))}</View>
    <TextInput accessibilityLabel="Daily hire in rupees" keyboardType="decimal-pad" value={rate} onChangeText={setRate} placeholder="Daily hire (₹)" style={styles.search} />
    <Text style={styles.locText}>Refundable deposit (₹)</Text>
    <TextInput accessibilityLabel="Refundable deposit in rupees" keyboardType="decimal-pad" value={deposit} onChangeText={setDeposit} style={styles.search} />
  </TransportEditor>;
}

function EquipmentLocationEditor({ asset, onDone }: { asset: RentalAsset; onDone: () => void }) {
  const tr = rentalText(useAppStore((store) => store.locale));
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const villages = useQuery({ queryKey: ["rental-villages"], queryFn: ({ signal }) => farmwiseApi.searchLocations(undefined, signal) });
  async function save() {
    setBusy(true);
    setError(false);
    try { await farmwiseApi.updateEquipmentLocation(asset, code); onDone(); }
    catch { setError(true); }
    finally { setBusy(false); }
  }
  return <View style={styles.cardBody}>
    <Text style={styles.title}>{tr("locationEditor")} · {asset.title}</Text>
    <Text style={styles.locText}>{tr("village")}</Text>
    <View style={styles.catRow}>{villages.data?.villages.map((village) => <Chip key={village.villageCode}
      chosen={code === village.villageCode} label={village.nameEn} onPress={() => setCode(village.villageCode)} />)}</View>
    {(error || villages.isError) && <Text accessibilityRole="alert" style={styles.locText}>{tr("failed")}</Text>}
    <Pressable accessibilityRole="button" disabled={!code || busy} style={[styles.bookBtn, (!code || busy) && { opacity: 0.5 }]} onPress={() => void save()}>
      <Text style={styles.bookText}>{tr("save")}</Text>
    </Pressable>
  </View>;
}

type EquipmentParams = { market?: string; view?: string; category?: string; radiusKm?: string; startDate?: string; endDate?: string; transportMode?: string; planId?: string; replaceLineId?: string };

export default function EquipmentScreen() {
  const params = useLocalSearchParams<EquipmentParams>();
  const fieldId = useAppStore((store) => store.activeFieldId);
  const userId = useAppStore((store) => store.user?.id);
  const key = [userId, fieldId, params.market, params.view, params.category, params.radiusKm, params.startDate, params.endDate, params.transportMode, params.planId, params.replaceLineId].join("|");
  return <EquipmentWorkspace key={key} params={params} />;
}

function EquipmentWorkspace({ params }: { params: EquipmentParams }) {
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const qc = useQueryClient();
  const { activeFieldId, user, locale } = useAppStore();
  const tr = rentalText(locale);
  const category = params.category ?? "all";
  const [radiusKm, setRadiusKm] = useState<string>(RADII.find((radius) => radius === params.radiusKm) ?? "10");
  const [filterMode, setFilterMode] = useState<string>(MODES.find(([mode]) => mode === params.transportMode)?.[0] ?? "");
  const [start, setStart] = useState(() => params.startDate || rentalLocalDate());
  const [end, setEnd] = useState(() => params.endDate || rentalLocalDate(1));
  const [view, setView] = useState(params.view === "bookings" ? "bookings" : "list");
  const [selected, setSelected] = useState<RentalAsset | null>(null);
  const [mapSelectedId, setMapSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<TransportMode>("delivery_collection");
  const [quote, setQuote] = useState<RentalQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [locationId, setLocationId] = useState<string | null>(null);
  const [newListing, setNewListing] = useState(false);
  const [bookingBusy, setBookingBusy] = useState<string | null>(null);
  const [market, setMarket] = useState<"rent" | "buy" | "sell">(
    params.market === "buy" || params.market === "sell" ? params.market : "rent"
  );
  const [saleTitle, setSaleTitle] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [saleVillage, setSaleVillage] = useState("");
  const [saleDescription, setSaleDescription] = useState("");
  const [saleCategory, setSaleCategory] = useState("tractor");
  const [saleCondition, setSaleCondition] = useState<"new" | "like_new" | "good" | "fair" | "needs_repair">("good");
  const [saleError, setSaleError] = useState("");
  const [saleBusy, setSaleBusy] = useState(false);
  const [offerId, setOfferId] = useState<string | null>(null);
  const [offerPrice, setOfferPrice] = useState("");
  const owner = user?.roles.includes("owner");
  const fields = useQuery({ queryKey: ["fields", user?.id], enabled: Boolean(user),
    queryFn: ({ signal }) => farmwiseApi.getFields(signal).then((body) => body.fields) });
  const field = fields.data?.find((item) => item.id === activeFieldId) ?? fields.data?.[0];
  const saleVillages = useQuery({ queryKey: ["sale-villages"], enabled: market === "sell",
    queryFn: ({ signal }) => farmwiseApi.searchLocations(undefined, signal) });
  const effectiveSaleVillage = saleVillage || field?.villageCode || "548101";
  const sales = useQuery({ queryKey: ["sales", user?.id, field?.id, radiusKm], enabled: market === "buy" && Boolean(field),
    queryFn: ({ signal }) => farmwiseApi.getSaleListings(field!.id, Number(radiusKm), signal) });
  const mySales = useQuery({ queryKey: ["my-sales", user?.id], enabled: Boolean(user) && market === "sell",
    queryFn: ({ signal }) => farmwiseApi.mySaleListings(signal) });

  const assetsQuery = useQuery({
    queryKey: ["assets", user?.id, category, field?.id, field?.version, radiusKm, filterMode],
    enabled: (!user || fields.isFetched) && view !== "bookings" && view !== "transport",
    queryFn: ({ signal }) => farmwiseApi.getAssets({
      category, fieldId: field?.id, radiusKm, sortBy: "distance", transportMode: filterMode,
    }, signal),
  });
  const bookings = useQuery({
    queryKey: ["rental-bookings", user?.id], enabled: view === "bookings",
    queryFn: ({ signal }) => farmwiseApi.getBookings(signal), staleTime: 0, refetchInterval: 10_000,
  });
  const ownerListings = useQuery({
    queryKey: ["rental-owner-assets", user?.id], enabled: Boolean(owner) && view === "transport",
    queryFn: ({ signal }) => farmwiseApi.getAssets({ includeHeld: "true" }, signal),
  });
  const rawAssets = assetsQuery.data?.assets ?? [];
  const origin = assetsQuery.data?.referenceField?.coordinates;
  const mapAsset = rawAssets.find((asset) => asset.id === mapSelectedId);
  const route = useQuery({ queryKey: ["rental-map-route", mapAsset?.id, field?.id, field?.version, filterMode],
    enabled: view === "map" && Boolean(mapAsset && field && origin),
    queryFn: ({ signal }) => farmwiseApi.rentalRoute(mapAsset!.id, field!.id, filterMode || mapAsset!.transport?.mode || "delivery_collection", signal),
    retry: false });

  function openQuote(asset: RentalAsset) {
    setSelected(asset);
    setMode(asset.transport?.mode ?? asset.transportModes[0] ?? "delivery_collection");
    setQuote(null);
    setFormError("");
  }

  function invalidateRentalData() {
    for (const key of ["assets", "rental-bookings", "dashboard", "plans"]) void qc.invalidateQueries({ queryKey: [key] });
  }

  async function submitQuote() {
    if (!selected || busy) return;
    setBusy(true);
    setFormError("");
    try {
      if (!quote) {
        const result = await farmwiseApi.createQuote(selected.id, { startDate: start, endDate: end, fieldId: field?.id, transportMode: mode });
        setQuote(result.quote);
        return;
      }
      await farmwiseApi.createBooking(quote, { planId: params.planId || undefined, replaceLineId: params.replaceLineId || undefined });
      invalidateRentalData();
      setSelected(null);
      setView("bookings");
      if (params.planId) router.setParams({ planId: "", replaceLineId: "", view: "bookings" });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) setQuote(null);
      setFormError(error instanceof Error ? error.message : "Could not complete the request. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function bookingAction(booking: RentalBooking, action: RentalAction) {
    if (bookingBusy) return;
    setBookingBusy(booking.id);
    try {
      const response = await farmwiseApi.rentalBookingAction(booking, action);
      if (response.budgetNotice) Alert.alert("Budget updated", response.budgetNotice);
    } catch (error) {
      Alert.alert("Could not update the booking", error instanceof Error ? error.message : "Try again.");
    } finally {
      setBookingBusy(null);
      invalidateRentalData();
    }
  }

  const browsing = view === "list" || view === "map";
  return (
    <View style={styles.container}>
      <MobileAppHeader rentalCount={rawAssets.length} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <MobileSectionBanner eyebrow="FarmWise marketplace" title={market === "rent" ? tr("nearby") : market === "buy" ? "Equipment for sale near your farm" : "Sell your equipment"}
          subtitle="Search from your saved farmland pin and review the full quote before sending a request." variant="rentals">
          <View style={styles.catRow}>
            <Chip label="Rent" chosen={market === "rent"} onPress={() => setMarket("rent")} />
            <Chip label="Buy" chosen={market === "buy"} onPress={() => setMarket("buy")} />
            <Chip label="Sell" chosen={market === "sell"} onPress={() => setMarket("sell")} />
          </View>
          {market === "rent" && <View style={styles.catRow}>
            <Chip label={tr("list")} chosen={view === "list"} onPress={() => setView("list")} />
            <Chip label={tr("map")} chosen={view === "map"} onPress={() => setView("map")} />
            <Chip label="Bookings" chosen={view === "bookings"} onPress={() => setView("bookings")} />
            {owner && <Chip label="Owner transport" chosen={view === "transport"} onPress={() => setView("transport")} />}
          </View>}
        </MobileSectionBanner>

        {market === "rent" && <View style={styles.catRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Buy used equipment" style={[styles.catPill, { flex: 1, alignItems: "center" }]} onPress={() => setMarket("buy")}><Text style={styles.catText}>Buy equipment</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Sell your equipment" style={[styles.bookBtn, { flex: 1 }]} onPress={() => setMarket("sell")}><Text style={[styles.bookText, { textAlign: "center" }]}>＋ Sell equipment</Text></Pressable>
        </View>}

        {market === "buy" && <>
          <View style={styles.catRow}>
            <Text style={[styles.catText, { flex: 1 }]}>{tr("farmPin")} · {radiusKm} km</Text>
            <Chip label="+ Sell equipment" onPress={() => setMarket("sell")} />
          </View>
          {sales.isLoading && <ActivityIndicator color="#007A6E" />}
          {sales.error && <Text accessibilityRole="alert" style={styles.locText}>{tr("failed")}</Text>}
          {sales.data?.listings.length === 0 && (
            <View style={[styles.card, styles.cardBody]}>
              <Text style={styles.locText}>No used equipment for sale within {radiusKm} km yet.</Text>
              <Chip label="Post equipment for sale" onPress={() => setMarket("sell")} />
            </View>
          )}
          {sales.data?.listings.map((listing) => <View key={listing.id} style={[styles.card, styles.cardBody]}>
            <Text style={styles.title}>{listing.title}</Text><Text style={styles.price}>{formatINR(listing.pricePaise)}</Text>
            <Text style={styles.locText}>{listing.condition.replaceAll("_", " ")} · {listing.villageName}</Text>
            <Text style={styles.locText}>{listing.distanceKm == null ? tr("distanceUnknown") : `${listing.distanceKm} ${tr("straight")}`}</Text>
            <Text style={styles.locText}>{listing.negotiable ? "Negotiable" : "Fixed price"} · {listing.transportModes.join(", ")}</Text>
            <Text style={styles.locText}>{listing.description}</Text>
            {offerId === listing.id && <TextInput accessibilityLabel="Offer price in rupees" keyboardType="decimal-pad" placeholder="Your offer (₹)" value={offerPrice} onChangeText={setOfferPrice} style={styles.search} />}
            <Pressable accessibilityRole="button" style={styles.bookBtn} onPress={async () => {
              if (offerId !== listing.id) { setOfferId(listing.id); setOfferPrice(String(listing.pricePaise / 100)); return; }
              try { await farmwiseApi.makeSaleOffer(listing.id, Math.round(Number(offerPrice) * 100)); setOfferId(null); Alert.alert("Offer sent", "The seller can respond in the marketplace."); }
              catch (err) { Alert.alert("Offer not sent", err instanceof Error ? err.message : tr("failed")); }
            }}>
              <Text style={styles.bookText}>{offerId === listing.id ? "Send offer" : "Make an offer"}</Text>
            </Pressable>
          </View>)}
        </>}

        {market === "sell" && <>
          <View style={[styles.card, styles.cardBody]}>
            <Text style={styles.title}>Post Equipment for Sale</Text>
            <TextInput accessibilityLabel="Equipment name" placeholder="Equipment name (min 3 characters)" value={saleTitle} onChangeText={setSaleTitle} style={styles.search} />
            <Text style={styles.catText}>Category</Text>
            <View style={styles.catRow}>
              {(["tractor", "pump", "pipes", "generator", "rotavator", "sprayer", "other"] as const).map((cat) => (
                <Chip key={cat} label={cat} chosen={saleCategory === cat} onPress={() => setSaleCategory(cat)} />
              ))}
            </View>
            <Text style={styles.catText}>Condition</Text>
            <View style={styles.catRow}>
              {(["new", "like_new", "good", "fair", "needs_repair"] as const).map((cond) => (
                <Chip key={cond} label={cond.replace("_", " ")} chosen={saleCondition === cond} onPress={() => setSaleCondition(cond)} />
              ))}
            </View>
            <TextInput accessibilityLabel="Price in rupees" keyboardType="decimal-pad" placeholder="Expected price (₹)" value={salePrice} onChangeText={setSalePrice} style={styles.search} />
            <Text style={styles.catText}>Pickup Village (default: your active farm)</Text>
            <View style={styles.catRow}>
              {(saleVillages.data?.villages ?? [
                { villageCode: "548101", nameEn: "Phulambri" },
                { villageCode: "549458", nameEn: "Bidkin" },
                { villageCode: "548201", nameEn: "Pimpri Raja" },
                { villageCode: "548401", nameEn: "Lasur Station" },
                { villageCode: "548501", nameEn: "Karmad" },
              ]).map((v) => (
                <Chip key={v.villageCode} label={v.nameEn} chosen={effectiveSaleVillage === v.villageCode} onPress={() => setSaleVillage(v.villageCode)} />
              ))}
            </View>
            <TextInput accessibilityLabel="Description" placeholder="Condition, model/year & hours used (min 10 chars)" value={saleDescription} onChangeText={setSaleDescription} multiline style={styles.search} />
            {saleError !== "" && <Text accessibilityRole="alert" style={{ color: "#B91C1C", fontSize: 12 }}>{saleError}</Text>}
            <Pressable
              accessibilityRole="button"
              disabled={saleBusy}
              style={[styles.bookBtn, saleBusy && { opacity: 0.6 }]}
              onPress={async () => {
                setSaleError("");
                if (saleTitle.trim().length < 3) { setSaleError("Enter an equipment name (at least 3 characters)."); return; }
                if (!Number.isFinite(Number(salePrice)) || Number(salePrice) <= 0) { setSaleError("Enter a valid expected price in rupees."); return; }
                if (saleDescription.trim().length < 10) { setSaleError("Describe condition & usage in at least 10 characters."); return; }
                setSaleBusy(true);
                try {
                  await farmwiseApi.createSaleListing({
                    title: saleTitle.trim(),
                    category: saleCategory,
                    condition: saleCondition,
                    description: saleDescription.trim(),
                    pricePaise: Math.round(Number(salePrice) * 100),
                    negotiable: true,
                    villageCode: effectiveSaleVillage,
                    transportModes: ["self_pickup"],
                  });
                  setSaleTitle("");
                  setSalePrice("");
                  setSaleDescription("");
                  await Promise.all([mySales.refetch(), sales.refetch()]);
                  Alert.alert("Listing published", "Your listing is now under My Listings below and visible to nearby buyers.");
                } catch (err) {
                  const msg = err instanceof Error ? err.message : tr("failed");
                  setSaleError(msg);
                } finally {
                  setSaleBusy(false);
                }
              }}
            >
              <Text style={[styles.bookText, { textAlign: "center" }]}>{saleBusy ? "Publishing..." : "Publish sale listing"}</Text>
            </Pressable>
          </View>

          <Text style={styles.catText}>My Sale Listings ({mySales.data?.listings.length ?? 0})</Text>
          {mySales.isLoading && <ActivityIndicator color="#007A6E" />}
          {mySales.isSuccess && (mySales.data?.listings.length ?? 0) === 0 && (
            <View style={[styles.card, styles.cardBody]}>
              <Text style={styles.locText}>You have not posted any equipment for sale yet.</Text>
            </View>
          )}
          {mySales.data?.listings.map((listing) => (
            <View key={listing.id} style={[styles.card, styles.cardBody]}>
              <View style={styles.badgeRow}>
                <Text style={styles.title}>{listing.title}</Text>
                <Text style={styles.distBadge}>{listing.saleStatus}</Text>
              </View>
              {listing.sale?.pricePaise != null && (
                <Text style={styles.price}>{formatINR(listing.sale.pricePaise)}</Text>
              )}
              <Text style={styles.locText}>{listing.villageName ?? listing.villageCode} · {listing.category}</Text>
              {listing.saleStatus === "published" && (
                <Chip
                  label="Mark sold"
                  onPress={async () => {
                    await farmwiseApi.updateSaleListing(listing.id, { action: "sold", termsVersion: listing.termsVersion });
                    await Promise.all([mySales.refetch(), sales.refetch()]);
                  }}
                />
              )}
            </View>
          ))}
        </>}

        {market === "rent" && browsing && <>
          <Text style={styles.catText}>{tr("farmPin")}{field ? ` · ${field.name}` : ""}</Text>
          {!fields.isFetching && !field?.hasSavedPin && <View style={[styles.card, styles.cardBody]}>
            <Text style={styles.locText}>{tr("pinHelp")}</Text>
            <Pressable accessibilityRole="button" style={styles.bookBtn} onPress={() => {
              if (!user) router.push("/auth");
              else if (field) router.push({ pathname: "/farm-location", params: { fieldId: field.id } });
              else router.push({ pathname: "/(tabs)/farm", params: { add: "1" } });
            }}><Text style={styles.bookText}>{tr("setFarm")}</Text></Pressable>
          </View>}
          <View style={styles.catRow}>
            <Chip label={tr("any")} chosen={!filterMode} onPress={() => setFilterMode("")} />
            {MODES.map(([item]) => <Chip key={item} label={tr(item)} chosen={filterMode === item} onPress={() => setFilterMode(item)} />)}
          </View>
          <GuidanceTarget id="rental_filters">
            {origin ? (
              <View style={styles.catRow}>
                <Chip label={tr("under5Km")} chosen={radiusKm === "5"} onPress={() => setRadiusKm("5")} />
                <Chip label={tr("under10Km")} chosen={radiusKm === "10"} onPress={() => setRadiusKm("10")} />
              </View>
            ) : <View />}
          </GuidanceTarget>
          {assetsQuery.isFetching && <ActivityIndicator color="#007A6E" />}
          {assetsQuery.error && <Text accessibilityRole="alert" style={styles.locText}>{tr("failed")}</Text>}
          {origin && <Text style={styles.catText}>{tr("results")} · {radiusKm === "5" ? tr("under5Km") : tr("under10Km")}</Text>}
          {assetsQuery.isSuccess && !rawAssets.length && <Text style={styles.locText}>{tr("noResults")}</Text>}

          {view === "map" && (() => {
            const mapOrigin: Coordinates = origin ?? (field?.village?.centroid ? [field.village.centroid.lon, field.village.centroid.lat] : [75.34, 19.88]);
            return <>
              {!origin && (
                <Text style={styles.locText}>Showing approximate village area. Tap &quot;Set farm location&quot; above to save your exact field pin.</Text>
              )}
              <RentalFieldMap origin={mapOrigin} radiusKm={Number(radiusKm)} assets={rawAssets} onSelect={(asset) => setMapSelectedId(asset.id)}
                selectedId={mapSelectedId ?? undefined} path={route.data?.road?.path} label={tr("farmPin")} recenterLabel={tr("center")} />
              <Text style={styles.locText}>{tr("mapHelp")}</Text>
              {mapAsset && <View style={[styles.card, styles.cardBody]}>
                <EquipmentSummary asset={mapAsset} />
                {(route.isError || (route.isSuccess && !route.data.road)) && <Text style={styles.locText}>{tr("routeNone")}</Text>}
                <Chip label={tr("details")} onPress={() => openQuote(mapAsset)} />
              </View>}
              {rawAssets.map((asset) => <Chip key={asset.id} label={asset.title} chosen={mapSelectedId === asset.id} onPress={() => setMapSelectedId(asset.id)} />)}
            </>;
          })()}
          {view === "list" && (
            <GuidanceTarget id="rental_listings">
              <View style={{ gap: 12 }}>
                {rawAssets.map((asset, index) => (
            <Animated.View key={asset.id} entering={reduced ? undefined : FadeInDown.duration(280).delay(index * 40)} style={styles.card}>
              <View style={styles.photoWrap}>
                <Image source={asset.category === "tractor" ? require("../../assets/images/equip-tractor.jpg") : require("../../assets/images/equip_pump.jpg")} style={styles.photo} resizeMode="cover" />
              </View>
              <View style={styles.cardBody}>
                <View style={styles.badgeRow}>
                  {asset.isDemoListing && <ProvenanceTag kind="demo" />}
                </View>
                <EquipmentSummary asset={asset} />
                <Pressable accessibilityRole="button" onPress={() => { setMapSelectedId(asset.id); openQuote(asset); }} style={styles.bookBtn}><Text style={styles.bookText}>{tr("details")}</Text></Pressable>
              </View>
            </Animated.View>
                ))}
              </View>
            </GuidanceTarget>
          )}
        </>}

        {market === "rent" && view === "bookings" && <>
          {bookings.isPending && <ActivityIndicator color="#007A6E" />}
          {bookings.error && <Text accessibilityRole="alert" style={styles.locText}>{bookings.error.message}</Text>}
          {bookings.data?.bookings.length === 0 && <Text style={styles.locText}>No rental bookings yet.</Text>}
          {bookings.data?.bookings.map((booking) => {
            const isOwner = user?.id === booking.ownerId;
            const legs = user?.id === booking.ownerId || user?.id === booking.renterId ? bookingTrackingLinks(booking.transport?.mode, booking.state) : [];
            const actions: [RentalAction, string][] = [];
            if (booking.state === "REQUESTED" && isOwner) actions.push(["accept", "Accept"], ["decline", "Decline"]);
            if (["REQUESTED", "CONFIRMED"].includes(booking.state)) actions.push(["cancel", "Cancel"]);
            if (booking.state === "CONFIRMED" && !booking.tracking?.delivery) actions.push(["handover", "Confirm handover"]);
            if (booking.state === "ACTIVE" && (!booking.tracking?.collection || booking.tracking.collection.status === "handed_over")) actions.push(["return", "Confirm return"]);
            if (["ACTIVE", "RETURNED"].includes(booking.state)) {
              if (isOwner && booking.paymentAck !== "owner_confirmed") actions.push(["payment_owner_confirmed", "Confirm payment received"]);
              if (!isOwner && booking.paymentAck === "unreported") actions.push(["payment_renter_reported", "Mark payment sent"]);
            }
            return <View key={booking.id} style={[styles.card, styles.cardBody]}>
              <View style={styles.badgeRow}>
                <Text style={styles.title}>{booking.assetTitle}</Text>
              </View>
              <View style={styles.badgeRow}>
                <Text style={styles.distBadge}>{booking.state.toLowerCase()}</Text>
                <Text style={styles.catText}>{booking.startDate} → {booking.endDate}</Text>
              </View>
              <Text style={styles.locText}>{formatINR(booking.eligibility.cashDuePaise)} {tr("payable").toLowerCase()}{booking.transport ? ` · ${tr(booking.transport.mode)}` : ""}</Text>
              {legs.map((leg) => (
                <Pressable
                  key={leg}
                  accessibilityRole="button"
                  style={styles.bookBtn}
                  onPress={() => router.push({ pathname: "/tracking/[id]", params: { id: booking.id, leg } })}
                >
                  <Text style={[styles.bookText, { textAlign: "center" }]}>
                    {tr(isOwner ? leg === "delivery" ? "manage" : "manageCollection" : leg === "delivery" ? "tracking" : "trackCollection")}
                    {booking.tracking?.[leg] ? ` · ${tr(booking.tracking[leg]!.status)}` : ""}
                  </Text>
                </Pressable>
              ))}
              <View style={styles.catRow}>{actions.map(([action, label]) => <Pressable key={action} disabled={Boolean(bookingBusy)} style={styles.catPill}
                onPress={() => Alert.alert(label, booking.assetTitle, [{ text: "Back", style: "cancel" }, { text: label, onPress: () => void bookingAction(booking, action) }])}>
                <Text style={styles.catText}>{label}</Text>
              </Pressable>)}</View>
            </View>;
          })}
        </>}

        {market === "rent" && view === "transport" && owner && <>
          <Chip label={newListing ? "Close new listing" : "Add equipment"} chosen={newListing} onPress={() => setNewListing((open) => !open)} />
          {newListing && <View style={styles.card}><NewListing onDone={() => {
            setNewListing(false);
            void ownerListings.refetch();
            invalidateRentalData();
          }} /></View>}
          {ownerListings.error && <Text accessibilityRole="alert" style={styles.locText}>{ownerListings.error.message}</Text>}
          {ownerListings.data?.assets.filter((asset) => asset.ownerId === user?.id).map((asset) => (
            <View key={asset.id} style={styles.card}>
              {locationId === asset.id ? <>
                <EquipmentLocationEditor asset={asset} onDone={() => {
                  setLocationId(null);
                  invalidateRentalData();
                  void ownerListings.refetch();
                }} />
                <Chip label={tr("close")} onPress={() => setLocationId(null)} />
              </> : <View style={styles.cardBody}>
                {!asset.publicLocation && <Text style={styles.locText}>{tr("distanceUnknown")}</Text>}
                <Chip label={tr("locationEditor")} onPress={() => { setEditingId(null); setLocationId(asset.id); }} />
              </View>}
              {editingId === asset.id
                ? <TransportEditor asset={asset} onSave={async (policy) => {
                  await farmwiseApi.updateRentalTransport(asset, policy);
                  setEditingId(null);
                  void ownerListings.refetch();
                  invalidateRentalData();
                }} />
                : <View style={styles.cardBody}><Text style={styles.title}>{asset.title}</Text><Chip label="Edit transport" onPress={() => setEditingId(asset.id)} /></View>}
            </View>
          ))}
        </>}
      </ScrollView>

      <Modal visible={selected !== null} animationType="slide" onRequestClose={() => { if (!busy) setSelected(null); }}>
        <View style={[styles.container, { paddingTop: Math.max(insets.top + 8, 16) }]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.title, { flex: 1 }]} numberOfLines={1}>{selected?.title}</Text>
            <Pressable disabled={busy} onPress={() => setSelected(null)} accessibilityLabel={tr("close")} style={styles.closeIconBtn}>
              <X size={20} color="#062756" />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom + 24, 32) }]}>
            {selected && <>
              <Text style={styles.catText}>Step 1 · Select rental dates</Text>
              <DateFields start={start} end={end} setStart={(date) => { setStart(date); setQuote(null); }}
                setEnd={(date) => { setEnd(date); setQuote(null); }} busy={busy} />
              <Text style={styles.catText}>Step 2 · {tr("transportQuestion")}</Text>
              <View style={styles.catRow}>
                {(selected.transportModes.length ? selected.transportModes : ["delivery_collection"] as const).map((option) =>
                  <Chip key={option} label={tr(option)} chosen={mode === option} onPress={() => {
                    if (!busy) { setMode(option); setQuote(null); }
                  }} />)}
              </View>
              {quote && <Receipt quote={quote} />}
              {quote && quote.eligibility.refundableDepositPaise > 0 && (
                <Text style={[styles.locText, { color: "#007A6E" }]}>{tr("depositReturned")}</Text>
              )}
              {quote && params.planId && params.replaceLineId && <Text style={styles.locText}>After confirmation this rental replaces the selected equipment estimate in your budget.</Text>}
              {formError !== "" && <Text accessibilityRole="alert" style={{ color: "#B91C1C" }}>{formError}</Text>}
              {quote && <Text style={styles.locText}>Sending the request accepts these charges. Dates are reserved only after the owner accepts.</Text>}
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => void submitQuote()} style={[styles.bookBtn, { minHeight: 48, justifyContent: "center" }, busy && { opacity: 0.5 }]}>
                {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={[styles.bookText, { textAlign: "center", fontSize: 15 }]}>{tr(quote ? "requestBooking" : "checkPrice")}</Text>}
              </Pressable>
            </>}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8F6" },
  scroll: { padding: 14, gap: 12, paddingBottom: 32 },
  catRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  catPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCE7E1",
  },
  catPillActive: { backgroundColor: "#062756", borderColor: "#062756" },
  catText: { fontSize: 12, fontWeight: "600", color: "#334E68" },
  catTextActive: { color: "#FFFFFF" },
  search: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: "#062756",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#DCE7E1",
  },
  photoWrap: { position: "relative" },
  photo: { width: "100%", height: 155 },
  saveBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: "#57B809",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  saveBadgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  cardBody: { padding: 14, gap: 8 },
  badgeRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  distBadge: { fontSize: 11, fontWeight: "700", color: "#007A6E", backgroundColor: "#E0F2EF", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  title: { fontSize: 17, fontWeight: "700", color: "#062756" },
  locRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  locText: { fontSize: 12, color: "#5C728A" },
  priceBox: {
    backgroundColor: "#F4F8F6",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    padding: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  price: { fontSize: 18, fontWeight: "800", color: "#062756" },
  medianText: { fontSize: 11, color: "#5C728A" },
  bookBtn: { backgroundColor: "#007A6E", paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12 },
  bookText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#DCE7E1",
  },
  closeIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#F4F8F6",
    alignItems: "center",
    justifyContent: "center",
  },
});
