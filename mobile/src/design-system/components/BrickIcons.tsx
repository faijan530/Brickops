import React from 'react';
import { type ColorValue, Image, Text, View } from 'react-native';

interface IconProps {
  size?: number;
  color?: ColorValue | string;
}

/**
 * 1. Trending Up (Sales)
 * Zig-zag trending line with arrowhead
 */
export function IconTrendingUp({ size = 24, color = '#10B981' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Baseline / trend line segments */}
      <View
        style={{
          position: 'absolute',
          left: size * 0.1,
          bottom: size * 0.28,
          width: size * 0.32,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
          transform: [{ rotate: '-25deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: size * 0.32,
          bottom: size * 0.34,
          width: size * 0.28,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
          transform: [{ rotate: '35deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: size * 0.48,
          bottom: size * 0.44,
          width: size * 0.38,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
          transform: [{ rotate: '-45deg' }],
        }}
      />
      {/* Arrow tip top */}
      <View
        style={{
          position: 'absolute',
          right: size * 0.1,
          top: size * 0.16,
          width: size * 0.28,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
        }}
      />
      {/* Arrow tip right */}
      <View
        style={{
          position: 'absolute',
          right: size * 0.1,
          top: size * 0.16,
          width: stroke,
          height: size * 0.28,
          backgroundColor: color,
          borderRadius: stroke / 2,
        }}
      />
    </View>
  );
}

/**
 * 2. Wallet (Collections & Cashier Balance)
 * Modern rounded wallet with clasp
 */
export function IconWallet({ size = 24, color = '#10B981' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Main body */}
      <View
        style={{
          width: size * 0.86,
          height: size * 0.66,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.16,
          justifyContent: 'center',
        }}
      >
        {/* Top subtle seam */}
        <View
          style={{
            position: 'absolute',
            top: size * 0.12,
            left: 0,
            right: 0,
            height: stroke,
            backgroundColor: color,
            opacity: 0.25,
          }}
        />
        {/* Snap tab */}
        <View
          style={{
            position: 'absolute',
            right: -stroke,
            width: size * 0.3,
            height: size * 0.28,
            borderWidth: stroke,
            borderColor: color,
            borderTopLeftRadius: size * 0.1,
            borderBottomLeftRadius: size * 0.1,
            backgroundColor: '#FFFFFF',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              width: size * 0.08,
              height: size * 0.08,
              borderRadius: size * 0.04,
              backgroundColor: color,
            }}
          />
        </View>
      </View>
    </View>
  );
}

/**
 * 3. User (Customer Due)
 * Clean outline user
 */
export function IconUser({ size = 24, color = '#F97316' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Head */}
      <View
        style={{
          width: size * 0.38,
          height: size * 0.38,
          borderRadius: size * 0.19,
          borderWidth: stroke,
          borderColor: color,
          marginBottom: size * 0.06,
        }}
      />
      {/* Shoulders */}
      <View
        style={{
          width: size * 0.74,
          height: size * 0.32,
          borderTopLeftRadius: size * 0.26,
          borderTopRightRadius: size * 0.26,
          borderWidth: stroke,
          borderColor: color,
          borderBottomWidth: 0,
        }}
      />
    </View>
  );
}

/**
 * 4. Storefront (Vendor Payable)
 * Shop awning + entrance
 */
export function IconStore({ size = 24, color = '#F97316' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Roof Awning */}
      <View
        style={{
          width: size * 0.84,
          height: size * 0.32,
          borderWidth: stroke,
          borderColor: color,
          borderTopLeftRadius: size * 0.12,
          borderTopRightRadius: size * 0.12,
          borderBottomLeftRadius: size * 0.06,
          borderBottomRightRadius: size * 0.06,
          flexDirection: 'row',
          justifyContent: 'space-evenly',
        }}
      >
        <View style={{ width: stroke, height: '100%', backgroundColor: color, opacity: 0.4 }} />
        <View style={{ width: stroke, height: '100%', backgroundColor: color, opacity: 0.4 }} />
      </View>
      {/* Shop body */}
      <View
        style={{
          width: size * 0.7,
          height: size * 0.4,
          borderWidth: stroke,
          borderColor: color,
          borderTopWidth: 0,
          borderBottomLeftRadius: size * 0.08,
          borderBottomRightRadius: size * 0.08,
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        {/* Door */}
        <View
          style={{
            width: size * 0.26,
            height: size * 0.24,
            borderWidth: stroke,
            borderColor: color,
            borderBottomWidth: 0,
            borderTopLeftRadius: size * 0.06,
            borderTopRightRadius: size * 0.06,
          }}
        />
      </View>
    </View>
  );
}

/**
 * 5. Factory (Production)
 * Sawtooth building with smokestack
 */
export function IconFactory({ size = 24, color = '#3B82F6' }: IconProps) {
  const stroke = Math.max(1.7, size * 0.075);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Roof profile */}
      <View style={{ width: size * 0.84, height: size * 0.44, flexDirection: 'row', alignItems: 'flex-end' }}>
        {/* Chimney on left */}
        <View
          style={{
            width: size * 0.18,
            height: size * 0.4,
            backgroundColor: color,
            borderTopLeftRadius: size * 0.04,
            borderTopRightRadius: size * 0.04,
            marginRight: size * 0.04,
          }}
        />
        {/* Sawtooth 1 */}
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: size * 0.26,
            borderLeftColor: 'transparent',
            borderBottomWidth: size * 0.3,
            borderBottomColor: color,
          }}
        />
        {/* Sawtooth 2 */}
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: size * 0.26,
            borderLeftColor: 'transparent',
            borderBottomWidth: size * 0.3,
            borderBottomColor: color,
          }}
        />
      </View>
      {/* Factory Base */}
      <View
        style={{
          width: size * 0.84,
          height: size * 0.32,
          borderWidth: stroke,
          borderColor: color,
          borderBottomLeftRadius: size * 0.08,
          borderBottomRightRadius: size * 0.08,
          flexDirection: 'row',
          justifyContent: 'space-evenly',
          alignItems: 'center',
        }}
      >
        <View style={{ width: size * 0.1, height: size * 0.1, backgroundColor: color, borderRadius: size * 0.02 }} />
        <View style={{ width: size * 0.1, height: size * 0.1, backgroundColor: color, borderRadius: size * 0.02 }} />
        <View style={{ width: size * 0.1, height: size * 0.1, backgroundColor: color, borderRadius: size * 0.02 }} />
      </View>
    </View>
  );
}

/**
 * 6. Finished Stock (3 Isometric Cubes)
 */
export function IconCubes({ size = 24, color = '#A855F7' }: IconProps) {
  const stroke = Math.max(1.6, size * 0.075);
  const cubeSize = size * 0.32;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Top Cube */}
      <View
        style={{
          position: 'absolute',
          top: size * 0.08,
          width: cubeSize,
          height: cubeSize,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.06,
          transform: [{ rotate: '45deg' }],
        }}
      />
      {/* Bottom Left Cube */}
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.12,
          left: size * 0.12,
          width: cubeSize,
          height: cubeSize,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.06,
          transform: [{ rotate: '45deg' }],
        }}
      />
      {/* Bottom Right Cube */}
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.12,
          right: size * 0.12,
          width: cubeSize,
          height: cubeSize,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.06,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

/**
 * 7. Expenses (Ticket / Banner Receipt)
 */
export function IconReceipt({ size = 24, color = '#F43F5E' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.68,
          height: size * 0.84,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.1,
          padding: size * 0.08,
          justifyContent: 'space-between',
        }}
      >
        <View style={{ width: '60%', height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
        <View style={{ width: '100%', height: stroke, backgroundColor: color, opacity: 0.6, borderRadius: stroke / 2 }} />
        <View style={{ width: '80%', height: stroke, backgroundColor: color, opacity: 0.6, borderRadius: stroke / 2 }} />
        <View style={{ width: '100%', height: stroke, backgroundColor: color, opacity: 0.6, borderRadius: stroke / 2 }} />
        <View style={{ width: '50%', height: stroke * 1.3, backgroundColor: color, borderRadius: stroke / 2 }} />
      </View>
    </View>
  );
}

/**
 * 8. Purchases (Shopping Cart)
 */
export function IconCart({ size = 24, color = '#3B82F6' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Handle */}
      <View
        style={{
          position: 'absolute',
          left: size * 0.06,
          top: size * 0.20,
          width: size * 0.24,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
          transform: [{ rotate: '-32deg' }],
        }}
      />
      {/* Basket */}
      <View
        style={{
          width: size * 0.68,
          height: size * 0.44,
          borderWidth: stroke,
          borderColor: color,
          borderTopRightRadius: size * 0.08,
          borderBottomLeftRadius: size * 0.10,
          borderBottomRightRadius: size * 0.08,
          marginTop: -size * 0.04,
          marginLeft: size * 0.08,
        }}
      />
      {/* Wheels */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          width: size * 0.44,
          marginTop: size * 0.06,
          marginLeft: size * 0.10,
        }}
      >
        <View style={{ width: size * 0.12, height: size * 0.12, borderRadius: size * 0.06, backgroundColor: color }} />
        <View style={{ width: size * 0.12, height: size * 0.12, borderRadius: size * 0.06, backgroundColor: color }} />
      </View>
    </View>
  );
}

/**
 * 9. Labour Outstanding (Users Group)
 */
export function IconUsers({ size = 24, color = '#A855F7' }: IconProps) {
  const stroke = Math.max(1.6, size * 0.075);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Front User */}
      <View style={{ position: 'absolute', left: size * 0.08, top: size * 0.16, alignItems: 'center', zIndex: 2 }}>
        <View
          style={{
            width: size * 0.32,
            height: size * 0.32,
            borderRadius: size * 0.16,
            borderWidth: stroke,
            borderColor: color,
            backgroundColor: '#FFFFFF',
            marginBottom: size * 0.04,
          }}
        />
        <View
          style={{
            width: size * 0.54,
            height: size * 0.28,
            borderTopLeftRadius: size * 0.22,
            borderTopRightRadius: size * 0.22,
            borderWidth: stroke,
            borderColor: color,
            backgroundColor: '#FFFFFF',
            borderBottomWidth: 0,
          }}
        />
      </View>

      {/* Back User */}
      <View style={{ position: 'absolute', right: size * 0.08, top: size * 0.1, alignItems: 'center', opacity: 0.7 }}>
        <View
          style={{
            width: size * 0.28,
            height: size * 0.28,
            borderRadius: size * 0.14,
            borderWidth: stroke,
            borderColor: color,
            marginBottom: size * 0.04,
          }}
        />
        <View
          style={{
            width: size * 0.46,
            height: size * 0.24,
            borderTopLeftRadius: size * 0.2,
            borderTopRightRadius: size * 0.2,
            borderWidth: stroke,
            borderColor: color,
            borderBottomWidth: 0,
          }}
        />
      </View>
    </View>
  );
}

/**
 * 10. Low Raw Material (Open 3D Box)
 */
export function IconBox({ size = 24, color = '#F59E0B' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.78,
          height: size * 0.78,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.18,
          transform: [{ rotate: '45deg' }],
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: '60%',
            height: stroke,
            backgroundColor: color,
            opacity: 0.6,
          }}
        />
      </View>
    </View>
  );
}

/**
 * 11. Labour Cost (Safety Helmet / Worker)
 */
export function IconWorker({ size = 24, color = '#F43F5E' }: IconProps) {
  const stroke = Math.max(1.7, size * 0.075);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Helmet dome */}
      <View
        style={{
          width: size * 0.48,
          height: size * 0.24,
          borderTopLeftRadius: size * 0.24,
          borderTopRightRadius: size * 0.24,
          borderWidth: stroke,
          borderColor: color,
          backgroundColor: '#FFFFFF',
          zIndex: 2,
        }}
      />
      {/* Helmet brim */}
      <View
        style={{
          width: size * 0.64,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
          marginTop: -stroke / 2,
          zIndex: 3,
        }}
      />
      {/* Face */}
      <View
        style={{
          width: size * 0.32,
          height: size * 0.18,
          borderBottomLeftRadius: size * 0.16,
          borderBottomRightRadius: size * 0.16,
          borderWidth: stroke,
          borderColor: color,
          borderTopWidth: 0,
        }}
      />
      {/* Shoulders */}
      <View
        style={{
          width: size * 0.72,
          height: size * 0.22,
          borderTopLeftRadius: size * 0.2,
          borderTopRightRadius: size * 0.2,
          borderWidth: stroke,
          borderColor: color,
          borderBottomWidth: 0,
          marginTop: size * 0.04,
        }}
      />
    </View>
  );
}

/**
 * Globe Icon (Language action button)
 */
export function IconGlobe({ size = 22, color = '#334155' }: IconProps) {
  const stroke = Math.max(1.6, size * 0.075);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Outer circle */}
      <View
        style={{
          width: size * 0.88,
          height: size * 0.88,
          borderRadius: (size * 0.88) / 2,
          borderWidth: stroke,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Equator */}
        <View style={{ position: 'absolute', left: 0, right: 0, height: stroke, backgroundColor: color }} />
        {/* Meridian */}
        <View
          style={{
            width: size * 0.44,
            height: size * 0.88,
            borderRadius: (size * 0.44) / 2,
            borderWidth: stroke,
            borderColor: color,
          }}
        />
      </View>
    </View>
  );
}

/**
 * Calendar Icon (Filters)
 */
