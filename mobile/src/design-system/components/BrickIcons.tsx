import React from 'react';
import { type ColorValue, View } from 'react-native';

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
      {/* Basket */}
      <View
        style={{
          width: size * 0.74,
          height: size * 0.44,
          borderWidth: stroke,
          borderColor: color,
          borderTopRightRadius: size * 0.08,
          borderBottomLeftRadius: size * 0.08,
          borderBottomRightRadius: size * 0.08,
          borderTopWidth: 0,
          marginTop: -size * 0.06,
        }}
      />
      {/* Handle */}
      <View
        style={{
          position: 'absolute',
          left: size * 0.08,
          top: size * 0.22,
          width: size * 0.2,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
          transform: [{ rotate: '-45deg' }],
        }}
      />
      {/* Wheels */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          width: size * 0.5,
          marginTop: size * 0.06,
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

/**
 * Trend Line Icon (for Reports sub-row)
 */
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
