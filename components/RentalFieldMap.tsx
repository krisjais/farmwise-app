import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, PanResponder, Pressable, Text, View } from "react-native";
import Svg, { Circle, Line, Polyline, Text as MapText } from "react-native-svg";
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

function inverseMercator(wx: number, wy: number, zoom: number): Coordinates {
  const side = TILE * 2 ** zoom;
  const lon = Math.max(-180, Math.min(180, (wx / side) * 360 - 180));
  const n = Math.PI - (2 * Math.PI * wy) / side;
  const lat = Math.max(-85, Math.min(85, (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))));
  return [Number(lon.toFixed(5)), Number(lat.toFixed(5))];
}

function tileUrl(layer: "street" | "satellite", zoom: number, x: number, y: number): string {
  if (layer === "satellite") {
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${y}/${x}`;
  }
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${zoom}/${y}/${x}`;
}

export function RentalFieldMap({
  origin,
  pinCoords,
  radiusKm,
  assets = empty,
  selectedId,
  onSelect,
  onMapPress,
  vehicle,
  path,
  label,
  recenterLabel,
  defaultLayer = "street",
}: {
  origin: Coordinates;
  pinCoords?: Coordinates | null;
  radiusKm?: number;
  assets?: RentalAsset[];
  selectedId?: string;
  onSelect?: (asset: RentalAsset) => void;
  onMapPress?: (coords: Coordinates) => void;
  vehicle?: Coordinates | null;
  path?: Coordinates[] | null;
  label: string;
  recenterLabel: string;
  defaultLayer?: "street" | "satellite";
}) {
  const [width, setWidth] = useState(320);
  const height = 320;
  const [zoom, setZoom] = useState(() => radiusKm ? Math.max(7, Math.min(14, Math.floor(Math.log2(145000 * 310 / (radiusKm * 2000))))) : 13);
  const [offset, setOffset] = useState<Coordinates>([0, 0]);
  const [layer, setLayer] = useState<"street" | "satellite">(defaultLayer);
  const [tileErrors, setTileErrors] = useState(0);
  const [vehicleFrame, setVehicleFrame] = useState<Coordinates | null>(vehicle ?? null);
  const vehicleCentered = useRef(false);
  const lastFrame = useRef<Coordinates | null>(vehicle ?? null);
  const onMapPressRef = useRef(onMapPress);
  onMapPressRef.current = onMapPress;
  const mapBoundsRef = useRef({ left: 0, top: 0, zoom });
  const lng = vehicle?.[0];
  const lat = vehicle?.[1];

  useEffect(() => {
    setOffset([0, 0]);
  }, [origin[0], origin[1]]);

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
    let moved = false;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => Boolean(onMapPressRef.current),
      onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) + Math.abs(gesture.dy) > 6,
      onPanResponderGrant: () => { applied = [0, 0]; moved = false; },
      onPanResponderMove: (_event, gesture) => {
        if (Math.abs(gesture.dx) + Math.abs(gesture.dy) > 6) moved = true;
        const delta: Coordinates = [gesture.dx - applied[0], gesture.dy - applied[1]];
        applied = [gesture.dx, gesture.dy];
        setOffset(([x, y]) => [x - delta[0], y - delta[1]]);
      },
      onPanResponderRelease: (event, gesture) => {
        if (!moved && Math.abs(gesture.dx) + Math.abs(gesture.dy) <= 6 && onMapPressRef.current) {
          const { locationX, locationY } = event.nativeEvent;
          const b = mapBoundsRef.current;
          onMapPressRef.current(inverseMercator(b.left + locationX, b.top + locationY, b.zoom));
        }
      },
    });
  }, []);

  const center = mercator(origin, zoom);
  const left = center[0] + offset[0] - width / 2;
  const top = center[1] + offset[1] - height / 2;
  mapBoundsRef.current = { left, top, zoom };

  const project = (point: Coordinates): Coordinates => {
    const [x, y] = mercator(point, zoom);
    return [x - left, y - top];
  };
  const pixelsPerKm = 1000 * 2 ** zoom / (156543.034 * Math.cos(origin[1] * Math.PI / 180));
  const activePin = pinCoords ?? origin;
  const [farmX, farmY] = project(activePin);
  const tiles = [];
  const span = 2 ** zoom;
  for (let x = Math.floor(left / TILE); x <= Math.floor((left + width) / TILE); x++) {
    for (let y = Math.floor(top / TILE); y <= Math.floor((top + height) / TILE); y++) {
      if (y < 0 || y >= span) continue;
      const wrappedX = ((x % span) + span) % span;
      tiles.push({ x, y, uri: tileUrl(layer, zoom, wrappedX, y) });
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
      {tiles.map((tile) => (
        <Image
          key={`${layer}:${zoom}:${tile.x}:${tile.y}`}
          source={{ uri: tile.uri }}
          onError={() => setTileErrors((n) => n + 1)}
          style={{ position: "absolute", width: TILE, height: TILE, left: tile.x * TILE - left, top: tile.y * TILE - top }}
        />
      ))}
      <Svg width={width} height={height} pointerEvents="box-none" style={{ position: "absolute" }}>
        {tileErrors > 0 && [64, 128, 192, 256].map((p) => (
          <React.Fragment key={p}>
            <Line x1={0} y1={p} x2={width} y2={p} stroke="#C7DEC9" strokeWidth={0.8} strokeDasharray="4,4" />
            <Line x1={p} y1={0} x2={p} y2={height} stroke="#C7DEC9" strokeWidth={0.8} strokeDasharray="4,4" />
          </React.Fragment>
        ))}
        {radiusKm && <Circle cx={farmX} cy={farmY} r={radiusKm * pixelsPerKm} fill="#007A6E" fillOpacity={0.08} stroke="#007A6E" strokeWidth={1.6} />}
        {path && path.length > 1 && <Polyline points={path.map((p) => project(p).join(",")).join(" ")} stroke="#007A6E" strokeWidth={4} fill="none" />}
        <Circle cx={farmX} cy={farmY} r={onMapPress ? 10 : 8} fill="#57B809" stroke="white" strokeWidth={2.5} />
        {onMapPress && <Circle cx={farmX} cy={farmY} r={3.5} fill="#FFFFFF" />}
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
      <View style={{ position: "absolute", top: 8, left: 8, flexDirection: "row", gap: 4 }}>
        {(["street", "satellite"] as const).map((mode) => (
          <Pressable
            key={mode}
            accessibilityRole="button"
            onPress={() => { setTileErrors(0); setLayer(mode); }}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 8,
              backgroundColor: layer === mode ? "#062756" : "rgba(255,255,255,0.92)",
              borderWidth: 1,
              borderColor: "#DCE7E1",
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: "700", color: layer === mode ? "#FFFFFF" : "#062756" }}>
              {mode === "satellite" ? "Satellite" : "Street"}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={{ position: "absolute", top: 8, right: 8, gap: 6 }}>
        {(["+", "−"] as const).map((symbol) => <Pressable key={symbol} accessibilityRole="button" onPress={() => changeZoom(symbol === "+" ? 1 : -1)} style={{ width: 42, height: 42, alignItems: "center", justifyContent: "center", backgroundColor: "white", borderRadius: 10, borderWidth: 1, borderColor: "#DCE7E1" }}><Text style={{ fontSize: 22, color: "#062756", fontWeight: "700" }}>{symbol}</Text></Pressable>)}
      </View>
      <Pressable accessibilityRole="button" onPress={recenter} style={{ position: "absolute", left: 8, bottom: 16, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: "white", borderRadius: 10, borderWidth: 1, borderColor: "#DCE7E1" }}><Text style={{ fontSize: 12, fontWeight: "700", color: "#062756" }}>{recenterLabel}</Text></Pressable>
      <Text style={{ position: "absolute", bottom: 0, right: 0, backgroundColor: "rgba(255,255,255,0.88)", paddingHorizontal: 4, fontSize: 10, color: "#334E68" }}>© Esri ArcGIS</Text>
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#DCE7E1" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#57B809" }} />
        <Text style={{ fontSize: 11, fontWeight: "600", color: "#334E68" }}>{onMapPress ? "Tap map to place farm pin" : "Your farm"}</Text>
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