export function IconCalendar({ size = 15, color = '#FFFFFF' }: IconProps) {
  const stroke = Math.max(1.3, size * 0.09);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.88,
          height: size * 0.82,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.16,
          paddingTop: size * 0.22,
          paddingHorizontal: size * 0.1,
          alignItems: 'center',
        }}
      >
        {/* Top header bar */}
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: size * 0.2,
            backgroundColor: color,
            borderTopLeftRadius: size * 0.12,
            borderTopRightRadius: size * 0.12,
          }}
        />
        {/* Internal grid dots */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: size * 0.08 }}>
          <View style={{ width: stroke * 1.5, height: stroke * 1.5, borderRadius: stroke, backgroundColor: color }} />
          <View style={{ width: stroke * 1.5, height: stroke * 1.5, borderRadius: stroke, backgroundColor: color }} />
          <View style={{ width: stroke * 1.5, height: stroke * 1.5, borderRadius: stroke, backgroundColor: color }} />
        </View>
      </View>
    </View>
  );
}

/**
 * Verified Check Shield (Admin User Badge)
 */
export function IconCheckBadge({ size = 16, color = '#0D8A58' }: IconProps) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: size * 0.48,
          height: size * 0.26,
          borderColor: '#FFFFFF',
          borderLeftWidth: 2,
          borderBottomWidth: 2,
          transform: [{ rotate: '-45deg' }, { translateY: -size * 0.06 }],
        }}
      />
    </View>
  );
}

/**
 * Bottom Tab Icons
 */
export function IconHome({ size = 22, color = '#0D8A58' }: IconProps) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Roof */}
      <View
        style={{
          width: 0,
          height: 0,
          borderLeftWidth: size * 0.42,
          borderRightWidth: size * 0.42,
          borderBottomWidth: size * 0.36,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderBottomColor: color,
        }}
      />
      {/* House body */}
      <View
        style={{
          width: size * 0.66,
          height: size * 0.44,
          backgroundColor: color,
          borderBottomLeftRadius: size * 0.08,
          borderBottomRightRadius: size * 0.08,
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        <View
          style={{
            width: size * 0.22,
            height: size * 0.24,
            backgroundColor: '#FFFFFF',
            borderTopLeftRadius: size * 0.04,
            borderTopRightRadius: size * 0.04,
          }}
        />
      </View>
    </View>
  );
}

export function IconPieChart({ size = 22, color = '#64748B' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.085);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.86,
          height: size * 0.86,
          borderRadius: (size * 0.86) / 2,
          borderWidth: stroke,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ position: 'absolute', top: 0, bottom: '50%', width: stroke, backgroundColor: color }} />
        <View style={{ position: 'absolute', left: '50%', right: 0, height: stroke, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function IconGrid({ size = 22, color = '#64748B' }: IconProps) {
  const box = size * 0.34;
  return (
    <View style={{ width: size, height: size, justifyContent: 'space-between', padding: size * 0.08 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View style={{ width: box, height: box, borderRadius: box * 0.28, backgroundColor: color }} />
        <View style={{ width: box, height: box, borderRadius: box * 0.28, backgroundColor: color }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View style={{ width: box, height: box, borderRadius: box * 0.28, backgroundColor: color }} />
        <View style={{ width: box, height: box, borderRadius: box * 0.28, backgroundColor: color }} />
      </View>
    </View>
  );
}

/**
 * Action Centre Target Bullseye Icon
 */
export function IconTarget({ size = 24, color = '#0D8A58' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.88,
          height: size * 0.88,
          borderRadius: (size * 0.88) / 2,
          borderWidth: stroke,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: size * 0.48,
            height: size * 0.48,
            borderRadius: (size * 0.48) / 2,
            borderWidth: stroke,
            borderColor: color,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              width: size * 0.16,
              height: size * 0.16,
              borderRadius: (size * 0.16) / 2,
              backgroundColor: color,
            }}
          />
        </View>
      </View>
      <View style={{ position: 'absolute', top: size * 0.08, width: stroke, height: size * 0.2, backgroundColor: color }} />
      <View style={{ position: 'absolute', right: size * 0.08, width: size * 0.2, height: stroke, backgroundColor: color }} />
    </View>
  );
}

/**
 * Reports Document Icon
 */
export function IconFileText({ size = 24, color = '#0D8A58' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.72,
          height: size * 0.88,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.12,
          padding: size * 0.1,
          justifyContent: 'space-evenly',
        }}
      >
        <View style={{ width: '50%', height: stroke * 1.2, backgroundColor: color, borderRadius: stroke / 2 }} />
        <View style={{ width: '80%', height: stroke, backgroundColor: color, opacity: 0.6, borderRadius: stroke / 2 }} />
        <View style={{ width: '65%', height: stroke, backgroundColor: color, opacity: 0.6, borderRadius: stroke / 2 }} />
      </View>
    </View>
  );
}

/**
 * New Sale Tag Icon
 */
export function IconTag({ size = 24, color = '#0D8A58' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.68,
          height: size * 0.68,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.12,
          borderTopRightRadius: size * 0.24,
          transform: [{ rotate: '45deg' }],
          alignItems: 'center',
          justifyContent: 'flex-start',
          paddingTop: size * 0.08,
        }}
      >
        <View style={{ width: size * 0.12, height: size * 0.12, borderRadius: size * 0.06, backgroundColor: color }} />
      </View>
    </View>
  );
}

/**
 * BrickOps Logo (3 Isometric Bricks/Blocks)
 */
export function IconBrickOpsLogo({ size = 22, color = '#0D8A58' }: IconProps) {
  const cube = size * 0.38;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          position: 'absolute',
          top: size * 0.05,
          width: cube,
          height: cube,
          borderRadius: 3,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.1,
          left: size * 0.08,
          width: cube,
          height: cube,
          borderRadius: 3,
          backgroundColor: color,
          opacity: 0.85,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.1,
          right: size * 0.08,
          width: cube,
          height: cube,
          borderRadius: 3,
          backgroundColor: color,
          opacity: 0.7,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

/**
 * Chevron Left Icon
 */
export function IconChevronLeft({ size = 16, color = '#0D8A58' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.1);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.44,
          height: size * 0.44,
          borderTopWidth: stroke,
          borderLeftWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '-45deg' }, { translateX: size * 0.06 }],
        }}
      />
    </View>
  );
}

/**
 * Chevron Right Icon
 */
export function IconChevronRight({ size = 16, color = '#0D8A58' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.1);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.44,
          height: size * 0.44,
          borderTopWidth: stroke,
          borderRightWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }, { translateX: -size * 0.06 }],
        }}
      />
    </View>
  );
}

/**
 * Filter Funnel Icon
 */
export function IconFilter({ size = 16, color = '#0D8A58' }: IconProps) {
  const stroke = Math.max(1.6, size * 0.09);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Funnel horizontal top rim */}
      <View
        style={{
          position: 'absolute',
          top: size * 0.12,
          width: size * 0.88,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
        }}
      />
      {/* Funnel V body */}
      <View
        style={{
          position: 'absolute',
          top: size * 0.12,
          width: 0,
          height: 0,
          borderLeftWidth: size * 0.38,
          borderRightWidth: size * 0.38,
          borderTopWidth: size * 0.42,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderTopColor: color,
        }}
      />
      {/* Funnel spout */}
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.1,
          width: stroke * 1.3,
          height: size * 0.38,
          backgroundColor: color,
          borderRadius: stroke / 2,
        }}
      />
    </View>
  );
}

/**
 * Target Arrow / Bullseye Icon (for Action Centre)
 */
export function IconTargetArrow({ size = 20, color = '#EA580C' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.09);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Outer target ring */}
      <View
        style={{
          width: size * 0.86,
          height: size * 0.86,
          borderRadius: (size * 0.86) / 2,
          borderWidth: stroke,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Inner ring */}
        <View
          style={{
            width: size * 0.44,
            height: size * 0.44,
            borderRadius: (size * 0.44) / 2,
            borderWidth: stroke,
            borderColor: color,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Center bullseye dot */}
          <View
            style={{
              width: size * 0.16,
              height: size * 0.16,
              borderRadius: (size * 0.16) / 2,
              backgroundColor: color,
            }}
          />
        </View>
      </View>
      {/* Arrow dart tail on top right */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          width: size * 0.32,
          height: stroke * 1.2,
          backgroundColor: color,
          borderRadius: 1,
          transform: [{ rotate: '-45deg' }],
        }}
      />
    </View>
  );
}

/**
 * File Chart Icon (for Reports)
 */
export function IconFileChart({ size = 20, color = '#6366F1' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.09);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Document border */}
      <View
        style={{
          width: size * 0.74,
          height: size * 0.88,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.12,
          borderTopRightRadius: size * 0.26,
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingBottom: size * 0.1,
        }}
      >
        {/* 3 mini bar charts inside */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: size * 0.08 }}>
          <View style={{ width: stroke * 1.1, height: size * 0.22, backgroundColor: color, borderRadius: 1 }} />
          <View style={{ width: stroke * 1.1, height: size * 0.4, backgroundColor: color, borderRadius: 1 }} />
          <View style={{ width: stroke * 1.1, height: size * 0.3, backgroundColor: color, borderRadius: 1 }} />
        </View>
      </View>
    </View>
  );
}

export function IconTrendLine({ size = 16, color = '#6366F1' }: IconProps) {
  const stroke = Math.max(1.6, size * 0.1);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Baseline */}
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.16,
          left: size * 0.1,
          width: size * 0.8,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
        }}
      />
      {/* Zigzag segment 1 */}
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.32,
          left: size * 0.14,
          width: size * 0.35,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
          transform: [{ rotate: '35deg' }],
        }}
      />
      {/* Zigzag segment 2 */}
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.42,
          right: size * 0.16,
          width: size * 0.45,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
          transform: [{ rotate: '-40deg' }],
        }}
      />
    </View>
  );
}

/**
 * List Icon (for Action Centre "All" filter)
 */
export function IconList({ size = 18, color = '#EA580C' }: IconProps) {
  const stroke = Math.max(1.6, size * 0.09);
  const dotSize = Math.max(2.4, size * 0.14);
  return (
    <View style={{ width: size, height: size, justifyContent: 'center', gap: size * 0.18 }}>
      {/* Row 1 */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.14 }}>
        <View style={{ width: dotSize, height: dotSize, borderRadius: dotSize / 2, backgroundColor: color }} />
        <View style={{ flex: 1, height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
      </View>
      {/* Row 2 */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.14 }}>
        <View style={{ width: dotSize, height: dotSize, borderRadius: dotSize / 2, backgroundColor: color }} />
        <View style={{ flex: 1, height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
      </View>
      {/* Row 3 */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.14 }}>
        <View style={{ width: dotSize, height: dotSize, borderRadius: dotSize / 2, backgroundColor: color }} />
        <View style={{ width: '60%', height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
      </View>
    </View>
  );
}

/**
 * Clock Icon (for Action Centre "Overdue" filter)
 */
export function IconClock({ size = 18, color = '#64748B' }: IconProps) {
  const stroke = Math.max(1.6, size * 0.09);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.88,
          height: size * 0.88,
          borderRadius: (size * 0.88) / 2,
          borderWidth: stroke,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Hour hand */}
        <View
          style={{
            position: 'absolute',
            top: size * 0.18,
            width: stroke,
            height: size * 0.28,
            backgroundColor: color,
            borderRadius: stroke / 2,
          }}
        />
        {/* Minute hand */}
        <View
          style={{
            position: 'absolute',
            left: size * 0.38,
            top: size * 0.38,
            width: size * 0.24,
            height: stroke,
            backgroundColor: color,
            borderRadius: stroke / 2,
          }}
        />
        {/* Center pivot dot */}
        <View
          style={{
            width: stroke * 1.4,
            height: stroke * 1.4,
            borderRadius: stroke,
            backgroundColor: color,
          }}
        />
      </View>
    </View>
  );
}

/**
 * Calendar Check Icon (for Action Centre "Upcoming" filter)
 */
export function IconCalendarCheck({ size = 18, color = '#64748B' }: IconProps) {
  const stroke = Math.max(1.5, size * 0.09);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.86,
          height: size * 0.82,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.16,
          alignItems: 'center',
          overflow: 'hidden',
        }}
      >
        {/* Top header bar */}
        <View
          style={{
            width: '100%',
            height: size * 0.24,
            backgroundColor: color,
          }}
        />
        {/* Grid dots */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-evenly', width: '100%', marginTop: size * 0.12 }}>
          <View style={{ width: stroke * 1.2, height: stroke * 1.2, borderRadius: stroke, backgroundColor: color }} />
          <View style={{ width: stroke * 1.2, height: stroke * 1.2, borderRadius: stroke, backgroundColor: color }} />
          <View style={{ width: stroke * 1.2, height: stroke * 1.2, borderRadius: stroke, backgroundColor: color }} />
        </View>
      </View>
    </View>
  );
}

/**
 * Lightbulb Icon (for Action Centre Informational Banner)
 */
