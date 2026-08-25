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
            <View style={styles.headerTitleRow}>
              {showBack && (
                <PressableMotion
                  style={styles.backButton}
                  scaleOnPress={0.92}
                  onPress={handleBack}
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                >
                  <View style={styles.backIconWrapper}>
                    <IconChevronRight size={22} color="#0F172A" />
                  </View>
                </PressableMotion>
              )}
              <Text style={[styles.headerTitle, titleStyle]} numberOfLines={2}>
                {title}
              </Text>
            </View>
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
    paddingBottom: 20,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 114,
  },
  plainContainer: {
    backgroundColor: 'transparent',
    paddingHorizontal: 0,
    paddingTop: 2,
    paddingBottom: 0,
    marginBottom: 16,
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
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  plainSubtitle: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 18,
    marginTop: 4,
  },
  backButton: {
    marginRight: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  backIconWrapper: {
    transform: [{ rotate: '180deg' }],
  },
  headerTextCol: {
    flex: 1,
    paddingRight: 8,
    justifyContent: 'center',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  headerTitle: {
    color: '#0F172A',
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.4,
    lineHeight: 34,
  },
  headerSubtitle: {
    color: '#475569',
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '400',
    maxWidth: 210,
  },
  headerIllustrationWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  headerRightActionWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
