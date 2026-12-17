import React, { useEffect, useId } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

export type BannerArtVariant = "farm" | "compare" | "budget" | "rentals" | "soil";

function FloatingBannerSvg({ variant }: { variant: BannerArtVariant }) {
  const reduced = useReducedMotion();
  const floatY = useSharedValue(0);
  const uid = useId().replace(/:/g, "");
  const gLeaf = `${uid}-leaf`;
  const gTeal = `${uid}-teal`;
  const gDeck = `${uid}-deck`;
  const gNavy = `${uid}-navy`;

  useEffect(() => {
    if (reduced) return;
    floatY.value = withRepeat(
      withSequence(
        withTiming(-4, { duration: 1700, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1700, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, [reduced, floatY]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }],
  }));

  return (
    <Animated.View style={animStyle}>
      <Svg width={118} height={76} viewBox="0 0 240 152" fill="none">
        <Defs>
          <LinearGradient id={gLeaf} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#6FD41C" />
            <Stop offset="100%" stopColor="#469D06" />
          </LinearGradient>
          <LinearGradient id={gTeal} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#00AA99" />
            <Stop offset="100%" stopColor="#007368" />
          </LinearGradient>
          <LinearGradient id={gDeck} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="100%" stopColor="#EBF4F0" />
          </LinearGradient>
          <LinearGradient id={gNavy} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#123A74" />
            <Stop offset="100%" stopColor="#062756" />
          </LinearGradient>
        </Defs>

        {variant === "rentals" && (
          <G>
            {/* Isometric Farmland Turf Base + 3D Bevels */}
            <Polygon points="24,102 120,54 216,102 120,144" fill={`url(#${gLeaf})`} />
            <Polygon points="24,102 120,144 120,150 24,108" fill="#469D06" />
            <Polygon points="216,102 120,144 120,150 216,108" fill="#357A04" />
            {/* Furrow lines across field */}
            <Line x1="52" y1="100" x2="102" y2="124" stroke="#8CE542" strokeWidth="1.8" strokeOpacity="0.65" strokeLinecap="round" />
            <Line x1="72" y1="90" x2="122" y2="114" stroke="#8CE542" strokeWidth="1.8" strokeOpacity="0.65" strokeLinecap="round" />
            {/* Teal Irrigation Pipe Run + Couplers along front-right */}
            <Path
              d="M 102 124 L 146 102 L 182 114"
              stroke="#062756"
              strokeWidth="9"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.18}
            />
            <Path
              d="M 102 121 L 146 99 L 182 111"
              stroke="#007A6E"
              strokeWidth="7.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M 104 120 L 146 98 L 180 109"
              stroke="#86EFAC"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.75}
            />
            <Rect x="142" y="93" width="8" height="11" rx="2" fill="#062756" />

            {/* Tractor Ground Shadow */}
            <Ellipse cx="114" cy="96" rx="44" ry="12" fill="#062756" opacity={0.2} />

            {/* Tractor Chassis & Rear Engine Frame */}
            <Path
              d="M 74 66 L 140 66 C 145 66 148 69 149 74 L 151 84 L 74 84 Z"
              fill={`url(#${gNavy})`}
            />
            {/* Green Engine Hood + Top Highlight + Front Grille */}
            <Path
              d="M 108 50 L 143 53 C 147 54 150 57 150 62 L 150 74 L 108 74 Z"
              fill={`url(#${gLeaf})`}
              stroke="#062756"
              strokeWidth="1.8"
            />
            <Line x1="112" y1="54" x2="142" y2="57" stroke="#BEF264" strokeWidth="2.2" strokeLinecap="round" />
            {/* Front Grille Slats & Headlight */}
            <Rect x="144" y="59" width="5" height="13" rx="1.5" fill="#062756" />
            <Circle cx="150" cy="61" r="2.8" fill="#FDE047" stroke="#062756" strokeWidth="1" />
            {/* Exhaust Pipe Stack */}
            <Path d="M 134 52 L 134 38 L 138 35" stroke="#062756" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            {/* Tractor Cab / ROPS Canopy Frame + Windshield */}
            <Path
              d="M 76 66 L 79 38 C 80 35 82 34 85 34 L 104 34 C 107 34 109 36 109 39 L 110 66 Z"
              fill="#FFFFFF"
              stroke="#062756"
              strokeWidth="2.2"
            />
            <Polygon points="83,39 104,39 105,54 81,54" fill="#D5F1EB" stroke="#007A6E" strokeWidth="1.3" />
            {/* Cab Roof Cap */}
            <Rect x="74" y="30" width="38" height="6" rx="3" fill="#007A6E" stroke="#062756" strokeWidth="1.5" />
            {/* Rear Wheel Fender */}
            <Path d="M 65 73 C 66 59 89 59 95 72" stroke="#57B809" strokeWidth="4.5" strokeLinecap="round" />

            {/* Large Rear Agricultural Wheel */}
            <Circle cx="80" cy="82" r="18" fill="#062756" />
            <Circle cx="80" cy="82" r="15.5" fill="none" stroke="#1E4976" strokeWidth="2.2" strokeDasharray="4 3" />
            <Circle cx="80" cy="82" r="10" fill="#007A6E" stroke="#FFFFFF" strokeWidth="1.6" />
            <Circle cx="80" cy="82" r="4" fill="#FFFFFF" />

            {/* Front Steering Wheel */}
            <Circle cx="141" cy="86" r="11" fill="#062756" />
            <Circle cx="141" cy="86" r="6" fill="#007A6E" stroke="#FFFFFF" strokeWidth="1.5" />
            <Circle cx="141" cy="86" r="2.2" fill="#FFFFFF" />

            {/* Verified Savings Shield Badge */}
            <Circle cx="188" cy="42" r="17" fill="#062756" stroke="#FFFFFF" strokeWidth="2.5" />
            <Path d="M 180 42 L 185 47 L 196 36" stroke="#57B809" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </G>
        )}

        {variant === "compare" && (
          <G>
            {/* Isometric Stage Deck */}
            <Polygon points="28,100 120,54 212,100 120,142" fill={`url(#${gDeck})`} stroke="#CBE0D8" strokeWidth="1.4" />
            <Polygon points="28,100 120,142 120,149 28,107" fill="#DCEAE5" />
            <Polygon points="212,100 120,142 120,149 212,107" fill="#C4D8D1" />
            {/* Pillar 1 (Navy) */}
            <Polygon points="60,76 80,66 100,76 80,86" fill="#184785" />
            <Polygon points="60,76 80,86 80,108 60,98" fill="#0D3164" />
            <Polygon points="100,76 80,86 80,108 100,98" fill="#062756" />
            {/* Pillar 2 (Teal - Tallest) */}
            <Polygon points="98,54 118,44 138,54 118,64" fill="#00BA9F" />
            <Polygon points="98,54 118,64 118,106 98,96" fill="#008E7E" />
            <Polygon points="138,54 118,64 118,106 138,96" fill="#007368" />
            {/* Sprout on Tallest Pillar */}
            <Path d="M 118 46 Q 117 34 111 29" stroke="#062756" strokeWidth="2" strokeLinecap="round" />
            <Path d="M 118 46 Q 120 33 127 28" stroke="#062756" strokeWidth="2" strokeLinecap="round" />
            <Ellipse cx="110" cy="28" rx="5.5" ry="2.8" transform="rotate(-25 110 28)" fill="#57B809" />
            <Ellipse cx="127" cy="27" rx="5.5" ry="2.8" transform="rotate(25 127 27)" fill="#007A6E" />
            {/* Pillar 3 (Leaf Green) */}
            <Polygon points="136,68 156,58 176,68 156,78" fill="#7DE02D" />
            <Polygon points="136,68 156,78 156,108 136,98" fill="#5FC210" />
            <Polygon points="176,68 156,78 156,108 176,98" fill="#469D06" />
            {/* Weather Rain Cloud */}
            <Ellipse cx="62" cy="34" rx="22" ry="11" fill="#FFFFFF" stroke="#007A6E" strokeWidth="1.6" />
            <Circle cx="54" cy="28" r="8" fill="#FFFFFF" />
            <Circle cx="68" cy="26" r="9.5" fill="#FFFFFF" />
            <Path d="M 54 47 L 51 55 M 63 47 L 60 55 M 72 47 L 69 55" stroke="#007A6E" strokeWidth="2.2" strokeLinecap="round" />
          </G>
        )}

        {variant === "budget" && (
          <G>
            {/* Isometric Ledger Pad */}
            <Polygon points="30,92 120,46 210,92 120,136" fill={`url(#${gDeck})`} stroke="#CBE0D8" strokeWidth="1.4" />
            <Polygon points="30,92 120,136 120,145 30,101" fill="#DCEAE5" />
            <Polygon points="210,92 120,136 120,145 210,101" fill="#C4D8D1" />
            {/* Ruled Budget Rows */}
            <Line x1="68" y1="88" x2="114" y2="65" stroke="#062756" strokeWidth="2.6" strokeLinecap="round" />
            <Line x1="82" y1="96" x2="128" y2="73" stroke="#007A6E" strokeWidth="2.6" strokeLinecap="round" />
            <Line x1="96" y1="104" x2="142" y2="81" stroke="#57B809" strokeWidth="2.6" strokeLinecap="round" />
            {/* Ascending Profit Bars */}
            <Rect x="136" y="64" width="11" height="24" rx="2.5" fill="#062756" />
            <Rect x="151" y="51" width="11" height="37" rx="2.5" fill="#007A6E" />
            <Rect x="166" y="38" width="11" height="50" rx="2.5" fill="#57B809" />
            {/* Rupee Badge */}
            <Circle cx="60" cy="46" r="17" fill="#062756" stroke="#FFFFFF" strokeWidth="2.2" />
            <SvgText
              x="60"
              y="52"
              textAnchor="middle"
              fill="#86EFAC"
              fontSize="17"
              fontWeight="800"
            >
              ₹
            </SvgText>
          </G>
        )}

        {variant === "soil" && (
          <G>
            {/* Layered 3D Soil Strata Block */}
            <Polygon points="34,88 120,44 206,88 120,128" fill={`url(#${gLeaf})`} />
            <Polygon points="34,88 120,128 120,135 34,95" fill="#469D06" />
            <Polygon points="206,88 120,128 120,135 206,95" fill="#357A04" />
            <Polygon points="34,95 120,135 120,142 34,102" fill="#8D633E" />
            <Polygon points="206,95 120,135 120,142 206,102" fill="#6F4B2D" />
            <Polygon points="34,102 120,142 120,149 34,109" fill="#062756" />
            <Polygon points="206,102 120,142 120,149 206,109" fill="#041A3B" />
            {/* Lab Grid Lines */}
            <Path d="M 76 66 L 164 108 M 76 108 L 164 66" stroke="#FFFFFF" strokeWidth="1.5" strokeOpacity="0.6" />
            {/* Soil Probe / GPS Pin */}
            <Ellipse cx="106" cy="84" rx="15" ry="7" fill="#FFFFFF" fillOpacity="0.32" />
            <Path
              d="M 106 82 C 106 82 121 63 121 51 A 15 15 0 1 0 91 51 C 91 63 106 82 106 82 Z"
              fill="#062756"
              stroke="#FFFFFF"
              strokeWidth="2.2"
            />
            <Circle cx="106" cy="51" r="5.5" fill="#57B809" />
            {/* Lab pH Test Vial on Deck */}
            <Polygon points="150,66 176,53 202,66 176,79" fill={`url(#${gDeck})`} stroke="#CBE0D8" strokeWidth="1.2" />
            <Rect x="169" y="30" width="14" height="34" rx="5" fill="#FFFFFF" stroke="#007A6E" strokeWidth="2" />
            <Rect x="172" y="46" width="8" height="15" rx="2.5" fill="#007A6E" />
            <Rect x="167" y="27" width="18" height="4.5" rx="2" fill="#062756" />
          </G>
        )}

        {variant === "farm" && (
          <G>
            {/* Floating Terraced Farm Island */}
            <Polygon points="30,88 120,42 210,88 120,132" fill="#10366B" />
            <Polygon points="30,88 120,132 120,144 30,100" fill="#0B2A57" />
            <Polygon points="210,88 120,132 120,144 210,100" fill="#062756" />
            <Polygon points="42,86 120,46 198,86 120,124" fill={`url(#${gLeaf})`} />
            {/* Crop Contour Rows */}
            <Path d="M 66 94 Q 112 70 160 76" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity={0.85} />
            <Path d="M 84 104 Q 126 80 176 86" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity={0.7} />
            {/* Irrigation Pond */}
            <Polygon points="46,85 78,69 94,77 62,93" fill={`url(#${gTeal})`} />
            <Circle cx="70" cy="80" r="3" fill="#E0F2EF" />
            {/* Sensor Deck & Antenna */}
            <Polygon points="154,58 180,45 206,58 180,71" fill={`url(#${gDeck})`} stroke="#CBE0D8" strokeWidth="1.2" />
            <Line x1="180" y1="54" x2="180" y2="28" stroke="#062756" strokeWidth="2.4" strokeLinecap="round" />
            <Circle cx="180" cy="26" r="5.5" fill="#007A6E" />
            <Circle cx="180" cy="26" r="2.3" fill="#86EFAC" />
            {/* Active Farm Pin */}
            <Circle cx="50" cy="34" r="10.5" fill="#ECFAD9" stroke="#57B809" strokeWidth="1.8" />
            <Circle cx="50" cy="34" r="4.5" fill="#57B809" />
          </G>
        )}
      </Svg>
    </Animated.View>
  );
}

export function MobileSectionBanner({
  eyebrow,
  title,
  subtitle,
  variant = "farm",
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  variant?: BannerArtVariant;
  children?: React.ReactNode;
}) {
  const reduced = useReducedMotion();

  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.duration(300)}
      style={styles.card}
    >
      <View style={styles.topStripe} />
      <View style={styles.inner}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.eyebrow}>{eyebrow}</Text>
            <Text style={styles.title}>{title}</Text>
          </View>
          <FloatingBannerSvg variant={variant} />
        </View>
        <Text style={styles.subtitle}>{subtitle}</Text>
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    overflow: "hidden",
  },
  topStripe: {
    height: 3.5,
    backgroundColor: "#007A6E",
  },
  inner: { padding: 16, gap: 8 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  eyebrow: { fontSize: 10, fontWeight: "800", color: "#007A6E", textTransform: "uppercase", letterSpacing: 0.7 },
  title: { fontSize: 20, fontWeight: "800", color: "#062756", lineHeight: 26 },
  subtitle: { fontSize: 13, color: "#334E68", lineHeight: 19 },
});