export function IconLightbulb({ size = 24, color = '#EA580C' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Radiant glow rays */}
      <View style={{ position: 'absolute', top: 0, width: stroke, height: size * 0.12, backgroundColor: color, borderRadius: stroke / 2 }} />
      <View style={{ position: 'absolute', left: 0, top: size * 0.28, width: size * 0.12, height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
      <View style={{ position: 'absolute', right: 0, top: size * 0.28, width: size * 0.12, height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
      <View style={{ position: 'absolute', left: size * 0.06, top: size * 0.08, width: size * 0.1, height: stroke, backgroundColor: color, borderRadius: stroke / 2, transform: [{ rotate: '-45deg' }] }} />
      <View style={{ position: 'absolute', right: size * 0.06, top: size * 0.08, width: size * 0.1, height: stroke, backgroundColor: color, borderRadius: stroke / 2, transform: [{ rotate: '45deg' }] }} />

      {/* Bulb Dome */}
      <View
        style={{
          width: size * 0.58,
          height: size * 0.58,
          borderRadius: (size * 0.58) / 2,
          borderWidth: stroke,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#FFF7ED',
          marginTop: size * 0.04,
        }}
      >
        {/* Filament M shape */}
        <View style={{ width: size * 0.24, height: size * 0.2, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: stroke, height: '100%', backgroundColor: color, borderRadius: stroke / 2 }} />
        </View>
      </View>
      {/* Bulb base */}
      <View
        style={{
          width: size * 0.28,
          height: size * 0.18,
          borderWidth: stroke,
          borderColor: color,
          borderTopWidth: 0,
          borderBottomLeftRadius: size * 0.06,
          borderBottomRightRadius: size * 0.06,
          marginTop: -stroke * 0.6,
          backgroundColor: '#FFF7ED',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ width: '65%', height: stroke * 0.8, backgroundColor: color, borderRadius: 1 }} />
      </View>
    </View>
  );
}

/**
 * Customer / Entity Icon (for Action Card Tile)
 */
export function IconCustomerEntity({ size = 24, color = '#EA580C' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Office Building on left */}
      <View
        style={{
          position: 'absolute',
          left: size * 0.06,
          bottom: size * 0.1,
          width: size * 0.44,
          height: size * 0.7,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.08,
          backgroundColor: '#FFF1EB',
          padding: size * 0.05,
          justifyContent: 'space-evenly',
          alignItems: 'center',
        }}
      >
        <View style={{ flexDirection: 'row', gap: 3 }}>
          <View style={{ width: stroke * 1.2, height: stroke * 1.2, backgroundColor: color, borderRadius: 1 }} />
          <View style={{ width: stroke * 1.2, height: stroke * 1.2, backgroundColor: color, borderRadius: 1 }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 3 }}>
          <View style={{ width: stroke * 1.2, height: stroke * 1.2, backgroundColor: color, borderRadius: 1 }} />
          <View style={{ width: stroke * 1.2, height: stroke * 1.2, backgroundColor: color, borderRadius: 1 }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 3 }}>
          <View style={{ width: stroke * 1.2, height: stroke * 1.2, backgroundColor: color, borderRadius: 1 }} />
          <View style={{ width: stroke * 1.2, height: stroke * 1.2, backgroundColor: color, borderRadius: 1 }} />
        </View>
      </View>
      {/* User silhouette in front on right */}
      <View
        style={{
          position: 'absolute',
          right: size * 0.06,
          bottom: size * 0.08,
          alignItems: 'center',
          zIndex: 2,
        }}
      >
        <View
          style={{
            width: size * 0.32,
            height: size * 0.32,
            borderRadius: (size * 0.32) / 2,
            backgroundColor: color,
            marginBottom: size * 0.03,
            borderWidth: 1.5,
            borderColor: '#FFF1EB',
          }}
        />
        <View
          style={{
            width: size * 0.5,
            height: size * 0.26,
            borderTopLeftRadius: size * 0.2,
            borderTopRightRadius: size * 0.2,
            backgroundColor: color,
            borderWidth: 1.5,
            borderColor: '#FFF1EB',
            borderBottomWidth: 0,
          }}
        />
      </View>
    </View>
  );
}

/**
 * Header Illustration: Clipboard Checklist + Vibrant 3D Emerald Alert Bell + Sparkles
 * Matches the exact visual language, contrast, and depth of AccountsHeaderIllustration.
 */
export function ActionCentreIllustration({ width = 126, height = 114 }: { width?: number; height?: number }) {
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      {/* Soft White Circular Backdrop Glow */}
      <View
        style={{
          position: 'absolute',
          right: width * 0.06,
          top: height * 0.08,
          width: width * 0.74,
          height: width * 0.74,
          borderRadius: (width * 0.74) / 2,
          backgroundColor: '#FFFFFF',
          opacity: 0.65,
        }}
      />

      {/* Decorative Mint Leaf Accent on left */}
      <View
        style={{
          position: 'absolute',
          left: width * 0.06,
          bottom: height * 0.18,
          width: width * 0.16,
          height: height * 0.28,
          backgroundColor: '#A7F3D0',
          borderTopLeftRadius: 18,
          borderBottomRightRadius: 18,
          transform: [{ rotate: '-25deg' }],
          opacity: 0.8,
        }}
      />

      {/* Floating Sparkle Top-Left */}
      <View style={{ position: 'absolute', top: height * 0.12, left: width * 0.1 }}>
        <View style={{ width: 10, height: 10, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', width: 9, height: 2, backgroundColor: '#34D399', borderRadius: 1 }} />
          <View style={{ position: 'absolute', width: 2, height: 9, backgroundColor: '#34D399', borderRadius: 1 }} />
        </View>
      </View>

      {/* Floating Sparkle Top-Right */}
      <View style={{ position: 'absolute', top: height * 0.08, right: width * 0.02 }}>
        <View style={{ width: 12, height: 12, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', width: 11, height: 2.5, backgroundColor: '#10B981', borderRadius: 1.25 }} />
          <View style={{ position: 'absolute', width: 2.5, height: 11, backgroundColor: '#10B981', borderRadius: 1.25 }} />
        </View>
      </View>

      {/* Clipboard Backing (Charcoal/Slate) */}
      <View
        style={{
          position: 'absolute',
          left: width * 0.22,
          top: height * 0.1,
          width: width * 0.52,
          height: height * 0.84,
          backgroundColor: '#475569',
          borderRadius: 14,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.08,
          shadowRadius: 6,
          elevation: 2,
        }}
      >
        {/* Top Binder Clip */}
        <View
          style={{
            position: 'absolute',
            top: -height * 0.05,
            alignSelf: 'center',
            width: width * 0.22,
            height: height * 0.09,
            backgroundColor: '#1E293B',
            borderRadius: 5,
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 4,
          }}
        >
          <View style={{ width: width * 0.1, height: height * 0.034, borderRadius: 2, backgroundColor: '#64748B' }} />
        </View>

        {/* Paper Sheet */}
        <View
          style={{
            marginTop: height * 0.055,
            marginHorizontal: width * 0.03,
            height: height * 0.74,
            backgroundColor: '#FFFFFF',
            borderRadius: 8,
            borderWidth: 1,
            borderColor: '#E2E8F0',
            paddingHorizontal: 7,
            paddingVertical: 8,
            gap: 7,
          }}
        >
          {/* Checklist Item 1 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View
              style={{
                width: 7,
                height: 4,
                borderLeftWidth: 1.8,
                borderBottomWidth: 1.8,
                borderColor: '#10B981',
                transform: [{ rotate: '-45deg' }, { translateY: -1 }],
              }}
            />
            <View style={{ flex: 1, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 2 }} />
          </View>

          {/* Checklist Item 2 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View
              style={{
                width: 7,
                height: 4,
                borderLeftWidth: 1.8,
                borderBottomWidth: 1.8,
                borderColor: '#10B981',
                transform: [{ rotate: '-45deg' }, { translateY: -1 }],
              }}
            />
            <View style={{ width: '65%', height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 2 }} />
          </View>

          {/* Checklist Item 3 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View
              style={{
                width: 7,
                height: 4,
                borderLeftWidth: 1.8,
                borderBottomWidth: 1.8,
                borderColor: '#10B981',
                transform: [{ rotate: '-45deg' }, { translateY: -1 }],
              }}
            />
            <View style={{ width: '55%', height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 2 }} />
          </View>

          {/* Checklist Item 4 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View
              style={{
                width: 7,
                height: 4,
                borderLeftWidth: 1.8,
                borderBottomWidth: 1.8,
                borderColor: '#10B981',
                transform: [{ rotate: '-45deg' }, { translateY: -1 }],
              }}
            />
            <View style={{ width: '45%', height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 2 }} />
          </View>
        </View>
      </View>

      {/* 3D Vibrant Emerald Notification Bell in Foreground (Lower-Right) */}
      <View
        style={{
          position: 'absolute',
          right: width * 0.06,
          bottom: height * 0.03,
          width: width * 0.42,
          height: height * 0.58,
          alignItems: 'center',
          justifyContent: 'flex-end',
          zIndex: 5,
        }}
      >
        {/* Bell Top Suspension Loop */}
        <View
          style={{
            width: 14,
            height: 12,
            borderRadius: 6,
            borderWidth: 2.5,
            borderColor: '#065F46',
            backgroundColor: '#0D8A58',
            marginBottom: -3,
            zIndex: 1,
          }}
        />

        {/* Bell Body Container with 3D Depth */}
        <View
          style={{
            width: width * 0.36,
            height: height * 0.38,
            backgroundColor: '#0D8A58',
            borderTopLeftRadius: (width * 0.36) / 2,
            borderTopRightRadius: (width * 0.36) / 2,
            borderBottomLeftRadius: 6,
            borderBottomRightRadius: 6,
            borderWidth: 1.5,
            borderColor: '#065F46',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.18,
            shadowRadius: 6,
            elevation: 5,
            alignItems: 'center',
            overflow: 'hidden',
          }}
        >
          {/* 3D Curved Light Reflection (Gleam) */}
          <View
            style={{
              position: 'absolute',
              top: 4,
              left: 4,
              width: width * 0.11,
              height: height * 0.22,
              borderRadius: width * 0.055,
              backgroundColor: '#A7F3D0',
              opacity: 0.55,
              transform: [{ rotate: '-18deg' }],
            }}
          />

          {/* Subtle Inner Contour Band */}
          <View
            style={{
              position: 'absolute',
              bottom: 4,
              left: 0,
              right: 0,
              height: 2,
              backgroundColor: '#065F46',
              opacity: 0.6,
            }}
          />
        </View>

        {/* Bell Flared Bottom Lip Rim */}
        <View
          style={{
            width: width * 0.42,
            height: 6.5,
            backgroundColor: '#065F46',
            borderRadius: 3.5,
            marginTop: -3,
            zIndex: 6,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.12,
            shadowRadius: 2,
            elevation: 2,
          }}
        />

        {/* Bell Clapper */}
        <View
          style={{
            width: 12,
            height: 7,
            backgroundColor: '#064E3B',
            borderBottomLeftRadius: 6,
            borderBottomRightRadius: 6,
            marginTop: -1,
            zIndex: 4,
          }}
        />
      </View>
    </View>
  );
}

/**
 * 4-Point Emerald Sparkle Star
 */
export function SparkleStar({ size = 16, color = '#0D8A58' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Vertical spike */}
      <View
        style={{
          position: 'absolute',
          width: size * 0.28,
          height: size,
          backgroundColor: color,
          borderRadius: size * 0.14,
        }}
      />
      {/* Horizontal spike */}
      <View
        style={{
          position: 'absolute',
          width: size,
          height: size * 0.28,
          backgroundColor: color,
          borderRadius: size * 0.14,
        }}
      />
      {/* Center gleam */}
      <View
        style={{
          position: 'absolute',
          width: size * 0.44,
          height: size * 0.44,
          borderRadius: size * 0.22,
          backgroundColor: '#FFFFFF',
          opacity: 0.75,
        }}
      />
    </View>
  );
}

/**
 * Header Illustration for Business Pulse / Home Screen
 * Displays exact 3D clay factory model render with silos, conveyor truss,
 * hollow blocks, brick stacks, ambient birds & sun, dot grid, and 3 emerald sparkles.
 */
export function BusinessPulseIllustration({ width = 180, height = 118 }: { width?: number; height?: number }) {
  return (
    <View
      style={{
        width,
        height,
        position: 'relative',
        overflow: 'hidden',
        justifyContent: 'flex-end',
        alignItems: 'flex-end',
      }}
    >
      {/* 1. Subtle Dot Grid Matrix on Top-Right */}
      <View style={{ position: 'absolute', right: 8, top: 6, opacity: 0.55, gap: 5, zIndex: 1 }}>
        <View style={{ flexDirection: 'row', gap: 5 }}>
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 5 }}>
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 5 }}>
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 5 }}>
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#86EFAC' }} />
        </View>
      </View>

      {/* 2. Exact 3D Factory Model Artwork */}
      <View
        style={{
          position: 'absolute',
          right: 0,
          top: 0,
          bottom: 0,
          left: 0,
          width: '100%',
          height: '100%',
        }}
        pointerEvents="none"
      >
        <Image
          source={require('../../../assets/images/home_header_factory.png')}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
        />
      </View>

      {/* 3. Three 3D Emerald Cross Sparkles matching the mockup */}
      {/* Top-Right Sparkle */}
      <View style={{ position: 'absolute', top: height * 0.18, right: width * 0.16, zIndex: 10 }}>
        <SparkleStar size={16} color="#0D8A58" />
      </View>

      {/* Middle-Left Sparkle */}
      <View style={{ position: 'absolute', top: height * 0.40, right: width * 0.36, zIndex: 10 }}>
        <SparkleStar size={15} color="#0D8A58" />
      </View>

      {/* Lower-Right Sparkle */}
      <View style={{ position: 'absolute', top: height * 0.58, right: width * 0.14, zIndex: 10 }}>
        <SparkleStar size={18} color="#0D8A58" />
      </View>
    </View>
  );
}

/**
 * Bottom Brand Visual: High Fidelity Fly-Ash Brick Manufacturing Art
 * (Factory Silos, Conveyor Truss, and Stacks of Fly-Ash Bricks with Dual Hollow Holes)
 */
