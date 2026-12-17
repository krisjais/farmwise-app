import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, PanResponder, Pressable, Text, View } from "react-native";
import Svg, { Circle, Polyline, Text as MapText } from "react-native-svg";
import type { Coordinates, RentalAsset } from "@/types/rentals";

const TILE = 256;
const empty: RentalAsset[] = [];

function fitTrip(origin: Coordinates, vehicle: Coordinates, width: number, height: number) {
  const [farmX, farmY] = mercator(origin, 0);
  const [truckX, truckY] = mercator(vehicle, 0);
  const ratio = Math.min((width - 80) / Math.max(0.000001, Math.abs(truckX - farmX)),
    (height - 80) / Math.max(0.000001, Math.abs(truckY - farmY)));
  const zoom = Math.max(5, Math.min(15, Math.floor(Math.log2(ratio))));
  return { zoom, offset: [(truckX - farmX) * 2 ** (zoom - 1), (truckY - farmY) * 2 ** (zoom - 1)] as Coordinates };
}

function mercator([lon, lat]: Coordinates, zoom: number): Coordinates {
  const side = TILE * 2 ** zoom;
  const sin = Math.sin(Math.max(-85, Math.min(85, lat)) * Math.PI / 180);
  return [(lon + 180) / 360 * side, (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * side];
}

export function RentalFieldMap({ origin, radiusKm, assets = empty, selectedId, onSelect, vehicle, path, label, recenterLabel }: {
  origin: Coordinates; radiusKm?: number; assets?: RentalAsset[]; selectedId?: string; onSelect?: (asset: RentalAsset) => void;
  vehicle?: Coordinates | null; path?: Coordinates[] | null; label: string; recenterLabel: string;
}) {
  const [width, setWidth] = useState(320);
  const height = 320;
  const [zoom, setZoom] = useState(() => radiusKm ? Math.max(7, Math.min(14, Math.floor(Math.log2(145000 * 310 / (radiusKm * 2000))))) : 13);
  const [offset, setOffset] = useState<Coordinates>([0, 0]);
  const [vehicleFrame, setVehicleFrame] = useState<Coordinates | null>(vehicle ?? null);
  const vehicleCentered = useRef(false);
  const lastFrame = useRef<Coordinates | null>(vehicle ?? null);
  const lng = vehicle?.[0];
  const lat = vehicle?.[1];

  useEffect(() => {
    if (lng === undefined || lat === undefined) { vehicleCentered.current = false; return; }
    if (vehicleCentered.current || width < 100) return;
    const framing = fitTrip(origin, [lng, lat], width, height);
    const frame = requestAnimationFrame(() => {
      vehicleCentered.current = true;
      setZoom(framing.zoom);
      setOffset(framing.offset);
    });
    return () => cancelAnimationFrame(frame);
  }, [origin, width, height, lng, lat]);

  useEffect(() => {
    if (lng === undefined || lat === undefined) return;
    const prev = lastFrame.current ?? [lng, lat];
    const start = Date.now();
    let id: number;
    function tick() {
      const fraction = Math.min(1, (Date.now() - start) / 450);
      if (lng === undefined || lat === undefined) return;
      const next: Coordinates = [prev[0] + (lng - prev[0]) * fraction, prev[1] + (lat - prev[1]) * fraction];
      lastFrame.current = next;
      setVehicleFrame(next);
      if (fraction < 1) id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [lng, lat]);

  const pan = useMemo(() => {
    let applied: Coordinates = [0, 0];
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) + Math.abs(gesture.dy) > 8,
      onPanResponderGrant: () => { applied = [0, 0]; },
      onPanResponderMove: (_event, gesture) => {
        const delta: Coordinates = [gesture.dx - applied[0], gesture.dy - applied[1]];
        applied = [gesture.dx, gesture.dy];
        setOffset(([x, y]) => [x - delta[0], y - delta[1]]);
      },
    });
  }, []);
  const center = mercator(origin, zoom);
  const left = center[0] + offset[0] - width / 2;
  const top = center[1] + offset[1] - height / 2;
  const project = (point: Coordinates): Coordinates => {
    const [x, y] = mercator(point, zoom);
    return [x - left, y - top];
  };
  const pixelsPerKm = 1000 * 2 ** zoom / (156543.034 * Math.cos(origin[1] * Math.PI / 180));
  const [farmX, farmY] = project(origin);
  const tiles = [];
  const span = 2 ** zoom;
  for (let x = Math.floor(left / TILE); x <= Math.floor((left + width) / TILE); x++) {
    for (let y = Math.floor(top / TILE); y <= Math.floor((top + height) / TILE); y++) {
      if (y < 0 || y >= span) continue;
      tiles.push({ x, y, uri: `https://tile.openstreetmap.org/${zoom}/${((x % span) + span) % span}/${y}.png` });
    }
  }
  function changeZoom(difference: number) {
    const next = Math.max(5, Math.min(18, zoom + difference));
    const ratio = 2 ** (next - zoom);
    setOffset([offset[0] * ratio, offset[1] * ratio]);
    setZoom(next);
  }
  function recenter() {
    if (vehicle) {
      const framing = fitTrip(origin, vehicle, width, height);
      setZoom(framing.zoom);
      setOffset(framing.offset);
    } else setOffset([0, 0]);
  }
  return <View style={{ backgroundColor: "#E9F3EA", borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: "#DCE7E1" }}>
    <View accessibilityLabel={label} style={{ height, overflow: "hidden" }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} {...pan.panHandlers}>
      {tiles.map((tile) => <Image key={tile.uri + ":" + tile.x} source={{ uri: tile.uri, headers: { "User-Agent": "FarmWise equipment maps" } }}
        style={{ position: "absolute", width: TILE, height: TILE, left: tile.x * TILE - left, top: tile.y * TILE - top }} />)}
      <Svg width={width} height={height} style={{ position: "absolute" }}>
        {radiusKm && <Circle cx={farmX} cy={farmY} r={radiusKm * pixelsPerKm} fill="#007A6E" fillOpacity={0.08} stroke="#007A6E" strokeWidth={1.4} />}
        {path && path.length > 1 && <Polyline points={path.map((p) => project(p).join(",")).join(" ")} stroke="#007A6E" strokeWidth={4} fill="none" />}
        <Circle cx={farmX} cy={farmY} r={8} fill="#007A6E" stroke="white" strokeWidth={2} />
        {assets.map((asset) => {
          if (!asset.publicLocation) return null;
          const [x, y] = project(asset.publicLocation.coordinates);
          const symbol = asset.category === "tractor" ? "T" : asset.category === "pump" ? "P" : asset.category === "pipes" ? "I" : "E";
          return <React.Fragment key={asset.id}>
            <Circle cx={x} cy={y} r={16} fill={selectedId === asset.id ? "#007A6E" : "#062756"} stroke="white" strokeWidth={2.5} onPress={() => onSelect?.(asset)} />
            <MapText x={x} y={y + 4} fill="white" fontSize={12} fontWeight="bold" textAnchor="middle" onPress={() => onSelect?.(asset)}>{symbol}</MapText>
          </React.Fragment>;
        })}
        {vehicle && vehicleFrame && <Circle cx={project(vehicleFrame)[0]} cy={project(vehicleFrame)[1]} r={11} fill="#062756" stroke="white" strokeWidth={3} />}
      </Svg>
      <View style={{ position: "absolute", top: 8, right: 8, gap: 6 }}>
        {(["+", "−"] as const).map((symbol) => <Pressable key={symbol} accessibilityRole="button" onPress={() => changeZoom(symbol === "+" ? 1 : -1)} style={{ width: 42, height: 42, alignItems: "center", justifyContent: "center", backgroundColor: "white", borderRadius: 10, borderWidth: 1, borderColor: "#DCE7E1" }}><Text style={{ fontSize: 22, color: "#062756", fontWeight: "700" }}>{symbol}</Text></Pressable>)}
      </View>
      <Pressable accessibilityRole="button" onPress={recenter} style={{ position: "absolute", left: 8, bottom: 16, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: "white", borderRadius: 10, borderWidth: 1, borderColor: "#DCE7E1" }}><Text style={{ fontSize: 12, fontWeight: "700", color: "#062756" }}>{recenterLabel}</Text></Pressable>
      <Text style={{ position: "absolute", bottom: 0, right: 0, backgroundColor: "rgba(255,255,255,0.88)", paddingHorizontal: 4, fontSize: 10, color: "#334E68" }}>© OpenStreetMap</Text>
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#DCE7E1" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#007A6E" }} />
        <Text style={{ fontSize: 11, fontWeight: "600", color: "#334E68" }}>Your farm</Text>
      </View>
      {assets.length > 0 && (
        <Text style={{ fontSize: 11, fontWeight: "600", color: "#334E68" }}>T Tractor · P Pump · I Pipes</Text>
      )}
      {vehicle && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#062756" }} />
          <Text style={{ fontSize: 11, fontWeight: "600", color: "#334E68" }}>Delivery vehicle</Text>
        </View>
      )}
    </View>
  </View>;
}

