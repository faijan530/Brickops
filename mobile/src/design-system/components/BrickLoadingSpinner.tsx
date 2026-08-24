import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from '../motion/BrickMotion';

export interface BrickLoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | number;
  color?: string;
  trackColor?: string;
  style?: StyleProp<ViewStyle>;
}

const SIZE_MAP = {
  sm: { diameter: 18, borderWidth: 2 },
  md: { diameter: 26, borderWidth: 2.5 },
  lg: { diameter: 34, borderWidth: 3 },
};

/**
 * A polished, lightweight circular ring loading indicator for BrickOps.
 */
export function BrickLoadingSpinner({
  size = 'md',
  color = '#0D8A58',
  trackColor = '#E2E8F0',
  style,
}: BrickLoadingSpinnerProps) {
  const reduceMotion = useReducedMotion();
  const [rotateAnim] = useState(() => new Animated.Value(0));

  const { diameter, borderWidth } = typeof size === 'number'
    ? { diameter: size, borderWidth: Math.max(1.5, size * 0.1) }
    : SIZE_MAP[size];

  useEffect(() => {
    if (reduceMotion) return;

    const animation = Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    animation.start();

    return () => animation.stop();
  }, [rotateAnim, reduceMotion]);

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View
      style={[
        styles.container,
        { width: diameter, height: diameter },
        style,
      ]}
      accessibilityRole="progressbar"
    >
      <Animated.View
        style={[
          styles.spinner,
          {
            width: diameter,
            height: diameter,
            borderRadius: diameter / 2,
            borderWidth,
            borderColor: trackColor,
            borderTopColor: color,
            borderRightColor: color,
            transform: reduceMotion ? [] : [{ rotate: spin }],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinner: {
    backgroundColor: 'transparent',
  },
});