export function ActionCentreFactoryVisual({ height = 220 }: { height?: number }) {
  return (
    <View
      style={{
        position: 'absolute',
        right: -8,
        bottom: 0,
        width: '84%',
        height,
        justifyContent: 'flex-end',
        alignItems: 'flex-end',
        opacity: 0.9,
      }}
      pointerEvents="none"
    >
      {/* Background Silo 1 (Left Silo) */}
      <View style={{ position: 'absolute', right: 78, top: 12, width: 50, alignItems: 'center' }}>
        {/* Top Dome */}
        <View style={{ width: 44, height: 16, backgroundColor: '#E2E8F0', borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1.5, borderColor: '#CBD5E1' }} />
        {/* Silo Body with Bands */}
        <View
          style={{
            width: 50,
            height: 125,
            backgroundColor: '#F1F5F9',
            borderWidth: 1.5,
            borderColor: '#CBD5E1',
            justifyContent: 'space-evenly',
            paddingVertical: 12,
          }}
        >
          <View style={{ height: 1.5, backgroundColor: '#CBD5E1' }} />
          <View style={{ height: 1.5, backgroundColor: '#CBD5E1' }} />
          <View style={{ height: 1.5, backgroundColor: '#CBD5E1' }} />
          <View style={{ height: 1.5, backgroundColor: '#CBD5E1' }} />
        </View>
        {/* Conical Hopper */}
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: 25,
            borderRightWidth: 25,
            borderTopWidth: 24,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderTopColor: '#E2E8F0',
          }}
        />
        {/* Legs */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: 48, height: 28 }}>
          <View style={{ width: 3, height: '100%', backgroundColor: '#94A3B8' }} />
          <View style={{ width: 3, height: '100%', backgroundColor: '#94A3B8' }} />
        </View>
      </View>

      {/* Background Silo 2 (Right Silo) */}
      <View style={{ position: 'absolute', right: 14, top: 12, width: 50, alignItems: 'center' }}>
        {/* Top Dome */}
        <View style={{ width: 44, height: 16, backgroundColor: '#E2E8F0', borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1.5, borderColor: '#CBD5E1' }} />
        {/* Silo Body */}
        <View
          style={{
            width: 50,
            height: 125,
            backgroundColor: '#F1F5F9',
            borderWidth: 1.5,
            borderColor: '#CBD5E1',
            justifyContent: 'space-evenly',
            paddingVertical: 12,
          }}
        >
          <View style={{ height: 1.5, backgroundColor: '#CBD5E1' }} />
          <View style={{ height: 1.5, backgroundColor: '#CBD5E1' }} />
          <View style={{ height: 1.5, backgroundColor: '#CBD5E1' }} />
          <View style={{ height: 1.5, backgroundColor: '#CBD5E1' }} />
        </View>
        {/* Conical Hopper */}
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: 25,
            borderRightWidth: 25,
            borderTopWidth: 24,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderTopColor: '#E2E8F0',
          }}
        />
        {/* Legs */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: 48, height: 28 }}>
          <View style={{ width: 3, height: '100%', backgroundColor: '#94A3B8' }} />
          <View style={{ width: 3, height: '100%', backgroundColor: '#94A3B8' }} />
        </View>
      </View>

      {/* Slanted Conveyor Belt Bridge */}
      <View
        style={{
          position: 'absolute',
          right: 110,
          top: 90,
          width: 145,
          height: 14,
          backgroundColor: '#E2E8F0',
          borderWidth: 1.2,
          borderColor: '#94A3B8',
          transform: [{ rotate: '-28deg' }],
          opacity: 0.85,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6 }}>
          <View style={{ width: 1.5, height: '100%', backgroundColor: '#94A3B8' }} />
          <View style={{ width: 1.5, height: '100%', backgroundColor: '#94A3B8' }} />
          <View style={{ width: 1.5, height: '100%', backgroundColor: '#94A3B8' }} />
          <View style={{ width: 1.5, height: '100%', backgroundColor: '#94A3B8' }} />
          <View style={{ width: 1.5, height: '100%', backgroundColor: '#94A3B8' }} />
        </View>
      </View>

      {/* Fly-Ash Brick Stacks Grid with Hollow Cavities */}
      <View
        style={{
          width: 232,
          backgroundColor: '#FFFFFF',
          borderWidth: 1.5,
          borderColor: '#CBD5E1',
          borderRadius: 10,
          padding: 7,
          gap: 5,
          shadowColor: '#000',
          shadowOffset: { width: -2, height: 4 },
          shadowOpacity: 0.08,
          shadowRadius: 8,
          elevation: 3,
          marginRight: 6,
          marginBottom: 10,
          zIndex: 3,
        }}
      >
        {/* Layer 1 */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4.5 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <View
              key={`b1-${i}`}
              style={{
                flex: 1,
                height: 18,
                backgroundColor: '#EDE8E3',
                borderWidth: 1,
                borderColor: '#CBD5E1',
                borderRadius: 3.5,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-evenly',
              }}
            >
              <View style={{ width: 4.5, height: 9, borderRadius: 2, backgroundColor: '#94A3B8' }} />
              <View style={{ width: 4.5, height: 9, borderRadius: 2, backgroundColor: '#94A3B8' }} />
            </View>
          ))}
        </View>

        {/* Layer 2 */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4.5 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <View
              key={`b2-${i}`}
              style={{
                flex: 1,
                height: 18,
                backgroundColor: '#EDE8E3',
                borderWidth: 1,
                borderColor: '#CBD5E1',
                borderRadius: 3.5,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-evenly',
              }}
            >
              <View style={{ width: 4.5, height: 9, borderRadius: 2, backgroundColor: '#94A3B8' }} />
              <View style={{ width: 4.5, height: 9, borderRadius: 2, backgroundColor: '#94A3B8' }} />
            </View>
          ))}
        </View>

        {/* Layer 3 */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4.5 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <View
              key={`b3-${i}`}
              style={{
                flex: 1,
                height: 18,
                backgroundColor: '#EDE8E3',
                borderWidth: 1,
                borderColor: '#CBD5E1',
                borderRadius: 3.5,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-evenly',
              }}
            >
              <View style={{ width: 4.5, height: 9, borderRadius: 2, backgroundColor: '#94A3B8' }} />
              <View style={{ width: 4.5, height: 9, borderRadius: 2, backgroundColor: '#94A3B8' }} />
            </View>
          ))}
        </View>

        {/* Layer 4 */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4.5 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <View
              key={`b4-${i}`}
              style={{
                flex: 1,
                height: 18,
                backgroundColor: '#EDE8E3',
                borderWidth: 1,
                borderColor: '#CBD5E1',
                borderRadius: 3.5,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-evenly',
              }}
            >
              <View style={{ width: 4.5, height: 9, borderRadius: 2, backgroundColor: '#94A3B8' }} />
              <View style={{ width: 4.5, height: 9, borderRadius: 2, backgroundColor: '#94A3B8' }} />
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

/**
 * Header Illustration for Accounts:
 * Soft mint background glow, clipboard checklist with green checkmarks,
 * and green calculator with display & keypad in the foreground.
 */
export function AccountsHeaderIllustration({ width = 126, height = 114 }: { width?: number; height?: number }) {
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      {/* Soft White Circular Backdrop Glow */}
      <View
        style={{
          position: 'absolute',
          right: width * 0.06,
          top: height * 0.08,
          width: width * 0.74,
          height: width * 0.74,
          borderRadius: (width * 0.74) / 2,
          backgroundColor: '#FFFFFF',
          opacity: 0.65,
        }}
      />

      {/* Decorative Mint Leaf Accent on left */}
      <View
        style={{
          position: 'absolute',
          left: width * 0.06,
          bottom: height * 0.18,
          width: width * 0.16,
          height: height * 0.28,
          backgroundColor: '#A7F3D0',
          borderTopLeftRadius: 18,
          borderBottomRightRadius: 18,
          transform: [{ rotate: '-25deg' }],
          opacity: 0.8,
        }}
      />

      {/* Floating Sparkle Top-Left */}
      <View style={{ position: 'absolute', top: height * 0.12, left: width * 0.1 }}>
        <View style={{ width: 10, height: 10, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', width: 9, height: 2, backgroundColor: '#34D399', borderRadius: 1 }} />
          <View style={{ position: 'absolute', width: 2, height: 9, backgroundColor: '#34D399', borderRadius: 1 }} />
        </View>
      </View>

      {/* Floating Sparkle Top-Right */}
      <View style={{ position: 'absolute', top: height * 0.08, right: width * 0.02 }}>
        <View style={{ width: 12, height: 12, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', width: 11, height: 2.5, backgroundColor: '#10B981', borderRadius: 1.25 }} />
          <View style={{ position: 'absolute', width: 2.5, height: 11, backgroundColor: '#10B981', borderRadius: 1.25 }} />
        </View>
      </View>

      {/* Clipboard Backing */}
      <View
        style={{
          position: 'absolute',
          left: width * 0.22,
          top: height * 0.1,
          width: width * 0.52,
          height: height * 0.84,
          backgroundColor: '#475569',
          borderRadius: 14,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.08,
          shadowRadius: 6,
          elevation: 2,
        }}
      >
        {/* Top Binder Clip */}
        <View
          style={{
            position: 'absolute',
            top: -height * 0.05,
            alignSelf: 'center',
            width: width * 0.22,
            height: height * 0.09,
            backgroundColor: '#1E293B',
            borderRadius: 5,
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 4,
          }}
        >
          <View style={{ width: width * 0.1, height: height * 0.034, borderRadius: 2, backgroundColor: '#64748B' }} />
        </View>

        {/* Paper Sheet */}
        <View
          style={{
            marginTop: height * 0.055,
            marginHorizontal: width * 0.03,
            height: height * 0.74,
            backgroundColor: '#FFFFFF',
            borderRadius: 8,
            borderWidth: 1,
            borderColor: '#E2E8F0',
            paddingHorizontal: 7,
            paddingVertical: 8,
            gap: 7,
          }}
        >
          {/* Checklist Item 1 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View
              style={{
                width: 7,
                height: 4,
                borderLeftWidth: 1.8,
                borderBottomWidth: 1.8,
                borderColor: '#10B981',
                transform: [{ rotate: '-45deg' }, { translateY: -1 }],
              }}
            />
            <View style={{ flex: 1, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 2 }} />
          </View>

          {/* Checklist Item 2 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View
              style={{
                width: 7,
                height: 4,
                borderLeftWidth: 1.8,
                borderBottomWidth: 1.8,
                borderColor: '#10B981',
                transform: [{ rotate: '-45deg' }, { translateY: -1 }],
              }}
            />
            <View style={{ width: '65%', height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 2 }} />
          </View>

          {/* Checklist Item 3 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View
              style={{
                width: 7,
                height: 4,
                borderLeftWidth: 1.8,
                borderBottomWidth: 1.8,
                borderColor: '#10B981',
                transform: [{ rotate: '-45deg' }, { translateY: -1 }],
              }}
            />
            <View style={{ width: '55%', height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 2 }} />
          </View>

          {/* Checklist Item 4 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View
              style={{
                width: 7,
                height: 4,
                borderLeftWidth: 1.8,
                borderBottomWidth: 1.8,
                borderColor: '#10B981',
                transform: [{ rotate: '-45deg' }, { translateY: -1 }],
              }}
            />
            <View style={{ width: '45%', height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 2 }} />
          </View>
        </View>
      </View>

      {/* 3D Green Calculator in Foreground (Lower-Right) */}
      <View
        style={{
          position: 'absolute',
          right: width * 0.08,
          bottom: height * 0.04,
          width: width * 0.35,
          height: height * 0.52,
          backgroundColor: '#0D8A58',
          borderRadius: 10,
          borderWidth: 1.5,
          borderColor: '#065F46',
          padding: 5,
          zIndex: 5,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.16,
          shadowRadius: 6,
          elevation: 4,
          justifyContent: 'space-between',
        }}
      >
        {/* Calculator LCD Screen */}
        <View
          style={{
            width: '100%',
            height: '28%',
            backgroundColor: '#064E3B',
            borderRadius: 4,
            borderWidth: 1,
            borderColor: '#047857',
            justifyContent: 'center',
            alignItems: 'flex-end',
            paddingHorizontal: 4,
          }}
        >
          <View style={{ width: '50%', height: 2.5, backgroundColor: '#34D399', borderRadius: 1 }} />
        </View>

        {/* Calculator Button Grid (3x3) */}
        <View style={{ gap: 2.5 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View style={{ width: 8, height: 6, borderRadius: 2, backgroundColor: '#059669' }} />
            <View style={{ width: 8, height: 6, borderRadius: 2, backgroundColor: '#059669' }} />
            <View style={{ width: 8, height: 6, borderRadius: 2, backgroundColor: '#059669' }} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View style={{ width: 8, height: 6, borderRadius: 2, backgroundColor: '#059669' }} />
            <View style={{ width: 8, height: 6, borderRadius: 2, backgroundColor: '#059669' }} />
            <View style={{ width: 8, height: 6, borderRadius: 2, backgroundColor: '#059669' }} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View style={{ width: 8, height: 6, borderRadius: 2, backgroundColor: '#059669' }} />
            <View style={{ width: 8, height: 6, borderRadius: 2, backgroundColor: '#059669' }} />
            <View style={{ width: 8, height: 6, borderRadius: 2, backgroundColor: '#10B981' }} />
          </View>
        </View>
      </View>
    </View>
  );
}

/**
 * 1. Receive Payment Icon (Arrow pointing down into open tray)
 * Semantic: Green (#0D8A58)
 */
export function IconReceivePayment({ size = 24, color = '#0D8A58' }: IconProps) {
  const stroke = Math.max(2, size * 0.085);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Downward Arrow Stem */}
      <View
        style={{
          position: 'absolute',
          top: size * 0.14,
          width: stroke,
          height: size * 0.44,
          backgroundColor: color,
          borderRadius: stroke / 2,
        }}
      />
      {/* Downward Arrowhead */}
      <View
        style={{
          position: 'absolute',
          top: size * 0.36,
          width: size * 0.38,
          height: size * 0.38,
          borderBottomWidth: stroke,
          borderRightWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
      {/* Bottom Tray */}
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.12,
          width: size * 0.74,
          height: size * 0.3,
          borderLeftWidth: stroke,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderBottomLeftRadius: size * 0.14,
          borderBottomRightRadius: size * 0.14,
        }}
      />
    </View>
  );
}

/**
 * 2. Vendor Payment Icon (Arrow pointing up out of tray)
 * Semantic: Blue (#2563EB)
 */
export function IconVendorPayment({ size = 24, color = '#2563EB' }: IconProps) {
  const stroke = Math.max(2, size * 0.085);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Upward Arrow Stem */}
      <View
        style={{
          position: 'absolute',
          top: size * 0.14,
          width: stroke,
          height: size * 0.44,
          backgroundColor: color,
          borderRadius: stroke / 2,
        }}
      />
      {/* Upward Arrowhead */}
      <View
        style={{
          position: 'absolute',
          top: size * 0.14,
          width: size * 0.38,
          height: size * 0.38,
          borderTopWidth: stroke,
          borderLeftWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
      {/* Bottom Tray */}
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.12,
          width: size * 0.74,
          height: size * 0.3,
          borderLeftWidth: stroke,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderBottomLeftRadius: size * 0.14,
          borderBottomRightRadius: size * 0.14,
        }}
      />
    </View>
  );
}

/**
 * 3. Cashier Accounts Icon (Payment Card with stripe & chip/badge)
 * Semantic: Purple (#8B5CF6)
 */
export function IconCashierCard({ size = 24, color = '#8B5CF6' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Card Outer Body */}
      <View
        style={{
          width: size * 0.88,
          height: size * 0.64,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.14,
          justifyContent: 'space-between',
          paddingVertical: size * 0.08,
          paddingHorizontal: size * 0.1,
        }}
      >
        {/* Top Magnetic Stripe */}
        <View
          style={{
            position: 'absolute',
            top: size * 0.12,
            left: 0,
            right: 0,
            height: stroke * 1.2,
            backgroundColor: color,
          }}
        />
        {/* Lower Left Chip / Heart Badge */}
        <View
          style={{
            position: 'absolute',
            bottom: size * 0.1,
            left: size * 0.12,
            width: size * 0.22,
            height: size * 0.18,
            borderRadius: 3,
            borderWidth: stroke * 0.9,
            borderColor: color,
          }}
        />
        {/* Lower Right mini line */}
        <View
          style={{
            position: 'absolute',
            bottom: size * 0.14,
            right: size * 0.12,
            width: size * 0.24,
            height: stroke * 0.9,
            backgroundColor: color,
            borderRadius: stroke / 2,
          }}
        />
      </View>
    </View>
  );
}

/**
 * 4. Expenses Receipt Icon (Document with wavy/zigzag bottom edge)
 * Semantic: Orange (#EA580C)
 */
export function IconExpensesReceipt({ size = 24, color = '#EA580C' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Receipt Body */}
      <View
        style={{
          width: size * 0.72,
          height: size * 0.84,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.1,
          paddingHorizontal: size * 0.1,
          paddingVertical: size * 0.14,
          justifyContent: 'space-between',
        }}
      >
        {/* Content line 1 */}
        <View style={{ width: '60%', height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
        {/* Content line 2 */}
        <View style={{ width: '80%', height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
        {/* Content line 3 */}
        <View style={{ width: '45%', height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
        {/* Zigzag / scalloped bottom cutout simulation */}
        <View
          style={{
            position: 'absolute',
            bottom: -stroke * 0.6,
            left: size * 0.15,
            right: size * 0.15,
            flexDirection: 'row',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ width: 3, height: stroke * 1.5, backgroundColor: '#FFFFFF', transform: [{ rotate: '45deg' }] }} />
          <View style={{ width: 3, height: stroke * 1.5, backgroundColor: '#FFFFFF', transform: [{ rotate: '-45deg' }] }} />
        </View>
      </View>
    </View>
  );
}

/**
 * 5. Labour Payment Group Icon (Two workers / team silhouette)
 * Semantic: Teal (#0D9488)
 */
export function IconLabourGroup({ size = 24, color = '#0D9488' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Back Person (Right offset) */}
      <View style={{ position: 'absolute', right: size * 0.1, top: size * 0.12, opacity: 0.65, alignItems: 'center' }}>
        <View
          style={{
            width: size * 0.28,
            height: size * 0.28,
            borderRadius: (size * 0.28) / 2,
            borderWidth: stroke,
            borderColor: color,
            marginBottom: size * 0.04,
          }}
        />
        <View
          style={{
            width: size * 0.44,
            height: size * 0.24,
            borderTopLeftRadius: size * 0.2,
            borderTopRightRadius: size * 0.2,
            borderWidth: stroke,
            borderColor: color,
            borderBottomWidth: 0,
          }}
        />
      </View>

      {/* Front Person (Left foreground) */}
      <View style={{ position: 'absolute', left: size * 0.1, bottom: size * 0.14, alignItems: 'center' }}>
        <View
          style={{
            width: size * 0.34,
            height: size * 0.34,
            borderRadius: (size * 0.34) / 2,
            borderWidth: stroke,
            borderColor: color,
            backgroundColor: '#FFFFFF',
            marginBottom: size * 0.04,
          }}
        />
        <View
          style={{
            width: size * 0.54,
            height: size * 0.28,
            borderTopLeftRadius: size * 0.24,
            borderTopRightRadius: size * 0.24,
            borderWidth: stroke,
            borderColor: color,
            backgroundColor: '#FFFFFF',
            borderBottomWidth: 0,
          }}
        />
      </View>
    </View>
  );
}

/**
 * Header Illustration for Operations:
 * Soft mint background glow, production process card with workflow checkmarks,
 * and 3D emerald manufacturing plant / conveyor unit with stacked brick tokens.
 */
export function OperationsHeaderIllustration({ width = 114, height = 104 }: { width?: number; height?: number }) {
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      {/* Soft White Circular Backdrop Glow */}
      <View
        style={{
          position: 'absolute',
          right: width * 0.04,
          top: height * 0.06,
          width: width * 0.76,
          height: width * 0.76,
          borderRadius: (width * 0.76) / 2,
          backgroundColor: '#FFFFFF',
          opacity: 0.75,
        }}
      />

      {/* Decorative Mint Accent on left */}
      <View
        style={{
          position: 'absolute',
          left: width * 0.04,
          bottom: height * 0.16,
          width: width * 0.16,
          height: height * 0.28,
          backgroundColor: '#A7F3D0',
          borderTopLeftRadius: 18,
          borderBottomRightRadius: 18,
          transform: [{ rotate: '-25deg' }],
          opacity: 0.8,
        }}
      />

      {/* Floating Sparkle Cross Top-Left */}
      <View style={{ position: 'absolute', top: height * 0.1, left: width * 0.08 }}>
        <View style={{ width: 10, height: 10, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', width: 9, height: 2, backgroundColor: '#34D399', borderRadius: 1 }} />
          <View style={{ position: 'absolute', width: 2, height: 9, backgroundColor: '#34D399', borderRadius: 1 }} />
        </View>
      </View>

      {/* Floating Sparkle Cross Top-Right */}
      <View style={{ position: 'absolute', top: height * 0.06, right: width * 0.02 }}>
        <View style={{ width: 12, height: 12, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', width: 11, height: 2.5, backgroundColor: '#10B981', borderRadius: 1.25 }} />
          <View style={{ position: 'absolute', width: 2.5, height: 11, backgroundColor: '#10B981', borderRadius: 1.25 }} />
        </View>
      </View>

      {/* Small floating ring / dot */}
      <View
        style={{
          position: 'absolute',
          top: height * 0.32,
          left: width * 0.02,
          width: 6,
          height: 6,
          borderRadius: 3,
          borderWidth: 1.5,
          borderColor: '#10B981',
          opacity: 0.7,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: height * 0.22,
          right: width * 0.02,
          width: 5,
          height: 5,
          borderRadius: 2.5,
          backgroundColor: '#34D399',
          opacity: 0.6,
        }}
      />

      {/* Process Workflow Sheet Backing */}
      <View
        style={{
          position: 'absolute',
          left: width * 0.2,
          top: height * 0.08,
          width: width * 0.54,
          height: height * 0.84,
          backgroundColor: '#FFFFFF',
          borderRadius: 12,
          borderWidth: 1,
          borderColor: '#E2E8F0',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.08,
          shadowRadius: 6,
          elevation: 2,
          paddingHorizontal: 8,
          paddingVertical: 9,
          justifyContent: 'space-between',
        }}
      >
        {/* Top Header Tab & Status Line */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
          <View style={{ width: '45%', height: 4, backgroundColor: '#0D8A58', borderRadius: 2 }} />
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#E8F8F0', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#10B981' }} />
          </View>
        </View>

        {/* Workflow Step 1: Production Run */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View
            style={{
              width: 7,
              height: 4,
              borderLeftWidth: 1.8,
              borderBottomWidth: 1.8,
              borderColor: '#10B981',
              transform: [{ rotate: '-45deg' }, { translateY: -1 }],
            }}
          />
          <View style={{ flex: 1, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 2 }} />
        </View>

        {/* Workflow Step 2: Quality & Stock */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View
            style={{
              width: 7,
              height: 4,
              borderLeftWidth: 1.8,
              borderBottomWidth: 1.8,
              borderColor: '#10B981',
              transform: [{ rotate: '-45deg' }, { translateY: -1 }],
            }}
          />
          <View style={{ width: '70%', height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 2 }} />
        </View>

        {/* Workflow Step 3: Dispatch & Billing */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View
            style={{
              width: 7,
              height: 4,
              borderLeftWidth: 1.8,
              borderBottomWidth: 1.8,
              borderColor: '#10B981',
              transform: [{ rotate: '-45deg' }, { translateY: -1 }],
            }}
          />
          <View style={{ width: '55%', height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 2 }} />
        </View>

        {/* Workflow Step 4: Mini Bar Progress */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 }}>
          <View style={{ flex: 1, height: 3, backgroundColor: '#E2E8F0', borderRadius: 1.5, overflow: 'hidden' }}>
            <View style={{ width: '75%', height: '100%', backgroundColor: '#34D399', borderRadius: 1.5 }} />
          </View>
        </View>
      </View>

      {/* Stack of Finished Brick Discs (Lower-Left Foreground) */}
      <View
        style={{
          position: 'absolute',
          left: width * 0.12,
          bottom: height * 0.06,
          zIndex: 6,
          alignItems: 'center',
        }}
      >
        <View
          style={{
            width: width * 0.18,
            height: height * 0.07,
            borderRadius: (height * 0.07) / 2,
            backgroundColor: '#34D399',
            borderWidth: 1,
            borderColor: '#059669',
            marginBottom: -height * 0.035,
          }}
        />
        <View
          style={{
            width: width * 0.18,
            height: height * 0.07,
            borderRadius: (height * 0.07) / 2,
            backgroundColor: '#10B981',
            borderWidth: 1,
            borderColor: '#047857',
            marginBottom: -height * 0.035,
          }}
        />
        <View
          style={{
            width: width * 0.18,
            height: height * 0.07,
            borderRadius: (height * 0.07) / 2,
            backgroundColor: '#0D8A58',
            borderWidth: 1,
            borderColor: '#064E3B',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.15,
            shadowRadius: 3,
            elevation: 2,
          }}
        />
      </View>

      {/* 3D Emerald Plant & Conveyor Unit in Foreground (Lower-Right) */}
      <View
        style={{
          position: 'absolute',
          right: width * 0.06,
          bottom: height * 0.04,
          width: width * 0.38,
          height: height * 0.54,
          backgroundColor: '#0D8A58',
          borderRadius: 11,
          borderWidth: 1.5,
          borderColor: '#065F46',
          padding: 5,
          zIndex: 5,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.16,
          shadowRadius: 6,
          elevation: 4,
          justifyContent: 'space-between',
        }}
      >
        {/* Factory Roof Sawteeth & Chimney */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: '36%' }}>
          {/* Smokestack */}
          <View
            style={{
              width: 7,
              height: '90%',
              backgroundColor: '#064E3B',
              borderTopLeftRadius: 2,
              borderTopRightRadius: 2,
            }}
          />
          {/* Sawtooth 1 */}
          <View
            style={{
              width: 0,
              height: 0,
              borderLeftWidth: 8,
              borderLeftColor: 'transparent',
              borderBottomWidth: 11,
              borderBottomColor: '#34D399',
            }}
          />
          {/* Sawtooth 2 */}
          <View
            style={{
              width: 0,
              height: 0,
              borderLeftWidth: 8,
              borderLeftColor: 'transparent',
              borderBottomWidth: 11,
              borderBottomColor: '#10B981',
            }}
          />
          {/* Sawtooth 3 */}
          <View
            style={{
              width: 0,
              height: 0,
              borderLeftWidth: 8,
              borderLeftColor: 'transparent',
              borderBottomWidth: 11,
              borderBottomColor: '#059669',
            }}
          />
        </View>

        {/* Central Operations Window / Dial Screen */}
        <View
          style={{
            width: '100%',
            height: '24%',
            backgroundColor: '#064E3B',
            borderRadius: 3.5,
            borderWidth: 1,
            borderColor: '#047857',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-around',
            paddingHorizontal: 3,
          }}
        >
          <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#34D399' }} />
          <View style={{ flex: 1, height: 2, backgroundColor: '#10B981', borderRadius: 1, marginHorizontal: 3 }} />
          <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#34D399' }} />
        </View>

        {/* Conveyor Belt Track with Roller Dots */}
        <View
          style={{
            width: '100%',
            height: '22%',
            backgroundColor: '#065F46',
            borderRadius: 3,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-evenly',
          }}
        >
          <View style={{ width: 3.5, height: 3.5, borderRadius: 1.75, backgroundColor: '#34D399' }} />
          <View style={{ width: 3.5, height: 3.5, borderRadius: 1.75, backgroundColor: '#34D399' }} />
          <View style={{ width: 3.5, height: 3.5, borderRadius: 1.75, backgroundColor: '#34D399' }} />
          <View style={{ width: 3.5, height: 3.5, borderRadius: 1.75, backgroundColor: '#34D399' }} />
        </View>
      </View>
    </View>
  );
}

/**
 * Production Factory Card Icon
 * Clean emerald green factory with 3 sawtooth roofs, chimney, and conveyor rollers.
 */
export function IconProductionFactory({ size = 26, color = '#0D8A58' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Factory Roof & Chimney */}
      <View
        style={{
          width: size * 0.88,
          height: size * 0.44,
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
        }}
      >
        {/* Chimney on left */}
        <View
          style={{
            width: size * 0.16,
            height: size * 0.4,
            backgroundColor: color,
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
          }}
        />
        {/* Sawtooth 1 */}
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: size * 0.22,
            borderLeftColor: 'transparent',
            borderBottomWidth: size * 0.32,
            borderBottomColor: color,
          }}
        />
        {/* Sawtooth 2 */}
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: size * 0.22,
            borderLeftColor: 'transparent',
            borderBottomWidth: size * 0.32,
            borderBottomColor: color,
          }}
        />
        {/* Sawtooth 3 */}
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: size * 0.22,
            borderLeftColor: 'transparent',
            borderBottomWidth: size * 0.32,
            borderBottomColor: color,
          }}
        />
      </View>

      {/* Conveyor Base Frame with 5 dots */}
      <View
        style={{
          width: size * 0.88,
          height: size * 0.24,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.08,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-evenly',
          marginTop: size * 0.04,
        }}
      >
        <View style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: color }} />
        <View style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: color }} />
        <View style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: color }} />
        <View style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: color }} />
        <View style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: color }} />
      </View>
    </View>
  );
}

