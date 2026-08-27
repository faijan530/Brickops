import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { PressableMotion } from '@/design-system/motion/BrickMotion';
import { SalesHeaderIllustration } from '@/design-system/components/BrickIcons';

export function SaleTypeChooserScreen() {
  return (
    <Screen style={styles.safe} contentStyle={styles.content} scroll={true}>
      <BrickScreenHeader
        title="New sale"
        subtitle="Choose what you are selling"
        illustration={<SalesHeaderIllustration width={108} height={96} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />
      <View style={styles.body}>
        <Text style={styles.help}>Both options use the same BrickOps customer, payment and invoice system. Stock is deducted from the correct inventory automatically.</Text>

        <PressableMotion style={styles.card} scaleOnPress={0.98} onPress={() => router.push('/sales/brick-new')}>
          <View style={styles.badge}><Text style={styles.badgeText}>FINISHED STOCK</Text></View>
          <Text style={styles.title}>Finished Brick</Text>
          <Text style={styles.desc}>Sell bricks produced in your plant. Existing sale flow and offline support remain unchanged.</Text>
          <Text style={styles.action}>Continue →</Text>
        </PressableMotion>

        <PressableMotion style={styles.card} scaleOnPress={0.98} onPress={() => router.push('/sales/material-new')}>
          <View style={[styles.badge, styles.materialBadge]}><Text style={[styles.badgeText, styles.materialBadgeText]}>PURCHASED MATERIAL</Text></View>
          <Text style={styles.title}>Purchased Material</Text>
          <Text style={styles.desc}>Sell cement, fly ash, sand or another enabled material directly from raw-material stock.</Text>
          <Text style={styles.action}>Continue →</Text>
        </PressableMotion>

        <PressableMotion style={styles.settings} scaleOnPress={0.98} onPress={() => router.push('/sales/material-settings')}>
          <Text style={styles.settingsText}>Material sale settings & cost baseline</Text>
        </PressableMotion>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: '#C8EAD9' },
  content: { padding: 0, backgroundColor: '#F8F9FA', flexGrow: 1, gap: 0 },
  body: { padding: 18, gap: 14 },
  help: { fontSize: 13, lineHeight: 19, color: '#475569' },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 18, padding: 18, gap: 8 },
  badge: { alignSelf: 'flex-start', backgroundColor: '#FFF7ED', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  badgeText: { color: '#C2410C', fontWeight: '800', fontSize: 10, letterSpacing: 0.5 },
  materialBadge: { backgroundColor: '#ECFDF5' },
  materialBadgeText: { color: '#047857' },
  title: { color: '#0F172A', fontSize: 20, fontWeight: '800' },
  desc: { color: '#64748B', fontSize: 13, lineHeight: 19 },
  action: { color: '#0D8A58', fontSize: 14, fontWeight: '800', marginTop: 4 },
  settings: { borderRadius: 14, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF' },
  settingsText: { color: '#334155', fontSize: 13, fontWeight: '700' }
});
