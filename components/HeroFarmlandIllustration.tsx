import React, { useEffect } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polygon, Stop } from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

export function HeroFarmlandIllustration() {
  const reduced = useReducedMotion();
  const translateY = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    translateY.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1800, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, [reduced, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={[{ alignItems: "center", marginVertical: 4 }, animStyle]}>
      <View style={{ width: 200, height: 124 }}>
        <Svg width={200} height={124} viewBox="0 0 240 148" fill="none">
          <Defs>
            <LinearGradient id="fwIsoLeaf" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#6AD016" />
              <Stop offset="100%" stopColor="#4EA808" />
            </LinearGradient>
            <LinearGradient id="fwIsoTeal" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#00A696" />
              <Stop offset="100%" stopColor="#007A6E" />
            </LinearGradient>
            <LinearGradient id="fwIsoDeck" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#FFFFFF" />
              <Stop offset="100%" stopColor="#EDF6F2" />
            </LinearGradient>
          </Defs>

          {/* Soil / Plot Base Prism */}
          <Polygon points="32,86 120,42 208,86 120,130" fill="#10366B" />
          <Polygon points="32,86 120,130 120,142 32,98" fill="#0B2A57" />
          <Polygon points="208,86 120,130 120,142 208,98" fill="#062756" />
          <Polygon points="44,84 120,46 196,84 120,122" fill="url(#fwIsoLeaf)" />

          {/* Furrow Crop Rows */}
          <Path d="M 68 92 Q 112 68 158 74" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
          <Path d="M 84 102 Q 126 78 174 84" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
          <Path d="M 102 110 Q 140 90 184 94" fill="none" stroke="#ECFAD9" strokeWidth="2" strokeLinecap="round" opacity="0.6" />

          {/* Water Tank / Irrigation Pond */}
          <Polygon points="48,84 78,69 92,76 62,91" fill="url(#fwIsoTeal)" />
          <Circle cx="70" cy="79" r="3" fill="#E0F2EF" />

          {/* Weather & Soil Sensor Node */}
          <Polygon points="154,58 178,46 202,58 178,70" fill="url(#fwIsoDeck)" stroke="#CBE0D8" strokeWidth="1.2" />
          <Polygon points="154,58 178,70 178,80 154,68" fill="#DFECE7" />
          <Polygon points="202,58 178,70 178,80 202,68" fill="#C7DCD4" />
          <Line x1="178" y1="54" x2="178" y2="30" stroke="#062756" strokeWidth="2.2" strokeLinecap="round" />
          <Circle cx="178" cy="28" r="5" fill="#007A6E" />
          <Circle cx="178" cy="28" r="2.2" fill="#86EFAC" />

          {/* Growing Sprouts */}
          <Path d="M 96 76 Q 94 64 88 60" stroke="#062756" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <Path d="M 96 76 Q 99 63 105 60" stroke="#062756" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <Path d="M 122 68 Q 120 55 114 51" stroke="#062756" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <Path d="M 122 68 Q 125 54 131 51" stroke="#062756" strokeWidth="1.8" strokeLinecap="round" fill="none" />

          {/* Accent Halo Dot */}
          <Circle cx="46" cy="40" r="8" stroke="#57B809" strokeWidth="1.5" fill="#ECFAD9" />
          <Circle cx="46" cy="40" r="3" fill="#57B809" />
        </Svg>
      </View>
    </Animated.View>
  );
}