/**
 * 3D Isometric Cube Icon for Raw Material & Inventory
 * Isometric cube box with clean outline and top/side perspective in Blue (#2563EB)
 */
export function IconIsometricCube({ size = 26, color = '#2563EB' }: IconProps) {
  const stroke = 2;
  const w = size * 0.82;
  const h = size * 0.84;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: w, height: h, alignItems: 'center', justifyContent: 'center' }}>
        {/* Top diamond facet */}
        <View
          style={{
            position: 'absolute',
            top: 2,
            width: w * 0.62,
            height: w * 0.62,
            borderWidth: stroke,
            borderColor: color,
            borderRadius: 2.5,
            transform: [{ rotate: '45deg' }, { scaleY: 0.54 }],
          }}
        />

        {/* Left facet border */}
        <View
          style={{
            position: 'absolute',
            left: 1.5,
            bottom: 2,
            width: w * 0.46,
            height: h * 0.5,
            borderLeftWidth: stroke,
            borderBottomWidth: stroke,
            borderColor: color,
            borderBottomLeftRadius: 3,
            transform: [{ skewY: '28deg' }],
          }}
        />

        {/* Right facet border */}
        <View
          style={{
            position: 'absolute',
            right: 1.5,
            bottom: 2,
            width: w * 0.46,
            height: h * 0.5,
            borderRightWidth: stroke,
            borderBottomWidth: stroke,
            borderColor: color,
            borderBottomRightRadius: 3,
            transform: [{ skewY: '-28deg' }],
          }}
        />

        {/* Center vertical seam */}
        <View
          style={{
            position: 'absolute',
            bottom: 2,
            width: stroke,
            height: h * 0.48,
            backgroundColor: color,
          }}
        />
      </View>
    </View>
  );
}

