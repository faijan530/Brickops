import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { MotionView, PressableMotion } from '../motion';
import { IconChevronRight } from './BrickIcons';

export interface BrickScreenHeaderProps {
  title: string;
  subtitle?: string;
  illustration?: React.ReactNode;
  rightAction?: React.ReactNode;
  showBack?: boolean;
  onBack?: () => void;
  style?: StyleProp<ViewStyle>;
  delay?: number;
  variant?: 'mint' | 'plain';
  titleStyle?: StyleProp<TextStyle>;
  subtitleStyle?: StyleProp<TextStyle>;
}

export function BrickScreenHeader({
  title,
  subtitle,
  illustration,
  rightAction,
  showBack = false,
  onBack,
  style,
  delay = 0,
  variant = 'mint',
  titleStyle,
  subtitleStyle,
}: BrickScreenHeaderProps) {
  const handleBack = onBack ?? (() => router.back());
  const isPlain = variant === 'plain';

  return (
    <MotionView delay={delay} duration={260} translateY={6}>
      <View style={[isPlain ? styles.plainContainer : styles.headerContainer, style]}>
        {showBack && (
          <PressableMotion
            style={styles.backButton}
            scaleOnPress={0.92}
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <View style={styles.backIconWrapper}>
              <IconChevronRight size={20} color="#0F172A" />
            </View>
          </PressableMotion>
        )}
        <View style={isPlain ? styles.plainTextCol : styles.headerTextCol}>
          {isPlain ? (
            <View style={styles.plainTopRow}>
              <Text style={[styles.plainTitle, titleStyle]} numberOfLines={2}>
                {title}
              </Text>
              {rightAction ? (
                <View style={styles.headerRightActionWrapper}>{rightAction}</View>
              ) : null}
            </View>
          ) : (
            <Text style={[styles.headerTitle, titleStyle]} numberOfLines={2}>
              {title}
            </Text>
          )}
          {subtitle ? (
            <Text
              style={[isPlain ? styles.plainSubtitle : styles.headerSubtitle, subtitleStyle]}
              numberOfLines={3}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>

        {!isPlain && illustration ? (
          <View style={styles.headerIllustrationWrapper}>
            {illustration}
          </View>
        ) : !isPlain && rightAction ? (
          <View style={styles.headerRightActionWrapper}>
            {rightAction}
          </View>
        ) : null}
      </View>
    </MotionView>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: '#C8EAD9',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 22,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 112,
  },
  plainContainer: {
    backgroundColor: 'transparent',
    paddingHorizontal: 0,
    paddingTop: 2,
    paddingBottom: 0,
    marginBottom: 22,
    minHeight: 0,
  },
  plainTextCol: {
    width: '100%',
  },
  plainTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  plainTitle: {
    color: '#07152F',
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  plainSubtitle: {
    color: '#64748B',
    fontSize: 15,
    fontWeight: '400',
    lineHeight: 21,
    marginTop: 8,
  },
  backButton: {
    marginRight: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIconWrapper: {
    transform: [{ rotate: '180deg' }],
  },
  headerTextCol: {
    flex: 1,
    paddingRight: 8,
  },
  headerTitle: {
    color: '#0F172A',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 5,
  },
  headerSubtitle: {
    color: '#334155',
    fontSize: 13.5,
    lineHeight: 19.5,
    fontWeight: '500',
  },
  headerIllustrationWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRightActionWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
