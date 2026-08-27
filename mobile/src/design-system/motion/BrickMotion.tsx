import React, { useEffect, useState, type PropsWithChildren } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  type PressableProps,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';

/**
 * Hook to detect whether the user has requested reduced motion.
 */
export function useReducedMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    });

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        if (mounted) setReduceMotion(enabled);
      }
    );

    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  return reduceMotion;
}

interface MotionViewProps extends PropsWithChildren {
  delay?: number;
  duration?: number;
  translateY?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Staged entrance animation wrapper for dashboard sections.
 * Animates opacity (0 -> 1) and translateY (default 8px -> 0px) using GPU-accelerated native driver.
 */
export function MotionView({
  children,
  delay = 0,
  duration = 240,
  translateY = 8,
  style,
}: MotionViewProps) {
  const reduceMotion = useReducedMotion();
  const [opacityAnim] = useState(() => new Animated.Value(0));
  const [translateYAnim] = useState(() => new Animated.Value(translateY));

  useEffect(() => {
    if (reduceMotion) {
      opacityAnim.setValue(1);
      translateYAnim.setValue(0);
      return;
    }

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(translateYAnim, {
          toValue: 0,
          duration,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }, delay);

    return () => clearTimeout(timer);
  }, [delay, duration, opacityAnim, translateYAnim, reduceMotion]);

  if (reduceMotion) {
    return <View style={style}>{children}</View>;
  }

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: opacityAnim,
          transform: [{ translateY: translateYAnim }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

interface PressableMotionProps extends Omit<PressableProps, 'style'> {
  scaleOnPress?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Pressable wrapper with subtle, restrained touch-down scaling (scale ~0.985)
 * for a premium tactile feedback.
 */
export function PressableMotion({
  children,
  scaleOnPress = 0.985,
  style,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: PressableMotionProps) {
  const reduceMotion = useReducedMotion();
  const [scaleAnim] = useState(() => new Animated.Value(1));

  const handlePressIn = (e: any) => {
    if (!disabled && !reduceMotion) {
      Animated.timing(scaleAnim, {
        toValue: scaleOnPress,
        duration: 110,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    }
    onPressIn?.(e);
  };

  const handlePressOut = (e: any) => {
    if (!disabled && !reduceMotion) {
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 150,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    }
    onPressOut?.(e);
  };

  if (reduceMotion) {
    return (
      <Pressable disabled={disabled} style={style} {...rest}>
        {children}
      </Pressable>
    );
  }

  return (
    <AnimatedPressable
      disabled={disabled}
      style={[
        style,
        {
          transform: [{ scale: scaleAnim }],
        },
      ]}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}

interface ExpandableMotionViewProps extends PropsWithChildren {
  expanded: boolean;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Animated expand/collapse container with smooth opacity and vertical translation.
 */
export function ExpandableMotionView({
  children,
  expanded,
  duration = 220,
  style,
}: ExpandableMotionViewProps) {
  const reduceMotion = useReducedMotion();
  const [animValue] = useState(() => new Animated.Value(expanded ? 1 : 0));

  useEffect(() => {
    if (reduceMotion) {
      animValue.setValue(expanded ? 1 : 0);
      return;
    }

    Animated.timing(animValue, {
      toValue: expanded ? 1 : 0,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [expanded, duration, animValue, reduceMotion]);

  if (reduceMotion) {
    return expanded ? <View style={style}>{children}</View> : null;
  }

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: animValue,
          transform: [
            {
              translateY: animValue.interpolate({
                inputRange: [0, 1],
                outputRange: [-6, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