/**
 * Sales & Billing Invoice Card Icon
 * Clean document sheet with top dog-ear fold and orange circular ₹ badge
 */
export function IconSalesInvoiceBadge({ size = 26, color = '#EA580C' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  const docW = size * 0.74;
  const docH = size * 0.86;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Invoice Document Body */}
      <View
        style={{
          width: docW,
          height: docH,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.1,
          paddingHorizontal: size * 0.1,
          paddingTop: size * 0.16,
          paddingBottom: size * 0.1,
          justifyContent: 'flex-start',
          gap: size * 0.09,
          backgroundColor: '#FFFFFF',
        }}
      >
        {/* Line 1 */}
        <View style={{ width: '55%', height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
        {/* Line 2 */}
        <View style={{ width: '75%', height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
        {/* Line 3 */}
        <View style={{ width: '40%', height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />

        {/* Top-Right Dog Ear folded corner */}
        <View
          style={{
            position: 'absolute',
            top: -1,
            right: -1,
            width: size * 0.22,
            height: size * 0.22,
            borderBottomWidth: stroke,
            borderLeftWidth: stroke,
            borderColor: color,
            backgroundColor: '#FFFFFF',
            borderBottomLeftRadius: 2,
          }}
        />
      </View>

      {/* ₹ Currency Circular Badge (Bottom-Right) */}
      <View
        style={{
          position: 'absolute',
          right: -size * 0.04,
          bottom: -size * 0.02,
          width: size * 0.44,
          height: size * 0.44,
          borderRadius: (size * 0.44) / 2,
          backgroundColor: color,
          borderWidth: 1.5,
          borderColor: '#FFFFFF',
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.12,
          shadowRadius: 2,
          elevation: 2,
        }}
      >
        <Text
          style={{
            color: '#FFFFFF',
            fontSize: 10.5,
            fontWeight: '900',
            lineHeight: 12,
            textAlign: 'center',
            includeFontPadding: false,
          }}
        >
          ₹
        </Text>
      </View>
    </View>
  );
}

/**
 * Header Illustration for People:
 * Stylized workforce/team illustration featuring:
 * - Soft cloud shapes in the sky (#EDF2F7)
 * - Subtle background urban buildings in pale slate (#EDF2F7, #E2E8F0) with window grids
 * - Central dark emerald figure (#0D8A58) with two supporting pale mint figures (#A7D7C5)
 * - Ground greenery and leaf accents at the base
 */
export function PeopleHeaderIllustration({ width = 142, height = 110 }: { width?: number; height?: number }) {
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'flex-end', position: 'relative' }}>
      {/* Background Cloud (Top Left) */}
      <View
        style={{
          position: 'absolute',
          top: height * 0.10,
          left: width * 0.12,
          width: width * 0.20,
          height: height * 0.12,
          backgroundColor: '#EDF2F7',
          borderRadius: 8,
          opacity: 0.8,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: height * 0.06,
          left: width * 0.18,
          width: width * 0.13,
          height: height * 0.13,
          backgroundColor: '#EDF2F7',
          borderRadius: 7,
          opacity: 0.8,
        }}
      />

      {/* Background Cloud (Top Right) */}
      <View
        style={{
          position: 'absolute',
          top: height * 0.08,
          right: width * 0.14,
          width: width * 0.22,
          height: height * 0.12,
          backgroundColor: '#EDF2F7',
          borderRadius: 8,
          opacity: 0.8,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: height * 0.04,
          right: width * 0.18,
          width: width * 0.14,
          height: height * 0.14,
          backgroundColor: '#EDF2F7',
          borderRadius: 7.5,
          opacity: 0.8,
        }}
      />

      {/* Background Buildings Skyline */}
      <View
        style={{
          position: 'absolute',
          bottom: height * 0.14,
          left: width * 0.02,
          right: width * 0.02,
          height: height * 0.68,
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          opacity: 0.65,
        }}
      >
        {/* Building 1 (Far Left) */}
        <View
          style={{
            width: width * 0.11,
            height: '62%',
            backgroundColor: '#EDF2F7',
            borderTopLeftRadius: 3,
            borderTopRightRadius: 3,
            paddingHorizontal: 2,
            paddingVertical: 3,
            gap: 3,
            alignItems: 'center',
          }}
        >
          <View style={{ width: 3.5, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 1 }} />
          <View style={{ width: 3.5, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 1 }} />
          <View style={{ width: 3.5, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 1 }} />
        </View>

        {/* Building 2 (Mid-Left Tall) */}
        <View
          style={{
            width: width * 0.13,
            height: '88%',
            backgroundColor: '#E2E8F0',
            borderTopLeftRadius: 3,
            borderTopRightRadius: 3,
            paddingHorizontal: 2,
            paddingVertical: 3,
            gap: 3.5,
            alignItems: 'center',
          }}
        >
          <View style={{ width: 4.5, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 1 }} />
          <View style={{ width: 4.5, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 1 }} />
          <View style={{ width: 4.5, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 1 }} />
          <View style={{ width: 4.5, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 1 }} />
        </View>

        {/* Building 3 (Mid-Right Tall) */}
        <View
          style={{
            width: width * 0.13,
            height: '98%',
            backgroundColor: '#E2E8F0',
            borderTopLeftRadius: 3,
            borderTopRightRadius: 3,
            paddingHorizontal: 2,
            paddingVertical: 3,
            gap: 3.5,
            alignItems: 'center',
          }}
        >
          <View style={{ width: 4.5, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 1 }} />
          <View style={{ width: 4.5, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 1 }} />
          <View style={{ width: 4.5, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 1 }} />
          <View style={{ width: 4.5, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 1 }} />
        </View>

        {/* Building 4 (Far Right) */}
        <View
          style={{
            width: width * 0.11,
            height: '70%',
            backgroundColor: '#EDF2F7',
            borderTopLeftRadius: 3,
            borderTopRightRadius: 3,
            paddingHorizontal: 2,
            paddingVertical: 3,
            gap: 3,
            alignItems: 'center',
          }}
        >
          <View style={{ width: 3.5, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 1 }} />
          <View style={{ width: 3.5, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 1 }} />
          <View style={{ width: 3.5, height: 3.5, backgroundColor: '#CBD5E1', borderRadius: 1 }} />
        </View>
      </View>

      {/* 3 Stylized People Figures */}
      <View
        style={{
          width: width * 0.90,
          height: height * 0.78,
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'center',
          zIndex: 3,
        }}
      >
        {/* Left Supporting Person (Pale Mint) */}
        <View
          style={{
            alignItems: 'center',
            marginRight: -width * 0.04,
            zIndex: 1,
          }}
        >
          {/* Head */}
          <View
            style={{
              width: width * 0.17,
              height: width * 0.17,
              borderRadius: (width * 0.17) / 2,
              backgroundColor: '#A7D7C5',
              marginBottom: 4,
            }}
          />
          {/* Torso */}
          <View
            style={{
              width: width * 0.27,
              height: height * 0.44,
              backgroundColor: '#A7D7C5',
              borderTopLeftRadius: width * 0.135,
              borderTopRightRadius: width * 0.135,
            }}
          />
        </View>

        {/* Central Person (Front, Dark Emerald) */}
        <View
          style={{
            alignItems: 'center',
            zIndex: 4,
            marginBottom: 0,
          }}
        >
          {/* Head */}
          <View
            style={{
              width: width * 0.20,
              height: width * 0.20,
              borderRadius: (width * 0.20) / 2,
              backgroundColor: '#0D8A58',
              marginBottom: 4,
            }}
          />
          {/* Torso */}
          <View
            style={{
              width: width * 0.33,
              height: height * 0.52,
              backgroundColor: '#0D8A58',
              borderTopLeftRadius: width * 0.165,
              borderTopRightRadius: width * 0.165,
            }}
          />
        </View>

        {/* Right Supporting Person (Pale Mint) */}
        <View
          style={{
            alignItems: 'center',
            marginLeft: -width * 0.04,
            zIndex: 1,
          }}
        >
          {/* Head */}
          <View
            style={{
              width: width * 0.17,
              height: width * 0.17,
              borderRadius: (width * 0.17) / 2,
              backgroundColor: '#A7D7C5',
              marginBottom: 4,
            }}
          />
          {/* Torso */}
          <View
            style={{
              width: width * 0.27,
              height: height * 0.44,
              backgroundColor: '#A7D7C5',
              borderTopLeftRadius: width * 0.135,
              borderTopRightRadius: width * 0.135,
            }}
          />
        </View>
      </View>

      {/* Decorative Ground Foliage / Leaf Accents */}
      {/* Left Bush */}
      <View
        style={{
          position: 'absolute',
          left: width * 0.02,
          bottom: height * 0.02,
          zIndex: 5,
          flexDirection: 'row',
          alignItems: 'flex-end',
        }}
      >
        <View
          style={{
            width: 10,
            height: 14,
            backgroundColor: '#0D8A58',
            borderTopLeftRadius: 8,
            borderTopRightRadius: 8,
            transform: [{ rotate: '-20deg' }],
          }}
        />
        <View
          style={{
            width: 13,
            height: 18,
            backgroundColor: '#059669',
            borderTopLeftRadius: 10,
            borderTopRightRadius: 10,
            marginLeft: -4,
          }}
        />
      </View>

      {/* Right Bush */}
      <View
        style={{
          position: 'absolute',
          right: width * 0.02,
          bottom: height * 0.02,
          zIndex: 5,
          flexDirection: 'row',
          alignItems: 'flex-end',
        }}
      >
        <View
          style={{
            width: 13,
            height: 18,
            backgroundColor: '#059669',
            borderTopLeftRadius: 10,
            borderTopRightRadius: 10,
          }}
        />
        <View
          style={{
            width: 10,
            height: 14,
            backgroundColor: '#0D8A58',
            borderTopLeftRadius: 8,
            borderTopRightRadius: 8,
            marginLeft: -4,
            transform: [{ rotate: '20deg' }],
          }}
        />
      </View>
    </View>
  );
}

/**
 * Customers Icon (Outline)
 * Clean user group outline for Customers
 */
export function IconPeopleCustomersOutline({ size = 26, color = '#2563EB' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.075);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Primary Person (Left foreground) */}
      <View style={{ position: 'absolute', left: size * 0.09, bottom: size * 0.12, alignItems: 'center', zIndex: 2 }}>
        {/* Head */}
        <View
          style={{
            width: size * 0.32,
            height: size * 0.32,
            borderRadius: (size * 0.32) / 2,
            borderWidth: stroke,
            borderColor: color,
            marginBottom: 2,
          }}
        />
        {/* Shoulders */}
        <View
          style={{
            width: size * 0.52,
            height: size * 0.28,
            borderTopLeftRadius: size * 0.26,
            borderTopRightRadius: size * 0.26,
            borderWidth: stroke,
            borderColor: color,
            borderBottomWidth: stroke,
            borderRadius: 3,
          }}
        />
      </View>

      {/* Secondary Person (Right offset) */}
      <View style={{ position: 'absolute', right: size * 0.09, bottom: size * 0.18, alignItems: 'center', opacity: 0.95 }}>
        {/* Head */}
        <View
          style={{
            width: size * 0.28,
            height: size * 0.28,
            borderRadius: (size * 0.28) / 2,
            borderWidth: stroke,
            borderColor: color,
            marginBottom: 2,
          }}
        />
        {/* Shoulders */}
        <View
          style={{
            width: size * 0.44,
            height: size * 0.24,
            borderTopLeftRadius: size * 0.22,
            borderTopRightRadius: size * 0.22,
            borderWidth: stroke,
            borderColor: color,
            borderBottomWidth: stroke,
            borderRadius: 3,
          }}
        />
      </View>
    </View>
  );
}

