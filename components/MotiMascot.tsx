import React, { useEffect } from "react";
import { View } from "react-native";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

export function MotiMascot({ active = false, size = 54 }: { active?: boolean; size?: number }) {
  const reducedMotion = useReducedMotion();
  const floatY = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      floatY.value = 0;
      return;
    }
    floatY.value = withRepeat(
      withSequence(
        withTiming(active ? -6 : -4, { duration: active ? 450 : 1200, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: active ? 450 : 1200, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, [active, reducedMotion, floatY]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }],
  }));

  return (
    <Animated.View style={animStyle}>
      <View style={{ width: size, height: size }}>
        {/* Cute Chidiya / FarmWise Mascot (Matches Website) */}
        <Svg width={size} height={size} viewBox="0 0 88 86" fill="none">
          <Ellipse cx="44" cy="79" rx="18" ry="3.5" fill="#062756" fillOpacity="0.16" />
          {/* Little Orange Legs */}
          <Path d="M36 68 V76 M36 76 L32 78 M36 76 L40 78" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" />
          <Path d="M52 68 V76 M52 76 L48 78 M52 76 L56 78" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" />
          {/* Leaf Sprout Crest */}
          <Path d="M44 21 V12" stroke="#062756" strokeWidth="2.3" strokeLinecap="round" />
          <Path d="M44 13 C44 7, 53 6, 56 10 C53 14, 46 14, 44 13 Z" fill="#57B809" stroke="#062756" strokeWidth="1.8" />
          {/* Cute Rounded White Body + Teal Wing */}
          <Circle cx="44" cy="46" r="24" fill="#FFFFFF" stroke="#062756" strokeWidth="2.5" />
          <Path d="M58 42 C66 44, 68 54, 58 58 C53 54, 53 46, 58 42 Z" fill="#007A6E" stroke="#062756" strokeWidth="2" />
          {/* Navy Visor & Expressive Eyes */}
          <Path d="M27 36 C27 30, 61 30, 61 36 L61 44 C61 50, 27 50, 27 44 Z" fill="#062756" />
          <Circle cx="36" cy="40" r="3" fill="#C7EE94" />
          <Circle cx="52" cy="40" r="3" fill="#C7EE94" />
          {/* Little Golden Beak / Smile */}
          <Path d="M41 47 L44 51 L47 47 Z" fill="#D6AA59" stroke="#062756" strokeWidth="1.5" />
        </Svg>
      </View>
    </Animated.View>
  );
}
