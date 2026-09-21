import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import { SalesHeaderIllustration, IconChevronRight, IconTag } from '@/design-system/components/BrickIcons';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { salesApi } from './api';

export function SaleTypeChooserScreen() {
  const plantId = useAppStore((s) => s.activePlantId);
  const user = useAuthAccessStore((s) => s.user);
  const canManageSales = user?.role.name === 'Owner' || user?.role.name === 'Manager';

  const materials = useQuery({
    queryKey: ['sales', 'material-options', plantId],
    queryFn: () => salesApi.materialOptions(plantId!),
    enabled: Boolean(plantId && canManageSales),
    staleTime: 5_000
  });

  const sellableMaterials = materials.data ?? [];
  const sellableCount = sellableMaterials.length;

  if (!canManageSales) {
    return (
      <Screen style={styles.safe} contentStyle={styles.content} scroll={true}>
        <BrickScreenHeader
          title="Sales & billing"
          subtitle="View-only access"
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />
        <View style={styles.body}>
          <View style={styles.card}>
            <Text style={styles.title}>Sale creation is restricted</Text>
            <Text style={styles.desc}>Only Owner or Manager accounts can create sales or change sales configuration. You can continue to review existing sales and invoices.</Text>
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen style={styles.safe} contentStyle={styles.content} scroll={true}>
      <BrickScreenHeader
        title="New Sale"
        subtitle="Choose the inventory you are selling"
        illustration={<SalesHeaderIllustration width={108} height={96} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />
      <View style={styles.body}>
        <Text style={styles.help}>
          Both options use the same customer, payment and invoice ledger. GST or Non-GST is selected on the next screen, and GST is calculated by the BrickOps server.
        </Text>

        <MotionView delay={20} duration={240} translateY={6}>
          <PressableMotion
            style={styles.card}
            scaleOnPress={0.98}
            onPress={() => router.push('/sales/brick-new')}
          >
            <View style={styles.cardHeader}>
              <View style={styles.badgeFinished}>
                <Text style={styles.badgeFinishedText}>FINISHED STOCK</Text>
              </View>
              <View style={styles.statusPill}>
                <Text style={styles.statusPillText}>Ready to sell</Text>
              </View>
            </View>
            <Text style={styles.title}>Finished Brick</Text>
            <Text style={styles.desc}>
              Sell bricks produced in your plant with GST or Non-GST billing. Non-GST brick sales can be queued offline; GST billing needs internet for current tax verification.
            </Text>
            <View style={styles.actionRow}>
              <Text style={styles.actionText}>Continue to Brick Sale</Text>
              <IconChevronRight size={16} color="#0D8A58" />
            </View>
          </PressableMotion>
        </MotionView>

        <MotionView delay={40} duration={260} translateY={8}>
          <PressableMotion
            style={styles.card}
            scaleOnPress={0.98}
            onPress={() => router.push('/sales/material-new')}
          >
            <View style={styles.cardHeader}>
              <View style={styles.badgeMaterial}>
                <Text style={styles.badgeMaterialText}>PURCHASED RAW MATERIAL</Text>
              </View>
              <View style={[styles.statusPill, sellableCount === 0 && styles.statusPillWarn]}>
                <Text style={[styles.statusPillText, sellableCount === 0 && styles.statusPillWarnText]}>
                  {materials.isLoading
                    ? 'Checking stock…'
                    : sellableCount > 0
                    ? `${sellableCount} ${sellableCount === 1 ? 'material' : 'materials'} enabled`
                    : 'Configure to sell'}
                </Text>
              </View>
            </View>
            <Text style={styles.title}>Purchased Material</Text>
            <Text style={styles.desc}>
              Sell cement, fly ash, sand or other enabled raw materials with GST or Non-GST billing. Live stock and weighted-average cost are verified online before posting.
            </Text>
            <View style={styles.actionRow}>
              <Text style={styles.actionText}>Continue to Material Sale</Text>
              <IconChevronRight size={16} color="#0D8A58" />
            </View>
          </PressableMotion>
        </MotionView>

        <MotionView delay={60} duration={280} translateY={10}>
          <PressableMotion
            style={styles.settingsBtn}
            scaleOnPress={0.98}
            onPress={() => router.push('/sales/gst-settings')}
          >
            <View style={styles.settingsContent}>
              <View style={styles.settingsIconWrap}>
                <IconTag size={18} color="#0D8A58" />
              </View>
              <View style={styles.settingsTextCol}>
                <Text style={styles.settingsTitle}>GST & Tax Settings</Text>
                <Text style={styles.settingsSub}>Plant GSTIN, state, HSN and item GST profiles</Text>
              </View>
            </View>
            <IconChevronRight size={16} color="#64748B" />
          </PressableMotion>
        </MotionView>

        <MotionView delay={80} duration={280} translateY={10}>
          <PressableMotion
            style={styles.settingsBtn}
            scaleOnPress={0.98}
            onPress={() => router.push('/sales/material-settings')}
          >
            <View style={styles.settingsContent}>
              <View style={styles.settingsIconWrap}>
                <IconTag size={18} color="#0D8A58" />
              </View>
              <View style={styles.settingsTextCol}>
                <Text style={styles.settingsTitle}>Material sale settings & cost baseline</Text>
                <Text style={styles.settingsSub}>Choose sellable materials and verify inventory unit cost</Text>
              </View>
            </View>
            <IconChevronRight size={16} color="#64748B" />
          </PressableMotion>
        </MotionView>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: '#C8EAD9' },
  content: { padding: 0, backgroundColor: '#F8F9FA', flexGrow: 1, gap: 0 },
  body: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 36, gap: 14 },
  help: { fontSize: 13, lineHeight: 19, color: '#475569', fontWeight: '500' },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 18,
    padding: 18,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2
  },
  badgeFinished: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FFEDD5',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999
  },
  badgeFinishedText: { color: '#C2410C', fontWeight: '800', fontSize: 10.5, letterSpacing: 0.5 },
  badgeMaterial: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#D1FAE5',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999
  },
  badgeMaterialText: { color: '#047857', fontWeight: '800', fontSize: 10.5, letterSpacing: 0.5 },
  statusPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569'
  },
  statusPillWarn: {
    backgroundColor: '#FFFBEB'
  },
  statusPillWarnText: {
    color: '#B45309'
  },
  title: { color: '#0F172A', fontSize: 19, fontWeight: '800' },
  desc: { color: '#64748B', fontSize: 13, lineHeight: 19 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4
  },
  actionText: { color: '#0D8A58', fontSize: 13.5, fontWeight: '800' },
  settingsBtn: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12
  },
  settingsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1
  },
  settingsIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center'
  },
  settingsTextCol: {
    flex: 1,
    gap: 2
  },
  settingsTitle: {
    color: '#0F172A',
    fontSize: 13.5,
    fontWeight: '700'
  },
  settingsSub: {
    color: '#64748B',
    fontSize: 11.5,
    lineHeight: 16
  }
});