/**
 * Vendors Handshake Outline
 * Clean partnership / handshake outline
 */
export function IconVendorsHandshakeOutline({ size = 26, color = '#EA580C' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.075);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size * 0.90, height: size * 0.70, alignItems: 'center', justifyContent: 'center' }}>
        {/* Left Arm / Sleeve */}
        <View
          style={{
            position: 'absolute',
            left: 0,
            width: size * 0.22,
            height: size * 0.32,
            borderWidth: stroke,
            borderColor: color,
            borderRadius: 2,
            transform: [{ rotate: '25deg' }],
          }}
        />

        {/* Right Arm / Sleeve */}
        <View
          style={{
            position: 'absolute',
            right: 0,
            width: size * 0.22,
            height: size * 0.32,
            borderWidth: stroke,
            borderColor: color,
            borderRadius: 2,
            transform: [{ rotate: '-25deg' }],
          }}
        />

        {/* Center Interlocking Hands Body */}
        <View
          style={{
            width: size * 0.50,
            height: size * 0.36,
            borderWidth: stroke,
            borderColor: color,
            borderRadius: 6,
            alignItems: 'center',
            justifyContent: 'space-evenly',
            paddingVertical: 2,
            zIndex: 2,
          }}
        >
          <View style={{ width: '80%', height: stroke * 0.9, backgroundColor: color, borderRadius: stroke / 2 }} />
          <View style={{ width: '60%', height: stroke * 0.9, backgroundColor: color, borderRadius: stroke / 2 }} />
        </View>

        {/* Clasped Thumb Wrap */}
        <View
          style={{
            position: 'absolute',
            top: size * 0.08,
            left: size * 0.28,
            width: size * 0.22,
            height: size * 0.16,
            borderTopWidth: stroke,
            borderLeftWidth: stroke,
            borderColor: color,
            borderTopLeftRadius: 5,
            zIndex: 3,
          }}
        />
      </View>
    </View>
  );
}

/**
 * Labour Worker Outline
 * Clean safety helmet / hard hat worker outline
 */
export function IconLabourWorkerOutline({ size = 26, color = '#0D8A58' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.075);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Helmet Dome */}
      <View
        style={{
          width: size * 0.52,
          height: size * 0.26,
          borderTopLeftRadius: size * 0.26,
          borderTopRightRadius: size * 0.26,
          borderWidth: stroke,
          borderColor: color,
          zIndex: 3,
          alignItems: 'center',
        }}
      >
        {/* Helmet Top Ridge */}
        <View
          style={{
            width: stroke,
            height: '60%',
            backgroundColor: color,
            borderRadius: stroke / 2,
          }}
        />
      </View>

      {/* Helmet Brim */}
      <View
        style={{
          width: size * 0.68,
          height: stroke * 1.3,
          backgroundColor: color,
          borderRadius: stroke / 2,
          marginTop: -stroke * 0.65,
          zIndex: 4,
        }}
      />

      {/* Face */}
      <View
        style={{
          width: size * 0.38,
          height: size * 0.20,
          borderBottomLeftRadius: size * 0.19,
          borderBottomRightRadius: size * 0.19,
          borderWidth: stroke,
          borderColor: color,
          borderTopWidth: 0,
          zIndex: 2,
          marginTop: -stroke * 0.3,
        }}
      />

      {/* Shoulders */}
      <View
        style={{
          width: size * 0.74,
          height: size * 0.22,
          borderTopLeftRadius: size * 0.22,
          borderTopRightRadius: size * 0.22,
          borderWidth: stroke,
          borderColor: color,
          borderBottomWidth: stroke,
          borderRadius: 2,
          zIndex: 1,
          marginTop: -stroke * 0.3,
        }}
      />
    </View>
  );
}

/**
 * Staff ID Badge Outline Icon (Purple)
 * Clean employee ID lanyard card outline with avatar & lines
 */
export function IconStaffBadgeOutline({ size = 26, color = '#7C3AED' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.075);
  const cardW = size * 0.70;
  const cardH = size * 0.84;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Top Lanyard Clip Loop */}
      <View
        style={{
          width: size * 0.22,
          height: size * 0.13,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: 3,
          marginBottom: -stroke * 0.5,
          zIndex: 3,
          backgroundColor: '#F5F3FF',
        }}
      />

      {/* Card Outer Body */}
      <View
        style={{
          width: cardW,
          height: cardH,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.12,
          backgroundColor: '#F5F3FF',
          paddingHorizontal: size * 0.08,
          paddingTop: size * 0.10,
          paddingBottom: size * 0.08,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {/* Top Punch Hole Slot */}
        <View
          style={{
            width: size * 0.18,
            height: stroke * 1.1,
            backgroundColor: color,
            borderRadius: 1,
            marginBottom: 2,
          }}
        />

        {/* User Mini Avatar */}
        <View style={{ alignItems: 'center', marginBottom: 2 }}>
          {/* Avatar Head */}
          <View
            style={{
              width: size * 0.20,
              height: size * 0.20,
              borderRadius: (size * 0.20) / 2,
              borderWidth: stroke * 0.9,
              borderColor: color,
              marginBottom: 1,
            }}
          />
          {/* Avatar Shoulders */}
          <View
            style={{
              width: size * 0.36,
              height: size * 0.13,
              borderTopLeftRadius: size * 0.14,
              borderTopRightRadius: size * 0.14,
              borderWidth: stroke * 0.9,
              borderColor: color,
              borderBottomWidth: 0,
            }}
          />
        </View>

        {/* Text Lines */}
        <View style={{ width: '100%', gap: 3, alignItems: 'center' }}>
          <View style={{ width: '75%', height: stroke * 0.9, backgroundColor: color, borderRadius: stroke / 2 }} />
          <View style={{ width: '48%', height: stroke * 0.9, backgroundColor: color, borderRadius: stroke / 2 }} />
        </View>
      </View>
    </View>
  );
}

/**
 * Chevron Down Icon (Language Selector)
 */
export function IconChevronDown({ size = 16, color = '#07833F' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.11);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.44,
          height: size * 0.44,
          borderBottomWidth: stroke,
          borderRightWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }, { translateY: -size * 0.08 }],
        }}
      />
    </View>
  );
}

/**
 * Sync / Refresh Status Icon
 */
export function IconSync({ size = 24, color = '#07833F' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.085);
  const radius = size * 0.36;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: radius * 2,
          height: radius * 2,
          borderRadius: radius,
          borderWidth: stroke,
          borderColor: color,
          borderTopColor: 'transparent',
          transform: [{ rotate: '-35deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.16,
          right: size * 0.16,
          width: size * 0.22,
          height: size * 0.22,
          borderTopWidth: stroke,
          borderRightWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

/**
 * Masters / Layers Stack Icon
 */
export function IconLayers({ size = 24, color = '#1473E6' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  const w = size * 0.74;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Top Rhombus */}
      <View
        style={{
          position: 'absolute',
          top: size * 0.14,
          width: w * 0.72,
          height: w * 0.72,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: 2,
          transform: [{ rotate: '45deg' }, { scaleY: 0.46 }],
        }}
      />
      {/* Middle Chevron */}
      <View
        style={{
          position: 'absolute',
          top: size * 0.38,
          width: w * 0.72,
          height: w * 0.72,
          borderBottomWidth: stroke,
          borderRightWidth: stroke,
          borderColor: color,
          borderRadius: 2,
          transform: [{ rotate: '45deg' }, { scaleY: 0.46 }],
        }}
      />
      {/* Bottom Chevron */}
      <View
        style={{
          position: 'absolute',
          top: size * 0.58,
          width: w * 0.72,
          height: w * 0.72,
          borderBottomWidth: stroke,
          borderRightWidth: stroke,
          borderColor: color,
          borderRadius: 2,
          transform: [{ rotate: '45deg' }, { scaleY: 0.46 }],
        }}
      />
    </View>
  );
}

/**
 * Reports / Bar Chart Icon in Rounded Frame
 */
export function IconBarChart({ size = 24, color = '#F97316' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  const barWidth = size * 0.12;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.82,
          height: size * 0.82,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.18,
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'center',
          paddingBottom: size * 0.12,
          gap: size * 0.08,
        }}
      >
        {/* Left bar (short) */}
        <View
          style={{
            width: barWidth,
            height: size * 0.24,
            backgroundColor: color,
            borderRadius: barWidth / 2,
          }}
        />
        {/* Middle bar (tall) */}
        <View
          style={{
            width: barWidth,
            height: size * 0.44,
            backgroundColor: color,
            borderRadius: barWidth / 2,
          }}
        />
        {/* Right bar (medium) */}
        <View
          style={{
            width: barWidth,
            height: size * 0.32,
            backgroundColor: color,
            borderRadius: barWidth / 2,
          }}
        />
      </View>
    </View>
  );
}

/**
 * Logout Door Arrow Icon
 */
export function IconLogout({ size = 22, color = '#FFFFFF' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.09);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Door frame */}
      <View
        style={{
          position: 'absolute',
          left: size * 0.12,
          width: size * 0.44,
          height: size * 0.74,
          borderTopWidth: stroke,
          borderLeftWidth: stroke,
          borderBottomWidth: stroke,
          borderTopLeftRadius: size * 0.12,
          borderBottomLeftRadius: size * 0.12,
          borderColor: color,
        }}
      />
      {/* Horizontal exit arrow stem */}
      <View
        style={{
          position: 'absolute',
          left: size * 0.32,
          width: size * 0.44,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
        }}
      />
      {/* Arrowhead */}
      <View
        style={{
          position: 'absolute',
          right: size * 0.12,
          width: size * 0.28,
          height: size * 0.28,
          borderTopWidth: stroke,
          borderRightWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

/**
 * Header Illustration for More Screen:
 * Features a soft white backdrop glow, emerald sparkles, and a stylized 3D settings/preferences console
 * matching the exact visual style, depth, and color harmony of Operations/Accounts/People illustrations.
 */
export function MoreHeaderIllustration({ width = 132, height = 105 }: { width?: number; height?: number }) {
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
      {/* Soft White Circular Backdrop Glow */}
      <View
        style={{
          position: 'absolute',
          right: width * 0.08,
          top: height * 0.06,
          width: width * 0.76,
          height: width * 0.76,
          borderRadius: (width * 0.76) / 2,
          backgroundColor: '#FFFFFF',
          opacity: 0.65,
        }}
      />

      {/* Background Soft Cloud/Pill Accent Top-Left */}
      <View
        style={{
          position: 'absolute',
          top: height * 0.08,
          left: width * 0.08,
          width: width * 0.22,
          height: height * 0.14,
          backgroundColor: '#EDF2F7',
          borderRadius: 8,
          opacity: 0.8,
        }}
      />

      {/* Floating Emerald Sparkle Top-Left */}
      <View style={{ position: 'absolute', top: height * 0.12, left: width * 0.04 }}>
        <View style={{ width: 10, height: 10, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', width: 9, height: 2, backgroundColor: '#34D399', borderRadius: 1 }} />
          <View style={{ position: 'absolute', width: 2, height: 9, backgroundColor: '#34D399', borderRadius: 1 }} />
        </View>
      </View>

      {/* Floating Emerald Sparkle Top-Right */}
      <View style={{ position: 'absolute', top: height * 0.06, right: width * 0.02 }}>
        <View style={{ width: 12, height: 12, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', width: 11, height: 2.5, backgroundColor: '#10B981', borderRadius: 1.25 }} />
          <View style={{ position: 'absolute', width: 2.5, height: 11, backgroundColor: '#10B981', borderRadius: 1.25 }} />
        </View>
      </View>

      {/* Main Settings Card / Console in Background */}
      <View
        style={{
          position: 'absolute',
          left: width * 0.22,
          bottom: height * 0.06,
          width: width * 0.62,
          height: height * 0.82,
          backgroundColor: '#FFFFFF',
          borderRadius: 16,
          borderWidth: 1.5,
          borderColor: '#E2E8F0',
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.08,
          shadowRadius: 8,
          elevation: 2,
          padding: 10,
          justifyContent: 'space-between',
        }}
      >
        {/* Top Mini Toolbar */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ width: 24, height: 5, borderRadius: 2.5, backgroundColor: '#CBD5E1' }} />
          <View style={{ flexDirection: 'row', gap: 3 }}>
            <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: '#34D399' }} />
            <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: '#60A5FA' }} />
          </View>
        </View>

        {/* Row 1: Setting slider toggle */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#F8FAFC',
            borderRadius: 8,
            paddingHorizontal: 8,
            paddingVertical: 5,
          }}
        >
          <View style={{ width: '45%', height: 4, borderRadius: 2, backgroundColor: '#94A3B8' }} />
          {/* Active Switch */}
          <View
            style={{
              width: 22,
              height: 12,
              borderRadius: 6,
              backgroundColor: '#07833F',
              justifyContent: 'center',
              paddingHorizontal: 2,
              alignItems: 'flex-end',
            }}
          >
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF' }} />
          </View>
        </View>

        {/* Row 2: Secondary setting bar */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#F8FAFC',
            borderRadius: 8,
            paddingHorizontal: 8,
            paddingVertical: 5,
          }}
        >
          <View style={{ width: '35%', height: 4, borderRadius: 2, backgroundColor: '#CBD5E1' }} />
          <View
            style={{
              width: 22,
              height: 12,
              borderRadius: 6,
              backgroundColor: '#E2E8F0',
              justifyContent: 'center',
              paddingHorizontal: 2,
              alignItems: 'flex-start',
            }}
          >
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#94A3B8' }} />
          </View>
        </View>
      </View>

      {/* Floating 3D Gear / Shield Orb Foreground Left */}
      <View
        style={{
          position: 'absolute',
          left: width * 0.08,
          bottom: height * 0.12,
          width: width * 0.36,
          height: width * 0.36,
          borderRadius: (width * 0.36) / 2,
          backgroundColor: '#07833F',
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#07833F',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.35,
          shadowRadius: 8,
          elevation: 4,
          borderWidth: 2.5,
          borderColor: '#FFFFFF',
        }}
      >
        {/* Inner Gear Core */}
        <View
          style={{
            width: width * 0.18,
            height: width * 0.18,
            borderRadius: (width * 0.18) / 2,
            borderWidth: 3,
            borderColor: '#FFFFFF',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              width: width * 0.06,
              height: width * 0.06,
              borderRadius: (width * 0.06) / 2,
              backgroundColor: '#FFFFFF',
            }}
          />
        </View>
      </View>
    </View>
  );
}

