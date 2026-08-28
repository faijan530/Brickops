import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCalendarGreen,
  IconCementSack,
  IconCheckCircleGreen,
  IconDocumentPlus,
  IconFloppySave,
  IconLockGreen,
  IconOpenBook,
  IconSandHeap,
  IconStackedBricks,
  ProductionHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { colors } from '@/design-system/tokens';
import { ApiRequestError } from '@/core/api/client';
import { managementApi } from '@/modules/management/api';
import { normalizeRecipes, productionApi } from './api';

interface AddedMaterial {
  materialId: string;
  materialName: string;
  unitId: string;
  unitCode: string;
  consumptionPerUnit: number;
}

interface MessageState {
  type: 'success' | 'error' | 'warning' | 'info';
  text: string;
}

export function RecipesScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const recipesQuery = useQuery({
    queryKey: ['production', 'recipes'],
    queryFn: productionApi.recipes,
  });

  const bricksQuery = useQuery({
    queryKey: ['masters', 'bricks'],
    queryFn: managementApi.bricks,
  });

  const materialsQuery = useQuery({
    queryKey: ['masters', 'materials'],
    queryFn: managementApi.materials,
  });

  const [name, setName] = useState('');
  const [brick, setBrick] = useState('');
  const [material, setMaterial] = useState('');
  const [qty, setQty] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [addedMaterials, setAddedMaterials] = useState<AddedMaterial[]>([]);
  const [msg, setMsg] = useState<MessageState | null>(null);
  const [busyCreating, setBusyCreating] = useState(false);

  const recipes = normalizeRecipes(recipesQuery.data);

  // Auto-select first brick if none selected
  const brickOptions = bricksQuery.data ?? [];
  const selectedBrickId = brick || (brickOptions.length > 0 ? brickOptions[0]?.id ?? '' : '');

  // Select material helper icon
  const getMaterialIcon = (matName: string) => {
    const lower = matName.toLowerCase();
    if (lower.includes('cement')) {
      return <IconCementSack size={20} color="#0B8F52" />;
    }
    if (lower.includes('sand') || lower.includes('ash') || lower.includes('fly')) {
      return <IconSandHeap size={20} color="#0B8F52" />;
    }
    return <IconStackedBricks size={20} color="#0B8F52" />;
  };

  const handleAddMaterial = () => {
    const m = materialsQuery.data?.find((x) => x.id === material);
    const parsedQty = parseFloat(qty);
    if (!m || !m.unit?.id || !Number.isFinite(parsedQty) || parsedQty <= 0) {
      setMsg({
        type: 'warning',
        text: t('production.recipeValidation', {
          defaultValue: 'Enter recipe, brick, material and valid consumption.',
        }),
      });
      return;
    }

    if (addedMaterials.some((item) => item.materialId === m.id)) {
      setAddedMaterials(
        addedMaterials.map((item) =>
          item.materialId === m.id
            ? { ...item, consumptionPerUnit: parsedQty }
            : item
        )
      );
    } else {
      setAddedMaterials([
        ...addedMaterials,
        {
          materialId: m.id,
          materialName: m.name,
          unitId: m.unit.id,
          unitCode: m.unit.code,
          consumptionPerUnit: parsedQty,
        },
      ]);
    }
    setMaterial('');
    setQty('');
    setMsg(null);
  };

  const handleRemoveMaterial = (materialId: string) => {
    setAddedMaterials(addedMaterials.filter((item) => item.materialId !== materialId));
  };

  const handleCreate = async () => {
    const effectiveBrick = selectedBrickId;
    if (name.trim().length < 2 || !effectiveBrick) {
      setMsg({
        type: 'warning',
        text: t('production.recipeValidation', {
          defaultValue: 'Enter recipe, brick, material and valid consumption.',
        }),
      });
      return;
    }

    let finalMaterials = [...addedMaterials];
    const currentMat = materialsQuery.data?.find((x) => x.id === material);
    const parsedQty = parseFloat(qty);

    if (currentMat && currentMat.unit?.id && Number.isFinite(parsedQty) && parsedQty > 0) {
      if (!finalMaterials.some((item) => item.materialId === currentMat.id)) {
        finalMaterials.push({
          materialId: currentMat.id,
          materialName: currentMat.name,
          unitId: currentMat.unit.id,
          unitCode: currentMat.unit.code,
          consumptionPerUnit: parsedQty,
        });
      }
    }

    if (finalMaterials.length === 0) {
      setMsg({
        type: 'warning',
        text: t('production.recipeValidation', {
          defaultValue: 'Enter recipe, brick, material and valid consumption.',
        }),
      });
      return;
    }

    setBusyCreating(true);
    setMsg(null);

    try {
      await productionApi.createRecipe({
        name: name.trim(),
        brickSizeId: effectiveBrick,
        isDefault: isDefault,
        isActive: true,
        materials: finalMaterials.map((m) => ({
          materialId: m.materialId,
          unitId: m.unitId,
          consumptionPerUnit: m.consumptionPerUnit,
        })),
      });

      setName('');
      setQty('');
      setMaterial('');
      setAddedMaterials([]);
      setIsDefault(false);
      setMsg({
        type: 'success',
        text: t('production.recipeCreated', {
          defaultValue: 'Recipe created successfully.',
        }),
      });
      await qc.invalidateQueries({ queryKey: ['production', 'recipes'] });
    } catch (error) {
      const errorMsg =
        error instanceof ApiRequestError
          ? error.detail.message
          : (error as Error)?.message ||
            t('production.saveFailed', { defaultValue: 'Could not save recipe.' });
      setMsg({ type: 'error', text: errorMsg });
    } finally {
      setBusyCreating(false);
    }
  };

  const renderBanner = () => {
    if (!msg) return null;

    let bannerBg: string = colors.surface;
    let borderColor: string = colors.border;
    let textColor: string = colors.text;

    if (msg.type === 'success') {
      bannerBg = colors.successSoft;
      borderColor = colors.success;
      textColor = colors.success;
    } else if (msg.type === 'error') {
      bannerBg = colors.dangerSoft;
      borderColor = colors.danger;
      textColor = colors.danger;
    } else if (msg.type === 'warning') {
      bannerBg = colors.warningSoft;
      borderColor = colors.warning;
      textColor = colors.warning;
    } else if (msg.type === 'info') {
      bannerBg = colors.infoSoft;
      borderColor = colors.info;
      textColor = colors.info;
    }

    return (
      <View style={[s.banner, { backgroundColor: bannerBg, borderColor }]}>
        <Text style={[s.bannerText, { color: textColor }]}>{msg.text}</Text>
        <Pressable onPress={() => setMsg(null)} hitSlop={8} style={s.bannerClose}>
          <Text style={[s.bannerCloseText, { color: textColor }]}>✕</Text>
        </Pressable>
      </View>
    );
  };

  return (
    <Screen style={s.screenSafeArea} contentStyle={s.screenContent}>
      {/* 1. Reusable Screen Header with back button */}
      <BrickScreenHeader
        title={t('production.recipes', { defaultValue: 'Recipes' })}
        subtitle={t('production.recipesDesc', {
          defaultValue: 'Manage brick recipes and raw\nmaterial formulas',
        })}
        illustration={<ProductionHeaderIllustration width={128} height={102} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      <View style={s.bodyContainer}>
        {renderBanner()}

        {/* 2. ADD NEW RECIPE FULL-WIDTH FORM */}
        <MotionView delay={30} duration={260} translateY={6} style={s.formWrapper}>
          {/* Form Heading with Document Icon */}
          <View style={s.formHeadingRow}>
            <View style={s.headingIconTile}>
              <IconDocumentPlus size={26} color="#0B8F52" />
            </View>
            <Text style={s.formHeadingText}>
              {t('production.addNewRecipe', { defaultValue: 'Add new recipe' })}
            </Text>
          </View>

          {/* Recipe Name Input */}
          <View style={s.fieldGroup}>
            <Text style={s.fieldLabel}>
              {t('management.recipeName', { defaultValue: 'Recipe name' })}
            </Text>
            <TextInput
              style={s.textInput}
              value={name}
              onChangeText={setName}
              placeholder="e.g. 8-inch Standard Mix"
              placeholderTextColor="#94A3B8"
            />
          </View>

          {/* Brick / Size Selection Cards */}
          <View style={s.fieldGroup}>
            <Text style={s.fieldLabel}>
              {t('production.brick', { defaultValue: 'Brick / size' })}
            </Text>
            <View style={s.brickGrid}>
              {brickOptions.map((b) => {
                const isSelected = selectedBrickId === b.id;
                const labelText = `${b.name}${b.sizeLabel ? ` · ${b.sizeLabel}` : ''}`;

                return (
                  <PressableMotion
                    key={b.id}
                    scaleOnPress={0.98}
                    onPress={() => setBrick(b.id)}
                    style={[
                      s.brickCard,
                      isSelected ? s.brickCardSelected : s.brickCardUnselected,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={labelText}
                  >
                    <Text
                      style={[
                        s.brickCardText,
                        isSelected ? s.brickCardTextSelected : s.brickCardTextUnselected,
                      ]}
                      numberOfLines={1}
                    >
                      {labelText}
                    </Text>
                    {isSelected ? (
                      <View style={s.brickCheckWrapper}>
                        <IconCheckCircleGreen size={22} color="#0B8F52" />
                      </View>
                    ) : null}
                  </PressableMotion>
                );
              })}
            </View>
          </View>

          {/* Material Consumption Section */}
          <View style={s.fieldGroup}>
            <Text style={s.fieldLabel}>
              {t('production.materials', { defaultValue: 'Material consumption' })}
            </Text>
            <View style={s.materialsWrap}>
              {(materialsQuery.data ?? []).map((m) => {
                const isSelected = material === m.id;
                const unitCode = m.unit?.code ? ` · ${m.unit.code}` : '';
                const chipLabel = `${m.name}${unitCode}`;

                return (
                  <PressableMotion
                    key={m.id}
                    scaleOnPress={0.96}
                    onPress={() => setMaterial(isSelected ? '' : m.id)}
                    style={[
                      s.materialChip,
                      isSelected ? s.materialChipSelected : s.materialChipUnselected,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={chipLabel}
                  >
                    {getMaterialIcon(m.name)}
                    <Text
                      style={[
                        s.materialChipText,
                        isSelected && s.materialChipTextSelected,
                      ]}
                    >
                      {chipLabel}
                    </Text>
                  </PressableMotion>
                );
              })}
            </View>
          </View>

          {/* Consumption Per Unit Row */}
          <View style={s.fieldGroup}>
            <Text style={s.fieldLabel}>
              {t('production.consumptionPerUnit', { defaultValue: 'Consumption per unit' })}
            </Text>
            <View style={s.consumptionRow}>
              <TextInput
                style={s.consumptionInput}
                value={qty}
                onChangeText={setQty}
                keyboardType="decimal-pad"
                placeholder="e.g. 0.05"
                placeholderTextColor="#94A3B8"
              />
              <Pressable
                style={[
                  s.addMaterialButton,
                  (!material || !qty) && s.addMaterialButtonDisabled,
                ]}
                onPress={handleAddMaterial}
                disabled={!material || !qty}
              >
                <Text style={s.addMaterialButtonPlus}>+</Text>
                <Text style={s.addMaterialButtonText}>
                  {t('production.addMaterial', { defaultValue: 'Add material' })}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Staged Materials Tags (if any added) */}
          {addedMaterials.length > 0 ? (
            <View style={s.addedMaterialsContainer}>
              <Text style={s.addedMaterialsTitle}>
                {t('production.materialsList', { defaultValue: 'Formula materials' })}:
              </Text>
              <View style={s.addedTagsRow}>
                {addedMaterials.map((item) => (
                  <View key={item.materialId} style={s.stagedTag}>
                    <Text style={s.stagedTagText}>
                      {item.materialName}: {item.consumptionPerUnit} {item.unitCode} / brick
                    </Text>
                    <Pressable
                      onPress={() => handleRemoveMaterial(item.materialId)}
                      hitSlop={8}
                      style={s.stagedTagRemove}
                    >
                      <Text style={s.stagedTagRemoveText}>✕</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* Enhanced Set as default for this brick Toggle */}
          <PressableMotion
            scaleOnPress={0.98}
            style={s.toggleRow}
            onPress={() => setIsDefault(!isDefault)}
            accessibilityRole="switch"
            accessibilityState={{ checked: isDefault }}
            accessibilityLabel={t('production.setAsDefaultForThisBrick', {
              defaultValue: 'Set as default for this brick',
            })}
          >
            <View style={[s.switchTrack, isDefault ? s.switchTrackOn : s.switchTrackOff]}>
              <View style={[s.switchThumb, isDefault && s.switchThumbOn]} />
            </View>
            <Text style={s.starIcon}>⭐</Text>
            <Text style={s.toggleLabel}>
              {t('production.setAsDefaultForThisBrick', {
                defaultValue: 'Set as default for this brick',
              })}
            </Text>
          </PressableMotion>

          {/* Create Recipe Primary CTA */}
          <PressableMotion
            scaleOnPress={0.98}
            onPress={() => void handleCreate()}
            disabled={busyCreating}
            style={[s.createCtaButton, busyCreating && s.createCtaButtonDisabled]}
            accessibilityRole="button"
            accessibilityLabel={
              busyCreating
                ? t('production.saving', { defaultValue: 'Saving…' })
                : t('production.createRecipe', { defaultValue: 'Create recipe' })
            }
          >
            {busyCreating ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <IconFloppySave size={22} color="#FFFFFF" />
                <Text style={s.createCtaText}>
                  {t('production.createRecipe', { defaultValue: 'Create recipe' })}
                </Text>
              </>
            )}
          </PressableMotion>
        </MotionView>

        {/* 3. CONFIGURED RECIPES SECTION (Clean Title & Subtitle without left/right icons) */}
        <MotionView delay={60} duration={260} translateY={8} style={s.existingSectionContainer}>
          <View style={s.existingHeaderSection}>
            <Text style={s.existingHeadingTitle}>
              {t('production.configuredRecipes', { defaultValue: 'Configured recipes' })}
            </Text>
            <Text style={s.existingHeadingSubtitle}>
              {t('production.existingRecipesDesc', { defaultValue: 'All saved brick recipes' })}
            </Text>
          </View>

          {/* Recipes List */}
          {recipes.length === 0 ? (
            <View style={s.emptyCard}>
              <Text style={s.emptyText}>
                {t('production.noRecipes', { defaultValue: 'No recipes configured yet.' })}
              </Text>
            </View>
          ) : (
            recipes.map((r) => {
              return (
                <View key={r.id} style={s.recipeCard}>
                  {/* Top Row: Icon + Title/Meta + Status Badge */}
                  <View style={s.recipeTopRow}>
                    <View style={s.recipeBookIconTile}>
                      <IconOpenBook size={32} color="#0B8F52" />
                    </View>

                    <View style={s.recipeTitleMetaCol}>
                      <Text style={s.recipeNameText} numberOfLines={1}>
                        {r.name}
                      </Text>

                      <View style={s.recipeMetaSubRow}>
                        {r.isDefault ? (
                          <View style={s.defaultBadge}>
                            <Text style={s.defaultBadgeText}>
                              ⭐ {t('production.default', { defaultValue: 'Default' })}
                            </Text>
                          </View>
                        ) : null}

                        <Text style={s.recipeMetadataText}>
                          {r.brickSize?.name ?? r.brickSizeId}
                          {r.brickSize?.sizeLabel ? ` (${r.brickSize.sizeLabel})` : ''} · v{r.version}
                        </Text>
                      </View>
                    </View>

                    <View style={s.recipeRightBadgeWrapper}>
                      <View style={s.activeStatusBadge}>
                        <Text style={s.activeStatusText}>
                          {r.isActive
                            ? t('common.active', { defaultValue: 'Active' })
                            : t('common.inactive', { defaultValue: 'Inactive' })}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Material Consumption Breakdown Box (Clean without bullet dots) */}
                  {r.materials && r.materials.length > 0 ? (
                    <View style={s.breakdownSurface}>
                      {r.materials.map((m) => (
                        <Text key={m.id} style={s.breakdownItemText}>
                          {m.material?.name ?? m.materialId.slice(0, 8)}: {m.consumptionPerUnit}{' '}
                          {m.unit?.code ?? ''} / brick
                        </Text>
                      ))}
                    </View>
                  ) : null}

                  {/* Card Footer Divider + Metadata */}
                  <View style={s.recipeFooterRow}>
                    <View style={s.footerMetaItem}>
                      <IconLockGreen size={15} color="#0B8F52" />
                      <Text style={s.footerMetaText}>
                        {r.isDefault
                          ? t('production.default', { defaultValue: 'Default formula' })
                          : t('production.standardRecipe', { defaultValue: 'Standard formula' })}
                      </Text>
                    </View>

                    <View style={s.footerDividerPipe} />

                    <View style={s.footerMetaItem}>
                      <IconCalendarGreen size={15} color="#0B8F52" />
                      <Text style={s.footerMetaText}>
                        v{r.version} · {t('common.active', { defaultValue: 'Active' })}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </MotionView>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#FFFFFF',
    flexGrow: 1,
    gap: 0,
    paddingBottom: 88,
  },
  bodyContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    flexGrow: 1,
  },
  banner: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  bannerText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  bannerClose: {
    paddingLeft: 12,
  },
  bannerCloseText: {
    fontSize: 15,
    fontWeight: '800',
  },

  /* ---------------- FULL WIDTH FORM ---------------- */
  formWrapper: {
    marginBottom: 32,
  },
  formHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 20,
  },
  headingIconTile: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#E6F7EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  formHeadingText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  fieldGroup: {
    marginBottom: 18,
  },
  fieldLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },
  textInput: {
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(100, 116, 139, 0.22)',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    fontSize: 15,
    color: '#0F172A',
  },

  /* Brick Grid */
  brickGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  brickCard: {
    flex: 1,
    height: 58,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brickCardSelected: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#0B8F52',
  },
  brickCardUnselected: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(100, 116, 139, 0.22)',
  },
  brickCardText: {
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
  },
  brickCardTextSelected: {
    color: '#0F172A',
  },
  brickCardTextUnselected: {
    color: '#0F172A',
  },
  brickCheckWrapper: {
    marginLeft: 6,
  },

  /* Materials Wrap */
  materialsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  materialChip: {
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  materialChipSelected: {
    borderWidth: 1.5,
    borderColor: '#0B8F52',
    backgroundColor: '#F0FDF4',
  },
  materialChipUnselected: {
    borderWidth: 1,
    borderColor: 'rgba(100, 116, 139, 0.22)',
  },
  materialChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  materialChipTextSelected: {
    color: '#0B8F52',
  },

  /* Consumption Per Unit Row */
  consumptionRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  consumptionInput: {
    flex: 1.5,
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(100, 116, 139, 0.22)',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    fontSize: 15,
    color: '#0F172A',
  },
  addMaterialButton: {
    flex: 1,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#EBF8F2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    gap: 6,
  },
  addMaterialButtonDisabled: {
    opacity: 0.5,
  },
  addMaterialButtonPlus: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0B8F52',
  },
  addMaterialButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0B8F52',
  },

  /* Staged Materials Tags */
  addedMaterialsContainer: {
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 12,
    gap: 6,
    marginBottom: 16,
  },
  addedMaterialsTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  addedTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  stagedTag: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stagedTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  stagedTagRemove: {
    padding: 2,
  },
  stagedTagRemoveText: {
    fontSize: 12,
    color: '#EF4444',
    fontWeight: '800',
  },

  /* Enhanced Default Recipe Toggle */
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 20,
    gap: 10,
  },
  switchTrack: {
    width: 48,
    height: 28,
    borderRadius: 14,
    padding: 3,
    justifyContent: 'center',
  },
  switchTrackOn: {
    backgroundColor: '#078A45',
  },
  switchTrackOff: {
    backgroundColor: '#CBD5E1',
  },
  switchThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 1,
  },
  switchThumbOn: {
    alignSelf: 'flex-end',
  },
  starIcon: {
    fontSize: 18,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },

  /* Create Recipe Primary CTA */
  createCtaButton: {
    backgroundColor: '#078A45',
    height: 58,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: '#078A45',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  createCtaButtonDisabled: {
    opacity: 0.7,
  },
  createCtaText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },

  /* ---------------- CONFIGURED RECIPES SECTION ---------------- */
  existingSectionContainer: {
    marginTop: 8,
  },
  existingHeaderSection: {
    marginBottom: 16,
  },
  existingHeadingTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  existingHeadingSubtitle: {
    fontSize: 14,
    fontWeight: '400',
    color: '#64748B',
    marginTop: 3,
  },

  /* Empty state */
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(100, 116, 139, 0.16)',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '500',
  },

  /* Recipe Card */
  recipeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(100, 116, 139, 0.18)',
    padding: 18,
    marginBottom: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  recipeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recipeBookIconTile: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: '#E6F7EE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  recipeTitleMetaCol: {
    flex: 1,
    justifyContent: 'center',
  },
  recipeNameText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  recipeMetaSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  defaultBadge: {
    backgroundColor: '#EAF8F0',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  defaultBadgeText: {
    color: '#0B8F52',
    fontSize: 12,
    fontWeight: '700',
  },
  recipeMetadataText: {
    fontSize: 13.5,
    color: '#64748B',
    fontWeight: '400',
  },
  recipeRightBadgeWrapper: {
    marginLeft: 8,
  },
  activeStatusBadge: {
    backgroundColor: '#E6F7EE',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  activeStatusText: {
    color: '#0B8F52',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Material Breakdown Surface */
  breakdownSurface: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    marginTop: 14,
    gap: 6,
  },
  breakdownItemText: {
    fontSize: 14,
    lineHeight: 22,
    color: '#334155',
    fontWeight: '500',
  },

  /* Footer */
  recipeFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  footerMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerMetaText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  footerDividerPipe: {
    width: 1,
    height: 14,
    backgroundColor: '#E2E8F0',
  },
});
