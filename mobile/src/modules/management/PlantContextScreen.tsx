import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Factory,
  ShieldCheck,
  Sparkles,
} from 'lucide-react-native';
import { useAppStore } from '@/core/state/app-store';
import { useAuthAccessStore } from '@/core/auth/access-state';
import {
  readActivePlantPreference,
  writeActivePlantPreference,
} from '@/core/plant/plant-preference';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { PlantHeaderIllustration } from '@/design-system/components/BrickIcons';
import { Screen } from '@/design-system/components/Screen';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { authApi } from '@/modules/auth/api';
import { managementApi, type PlantOption } from './api';
import { PlantMetadataModal } from './PlantMetadataModal';

export function PlantContextScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const user = useAuthAccessStore((s) => s.user);
  const plantReselectionRequired = useAuthAccessStore((s) => s.plantReselectionRequired);
  const setPlantReselectionRequired = useAuthAccessStore((s) => s.setPlantReselectionRequired);
  const isOwner = user?.role.name === 'Owner';
  const active = useAppStore((s) => s.activePlantId);
  const setActive = useAppStore((s) => s.setActivePlantId);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [metadataPlant, setMetadataPlant] = useState<PlantOption | null>(null);

  const q = useQuery({
    queryKey: ['management', 'plants'],
    queryFn: managementApi.plants,
  });

  useEffect(() => {
    if (!q.data) return;
    void readActivePlantPreference().then((saved) => {
      const allowedPlantIds = q.data!.map((p) => p.id);
      const next =
        active && allowedPlantIds.includes(active)
          ? active
          : saved && allowedPlantIds.includes(saved)
            ? saved
            : null;
      if (next !== active) setActive(next);
    });
  }, [q.data, active, setActive]);

  const choose = async (id: string) => {
    const reselectionWasRequired = !active;
    setError(null);
    setSavingId(id);
    try {
      const selected = await authApi.setActivePlant(id);
      await writeActivePlantPreference(selected.activePlantId);
      setActive(selected.activePlantId);
      setPlantReselectionRequired(false);
      await qc.invalidateQueries();
      if (reselectionWasRequired || plantReselectionRequired) router.replace('/(tabs)');
    } catch {
      setError(t('management.savePlantFailed', { defaultValue: 'Could not save plant choice.' }));
    } finally {
      setSavingId(null);
    }
  };

  const plants = q.data ?? [];

  return (
    <Screen
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
    >
      {/* 1. Mint Screen Header */}
      <BrickScreenHeader
        title={t('management.activePlant', { defaultValue: 'Active plant' })}
        subtitle={t('management.activePlantHelp', {
          defaultValue:
            'Choose the plant for new mobile entries. Existing queued records keep their original plant.',
        })}
        illustration={<PlantHeaderIllustration width={128} height={102} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      {/* 2. Main Body Content */}
      <View style={styles.bodyContainer}>
        {/* Context & Offline Safety Information Banner */}
        <MotionView delay={30} duration={240} translateY={6}>
          <View style={styles.infoCard}>
            <View style={styles.infoHeaderRow}>
              <View style={styles.infoIconTile}>
                <Building2 size={20} color="#07833F" />
              </View>
              <View style={styles.infoTextCol}>
                <View style={styles.infoTitleRow}>
                  <Text style={styles.infoTitle}>
                    {t('management.scopeTitle', { defaultValue: 'Production Context' })}
                  </Text>
                  <View style={styles.scopeBadge}>
                    <ShieldCheck size={11} color="#07833F" style={{ marginRight: 3 }} />
                    <Text style={styles.scopeBadgeText}>
                      {t('management.safeSync', { defaultValue: 'Safe Scoping' })}
                    </Text>
                  </View>
                </View>
                <Text style={styles.infoBody}>
                  {t('management.scopeDesc', {
                    defaultValue:
                      'All new production entries, sales dispatches, expenses, and payments will be recorded under your selected active plant. Queued offline items preserve their original plant.',
                  })}
                </Text>
              </View>
            </View>
          </View>
        </MotionView>

        {/* Error Callout Banner */}
        {error ? (
          <MotionView delay={20} duration={200} translateY={-4}>
            <View style={styles.errorBanner}>
              <AlertCircle size={18} color="#E11D48" style={{ marginRight: 10 }} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          </MotionView>
        ) : null}

        {/* Section Header */}
        <MotionView delay={60} duration={260} translateY={8}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleWithIcon}>
              <Factory size={18} color="#07152F" />
              <Text style={styles.sectionTitle}>
                {t('management.availablePlants', { defaultValue: 'Available Plants' })}
              </Text>
            </View>
            <View style={styles.plantCountBadge}>
              <Text style={styles.plantCountBadgeText}>
                {plants.length} {plants.length === 1 ? 'Plant' : 'Plants'}
              </Text>
            </View>
          </View>
        </MotionView>

        {/* Plant List / Skeleton / Empty State */}
        <MotionView delay={90} duration={280} translateY={8}>
          {q.isLoading ? (
            <View style={styles.listContainer}>
              <PlantSkeletonCard />
              <PlantSkeletonCard />
            </View>
          ) : plants.length === 0 ? (
            <View style={styles.emptyStateCard}>
              <View style={styles.emptyIconOuter}>
                <Building2 size={28} color="#64748B" />
              </View>
              <Text style={styles.emptyTitle}>
                {t('management.noPlantsTitle', { defaultValue: 'No Plants Found' })}
              </Text>
              <Text style={styles.emptyBody}>
                {t('management.noPlantsBody', {
                  defaultValue:
                    'Your account is not assigned to any plants yet. Please contact your company administrator to assign access.',
                })}
              </Text>
            </View>
          ) : (
            <View style={styles.listContainer}>
              {plants.map((plant: PlantOption, idx: number) => {
                const isSelected = plant.id === active;
                const isSaving = savingId === plant.id;

                return (
                  <PlantCard
                    key={plant.id}
                    plant={plant}
                    isSelected={isSelected}
                    isSaving={isSaving}
                    onPress={() => void choose(plant.id)}
                    onManage={isOwner ? () => setMetadataPlant(plant) : undefined}
                    delay={idx * 40}
                  />
                );
              })}
            </View>
          )}
        </MotionView>

        {/* Admin note footer */}
        <MotionView delay={140} duration={260} translateY={8}>
          <View style={styles.adminNoteCard}>
            <Sparkles size={16} color="#07833F" style={{ marginRight: 8, marginTop: 2 }} />
            <Text style={styles.adminNoteText}>
              {t('management.adminNote', {
                defaultValue:
                  'Need to add a new plant or change permissions? Manage plant masters from the BrickOps Web Admin console.',
              })}
            </Text>
          </View>
        </MotionView>
      </View>

      <PlantMetadataModal
        plant={metadataPlant}
        onClose={() => setMetadataPlant(null)}
        onSaved={async () => {
          await q.refetch();
          await qc.invalidateQueries({ queryKey: ['management'] });
        }}
      />
    </Screen>
  );
}