/**
 * Indian Rupee Symbol (Green)
 * Clean vector Rupee currency symbol for Financial reports
 */
export function IconIndianRupee({ size = 24, color = '#0D8A58' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size * 0.62, height: size * 0.74, position: 'relative' }}>
        {/* Top Horizontal Bar */}
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: stroke,
            backgroundColor: color,
            borderRadius: stroke / 2,
          }}
        />

        {/* Second Horizontal Bar */}
        <View
          style={{
            position: 'absolute',
            top: size * 0.17,
            left: 0,
            width: '84%',
            height: stroke,
            backgroundColor: color,
            borderRadius: stroke / 2,
          }}
        />

        {/* Vertical Stem Upper */}
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: stroke,
            height: size * 0.42,
            backgroundColor: color,
            borderRadius: stroke / 2,
          }}
        />

        {/* Right Loop / Curve */}
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: stroke * 0.3,
            width: size * 0.40,
            height: size * 0.42,
            borderTopWidth: stroke,
            borderRightWidth: stroke,
            borderBottomWidth: stroke,
            borderColor: color,
            borderTopRightRadius: size * 0.20,
            borderBottomRightRadius: size * 0.20,
          }}
        />

        {/* Downward Slanted Leg */}
        <View
          style={{
            position: 'absolute',
            top: size * 0.38,
            left: size * 0.08,
            width: size * 0.46,
            height: stroke,
            backgroundColor: color,
            borderRadius: stroke / 2,
            transform: [{ rotate: '42deg' }, { translateX: size * 0.06 }],
          }}
        />
      </View>
    </View>
  );
}

/**
 * Cash Register Icon (Purple)
 * Clean POS / cash register icon for Cashier reports
 */
export function IconCashRegister({ size = 24, color = '#7C3AED' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.075);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Top Display Screen */}
      <View
        style={{
          width: size * 0.46,
          height: size * 0.22,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: 3,
          backgroundColor: '#F5F3FF',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 1,
        }}
      >
        <View style={{ width: '56%', height: stroke * 0.9, backgroundColor: color, borderRadius: stroke / 2 }} />
      </View>

      {/* Main Register Slanted Body / Keypad */}
      <View
        style={{
          width: size * 0.74,
          height: size * 0.38,
          borderWidth: stroke,
          borderColor: color,
          borderTopLeftRadius: 4,
          borderTopRightRadius: 4,
          backgroundColor: '#F5F3FF',
          paddingVertical: 2,
          justifyContent: 'space-around',
          alignItems: 'center',
        }}
      >
        {/* Row 1 Keys */}
        <View style={{ flexDirection: 'row', gap: 3 }}>
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1, backgroundColor: color }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1, backgroundColor: color }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1, backgroundColor: color }} />
        </View>
        {/* Row 2 Keys */}
        <View style={{ flexDirection: 'row', gap: 3 }}>
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1, backgroundColor: color }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1, backgroundColor: color }} />
          <View style={{ width: 2.5, height: 2.5, borderRadius: 1, backgroundColor: color }} />
        </View>
      </View>

      {/* Bottom Cash Drawer */}
      <View
        style={{
          width: size * 0.86,
          height: size * 0.20,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: 3,
          backgroundColor: '#F5F3FF',
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: -stroke * 0.5,
        }}
      >
        {/* Keyhole / Slot */}
        <View style={{ width: size * 0.24, height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
      </View>
    </View>
  );
}

/**
 * Shopping Bag Icon (Blue)
 * Clean shopping bag outline for Purchases reports
 */
export function IconShoppingBag({ size = 24, color = '#2563EB' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.075);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Curved Handle on top */}
      <View
        style={{
          width: size * 0.36,
          height: size * 0.26,
          borderTopLeftRadius: size * 0.18,
          borderTopRightRadius: size * 0.18,
          borderWidth: stroke,
          borderColor: color,
          borderBottomWidth: 0,
          marginBottom: -stroke,
          zIndex: 1,
        }}
      />
      {/* Bag Body */}
      <View
        style={{
          width: size * 0.72,
          height: size * 0.58,
          borderWidth: stroke,
          borderColor: color,
          borderBottomLeftRadius: size * 0.14,
          borderBottomRightRadius: size * 0.14,
          borderTopLeftRadius: 4,
          borderTopRightRadius: 4,
          backgroundColor: '#EFF6FF',
        }}
      />
    </View>
  );
}

/**
 * Hand with Rupee Payment Icon (Orange)
 * Clean hand receiving Rupee coin for Collections report card
 */
export function IconHandRupeePayment({ size = 24, color = '#EA580C' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.075);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Round Rupee Coin Floating Top */}
      <View
        style={{
          position: 'absolute',
          top: size * 0.06,
          left: size * 0.32,
          width: size * 0.38,
          height: size * 0.38,
          borderRadius: (size * 0.38) / 2,
          borderWidth: stroke,
          borderColor: color,
          backgroundColor: '#FFF7ED',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 3,
        }}
      >
        <Text style={{ fontSize: size * 0.22, fontWeight: '800', color, marginTop: -1 }}>₹</Text>
      </View>

      {/* Outstretched Receiving Hand Bottom */}
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.10,
          left: size * 0.06,
          width: size * 0.88,
          height: size * 0.40,
        }}
      >
        {/* Palm base outline */}
        <View
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            width: size * 0.64,
            height: size * 0.22,
            borderLeftWidth: stroke,
            borderBottomWidth: stroke,
            borderColor: color,
            borderBottomLeftRadius: 5,
            borderBottomRightRadius: 4,
            transform: [{ skewX: '-15deg' }],
          }}
        />
        {/* Forearm / Wrist on left */}
        <View
          style={{
            position: 'absolute',
            top: size * 0.04,
            left: 0,
            width: size * 0.22,
            height: stroke,
            backgroundColor: color,
            borderRadius: stroke / 2,
          }}
        />
        {/* Upturned Palm & Thumb */}
        <View
          style={{
            position: 'absolute',
            top: size * 0.02,
            left: size * 0.20,
            width: size * 0.24,
            height: size * 0.18,
            borderTopWidth: stroke,
            borderRightWidth: stroke,
            borderColor: color,
            borderTopRightRadius: 6,
          }}
        />
        {/* Extended Fingertips on right */}
        <View
          style={{
            position: 'absolute',
            bottom: size * 0.04,
            right: size * 0.02,
            width: size * 0.32,
            height: size * 0.18,
            borderTopWidth: stroke,
            borderRightWidth: stroke,
            borderBottomWidth: stroke,
            borderColor: color,
            borderTopRightRadius: 6,
            borderBottomRightRadius: 6,
          }}
        />
      </View>
    </View>
  );
}

/**
 * Vendor Payments Icon (Purple)
 * Clean invoice / payout bill with rupee symbol for Vendor Payments report
 */
export function IconVendorPayments({ size = 24, color = '#7C3AED' }: IconProps) {
  const stroke = Math.max(1.8, size * 0.075);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Invoice / Bill Paper Outline */}
      <View
        style={{
          width: size * 0.72,
          height: size * 0.84,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: 4,
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingVertical: size * 0.10,
        }}
      >
        {/* Rupee Symbol Center */}
        <Text style={{ fontSize: size * 0.32, fontWeight: '800', color, lineHeight: size * 0.36 }}>₹</Text>
        {/* Horizontal Bill Line */}
        <View style={{ width: '60%', height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
      </View>
    </View>
  );
}

/**
 * Header Illustration for Reports Screen:
 * Subtle business report document with green pie chart, analytics bars,
 * folded corner, and soft mint background leaves and cloud accents.
 */
export function ReportsHeaderIllustration({ width = 142, height = 114 }: { width?: number; height?: number }) {
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
      {/* Background Soft Cloud Top-Right */}
      <View
        style={{
          position: 'absolute',
          top: height * 0.04,
          right: width * 0.04,
          width: width * 0.26,
          height: height * 0.16,
          backgroundColor: '#EDF2F7',
          borderRadius: 8,
          opacity: 0.75,
        }}
      />

      {/* Decorative Mint Leaf Accent Left */}
      <View
        style={{
          position: 'absolute',
          left: width * 0.08,
          bottom: height * 0.14,
          width: width * 0.18,
          height: height * 0.32,
          backgroundColor: '#D1FAE5',
          borderTopLeftRadius: 20,
          borderBottomRightRadius: 20,
          transform: [{ rotate: '-28deg' }],
          opacity: 0.85,
        }}
      />

      {/* Decorative Mint Leaf Accent Right */}
      <View
        style={{
          position: 'absolute',
          right: width * 0.06,
          bottom: height * 0.10,
          width: width * 0.16,
          height: height * 0.28,
          backgroundColor: '#D1FAE5',
          borderTopRightRadius: 18,
          borderBottomLeftRadius: 18,
          transform: [{ rotate: '22deg' }],
          opacity: 0.85,
        }}
      />

      {/* Main White Report Document Card */}
      <View
        style={{
          position: 'absolute',
          left: width * 0.22,
          top: height * 0.06,
          width: width * 0.56,
          height: height * 0.86,
          backgroundColor: '#FFFFFF',
          borderRadius: 14,
          borderWidth: 1.5,
          borderColor: 'rgba(15, 23, 42, 0.06)',
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.06,
          shadowRadius: 10,
          elevation: 3,
          padding: 8,
          overflow: 'hidden',
        }}
      >
        {/* Top-Right Dog-Ear Fold */}
        <View
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: 0,
            height: 0,
            borderStyle: 'solid',
            borderRightWidth: 15,
            borderBottomWidth: 15,
            borderRightColor: '#E2E8F0',
            borderBottomColor: 'transparent',
          }}
        />

        {/* Top Row: Pie Chart (Left) + Placeholder Lines (Right) */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
          {/* Pie Chart Circle */}
          <View
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              backgroundColor: '#6EE7B7',
              position: 'relative',
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Dark emerald slice */}
            <View
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                width: 13,
                height: 13,
                backgroundColor: '#059669',
              }}
            />
          </View>

          {/* Horizontal Placeholder Lines */}
          <View style={{ gap: 4, flex: 1 }}>
            <View style={{ width: '80%', height: 3, borderRadius: 1.5, backgroundColor: '#E2E8F0' }} />
            <View style={{ width: '55%', height: 3, borderRadius: 1.5, backgroundColor: '#E2E8F0' }} />
          </View>
        </View>

        {/* Middle Line */}
        <View style={{ width: '45%', height: 3, borderRadius: 1.5, backgroundColor: '#E2E8F0', marginTop: 8 }} />

        {/* Bottom Rising Analytics Bar Chart (3 Bars) */}
        <View
          style={{
            position: 'absolute',
            bottom: 8,
            right: 10,
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: 4,
          }}
        >
          {/* Bar 1 (Light) */}
          <View
            style={{
              width: 8,
              height: 18,
              backgroundColor: '#86EFAC',
              borderTopLeftRadius: 2.5,
              borderTopRightRadius: 2.5,
            }}
          />
          {/* Bar 2 (Medium) */}
          <View
            style={{
              width: 8,
              height: 32,
              backgroundColor: '#22C55E',
              borderTopLeftRadius: 2.5,
              borderTopRightRadius: 2.5,
            }}
          />
          {/* Bar 3 (Dark Emerald) */}
          <View
            style={{
              width: 8,
              height: 44,
              backgroundColor: '#059669',
              borderTopLeftRadius: 2.5,
              borderTopRightRadius: 2.5,
            }}
          />
        </View>
      </View>
    </View>
  );
}



