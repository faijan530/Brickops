import React from 'react';
import { StyleSheet, Text, View, Image, type StyleProp, type ViewStyle } from 'react-native';
import { MotionView } from '../motion';
import { IconBrickOpsLogo } from './BrickIcons';

export interface BrickBrandFooterProps {
  slogan?: string;
  delay?: number;
  bottomOffset?: number;
  marginBottom?: number;
  style?: StyleProp<ViewStyle>;
}

export function BrickBrandFooter({
  slogan = 'Smarter operations.\nStronger tomorrow.',
  delay = 100,
  bottomOffset = 12,
  marginBottom = 68,
  style,
}: BrickBrandFooterProps) {
  return (
    <MotionView
      delay={delay}
      duration={260}
      translateY={8}
      style={[styles.motionWrapper, style]}
    >
      <View style={[styles.brandContainer, { marginBottom }]}>
        {/* Right/Background: Clean Transparent Factory Image Sits Flush on Bottom Bar */}
        <View style={styles.factoryImageWrapper} pointerEvents="none">
          <Image
            source={require('../../../assets/images/accounts_factory.png')}
            style={styles.factoryImage}
            resizeMode="cover"
          />
        </View>

        {/* Left: Brand Name & Slogan (Anchored cleanly at base of footer) */}
        <View style={[styles.brandTextWrapper, { bottom: bottomOffset }]}>
          <View style={styles.brandLogoRow}>
            <IconBrickOpsLogo size={24} color="#0D8A58" />
            <View style={styles.brandNameRow}>
              <Text style={styles.brandNameDark}>Brick</Text>
              <Text style={styles.brandNameGreen}>Ops</Text>
            </View>
          </View>
          <Text style={styles.brandSlogan}>{slogan}</Text>
        </View>
      </View>
    </MotionView>
  );
}

const styles = StyleSheet.create({
  motionWrapper: {
    marginTop: 'auto',
    width: '100%',
  },
  brandContainer: {
    height: 185,
    marginHorizontal: -20,
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
  },
  brandTextWrapper: {
    position: 'absolute',
    left: 20,
    zIndex: 2,
    gap: 6,
  },
  brandLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandNameDark: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  brandNameGreen: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0D8A58',
    letterSpacing: -0.4,
  },
  brandSlogan: {
    fontSize: 13.5,
    lineHeight: 19,
    color: '#64748B',
    fontWeight: '500',
  },
  factoryImageWrapper: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  factoryImage: {
    width: '100%',
    height: '100%',
  },
});