/**
 * Individual Interactive Plant Option Card
 */
function PlantCard({
  plant,
  isSelected,
  isSaving,
  onPress,
  onManage,
  delay = 0,
}: {
  plant: PlantOption;
  isSelected: boolean;
  isSaving: boolean;
  onPress: () => void;
  onManage?: () => void;
  delay?: number;
}) {
  const { t } = useTranslation();

  return (
    <MotionView delay={delay} duration={240} translateY={6}>
      <PressableMotion
        scaleOnPress={0.98}
        onPress={onPress}
        disabled={isSaving}
        accessibilityRole="radio"
        accessibilityState={{ checked: isSelected }}
        accessibilityLabel={`${plant.name}, ${isSelected ? 'Currently Active' : 'Not Active'}`}
        style={[
          styles.plantCard,
          isSelected ? styles.plantCardSelected : styles.plantCardUnselected,
        ]}
      >
        {/* Left Plant Icon Tile */}
        <View
          style={[
            styles.plantIconTile,
            isSelected ? styles.iconTileSelected : styles.iconTileUnselected,
          ]}
        >
          <Factory size={22} color={isSelected ? '#07833F' : '#64748B'} />
        </View>

        {/* Center Plant Details */}
        <View style={styles.plantTextCol}>
          <View style={styles.plantNameRow}>
            <Text
              style={[
                styles.plantName,
                isSelected && styles.plantNameSelected,
              ]}
              numberOfLines={1}
            >
              {plant.name}
            </Text>
            {isSelected ? (
              <View style={styles.activePill}>
                <View style={styles.activePillDot} />
                <Text style={styles.activePillText}>
                  {t('management.active', { defaultValue: 'Active' })}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.plantSubtitle} numberOfLines={1}>
            {isSelected
              ? t('management.activeSubtitle', { defaultValue: 'Selected manufacturing plant' })
              : t('management.inactiveSubtitle', { defaultValue: 'Tap to switch active context' })}
          </Text>
        </View>

        {/* Right Radio / Selection Check */}
        <View style={styles.radioWrapper}>
          {isSelected ? (
            <View style={styles.radioSelectedOuter}>
              <CheckCircle2 size={22} color="#07833F" />
            </View>
          ) : (
            <View style={styles.radioUnselected} />
          )}
        </View>
      </PressableMotion>
      {onManage ? (
        <PressableMotion
          onPress={onManage}
          scaleOnPress={0.98}
          style={styles.manageDetailsButton}
          accessibilityRole="button"
          accessibilityLabel={`Manage ${plant.name} details`}
        >
          <Text style={styles.manageDetailsText}>
            {plant.isDefault ? 'Default plant · Manage details' : 'Manage plant details'}
          </Text>
        </PressableMotion>
      ) : null}
    </MotionView>
  );
}

/**
 * Skeleton Card for loading state
 */
function PlantSkeletonCard() {
  return (
    <View style={styles.skeletonCard}>
      <View style={styles.skeletonIcon} />
      <View style={styles.skeletonTextCol}>
        <View style={styles.skeletonLineLong} />
        <View style={styles.skeletonLineShort} />
      </View>
      <View style={styles.skeletonRadio} />
    </View>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8F9FA',
    flexGrow: 1,
    gap: 0,
    paddingBottom: 60,
  },
  bodyContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    flexGrow: 1,
  },

  // Info Card
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    padding: 16,
    marginBottom: 18,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  infoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  infoIconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  infoTextCol: {
    flex: 1,
  },
  infoTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    flexWrap: 'wrap',
    gap: 6,
  },
  infoTitle: {
    color: '#07152F',
    fontSize: 16,
    fontWeight: '700',
  },
  scopeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  scopeBadgeText: {
    color: '#07833F',
    fontSize: 11,
    fontWeight: '700',
  },
  infoBody: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
  },

  // Error banner
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECDD3',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    color: '#991B1B',
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 18,
  },

  // Section Header
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    color: '#07152F',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  plantCountBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  plantCountBadgeText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
  },

  // Plant Cards
  listContainer: {
    gap: 12,
    marginBottom: 20,
  },
  plantCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  plantCardSelected: {
    backgroundColor: '#F0FDF4',
    borderColor: '#07833F',
    shadowColor: '#07833F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  plantCardUnselected: {
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(15, 23, 42, 0.06)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 1,
  },
  plantIconTile: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  iconTileSelected: {
    backgroundColor: '#DCFCE7',
  },
  iconTileUnselected: {
    backgroundColor: '#F1F5F9',
  },
  plantTextCol: {
    flex: 1,
    marginRight: 12,
  },
  plantNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 3,
    flexWrap: 'wrap',
  },
  plantName: {
    color: '#07152F',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  plantNameSelected: {
    color: '#07833F',
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 4,
  },
  activePillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#07833F',
  },
  activePillText: {
    color: '#07833F',
    fontSize: 11,
    fontWeight: '700',
  },
  plantSubtitle: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '500',
  },
  radioWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelectedOuter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioUnselected: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },

  manageDetailsButton: {
    minHeight: 38,
    marginTop: 7,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    backgroundColor: '#F0FDF4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  manageDetailsText: {
    color: '#047857',
    fontSize: 11.5,
    fontWeight: '800',
  },

  // Skeleton
  skeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
  },
  skeletonIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    marginRight: 14,
  },
  skeletonTextCol: {
    flex: 1,
    gap: 8,
  },
  skeletonLineLong: {
    width: '65%',
    height: 14,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  skeletonLineShort: {
    width: '40%',
    height: 10,
    borderRadius: 5,
    backgroundColor: '#F8FAFC',
  },
  skeletonRadio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
  },

  // Empty State
  emptyStateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.05)',
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.03,
    shadowRadius: 12,
    elevation: 2,
    marginBottom: 20,
  },
  emptyIconOuter: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    color: '#07152F',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyBody: {
    color: '#64748B',
    fontSize: 13.5,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 280,
  },

  // Admin note footer
  adminNoteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  adminNoteText: {
    flex: 1,
    color: '#64748B',
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '500',
  },
});
