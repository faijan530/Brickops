import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { TextField } from '@/design-system/components/TextField';
import { OptionChips } from '@/design-system/components/OptionChips';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { StatusBadge } from '@/design-system/components/StatusBadge';
import { colors, radius, spacing } from '@/design-system/tokens';
import { ApiRequestError } from '@/core/api/client';
import { managementApi } from '@/modules/management/api';
import { normalizeRecipes, productionApi, type Recipe } from './api';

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
  const [busyId, setBusyId] = useState<string | null>(null);

  const recipes = normalizeRecipes(recipesQuery.data);
  const selectedMaterialMaster = materialsQuery.data?.find((m) => m.id === material);

  const handleAddMaterial = () => {
    const m = materialsQuery.data?.find((x) => x.id === material);
    const parsedQty = parseFloat(qty);
    if (!m || !m.unit?.id || !Number.isFinite(parsedQty) || parsedQty <= 0) {
      setMsg({ type: 'warning', text: t('production.recipeValidation') });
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
    if (name.trim().length < 2 || !brick) {
      setMsg({ type: 'warning', text: t('production.recipeValidation') });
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
      setMsg({ type: 'warning', text: t('production.recipeValidation') });
      return;
    }

    setBusyCreating(true);
    setMsg(null);

    try {
      await productionApi.createRecipe({
        name: name.trim(),
        brickSizeId: brick,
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
      setMsg({ type: 'success', text: t('production.recipeCreated') });
      await qc.invalidateQueries({ queryKey: ['production', 'recipes'] });
    } catch (error) {
      const errorMsg =
        error instanceof ApiRequestError
          ? error.detail.message
          : (error as Error)?.message || t('production.saveFailed');
      setMsg({ type: 'error', text: errorMsg });
    } finally {
      setBusyCreating(false);
    }
  };

  const handleToggleActive = async (recipe: Recipe) => {
    if (recipe.isDefault && recipe.isActive) {
      setMsg({ type: 'warning', text: t('production.cannotDeactivateDefault') });
      return;
    }

    setBusyId(recipe.id);
    setMsg(null);

    try {
      await productionApi.updateRecipe(recipe.id, {
        isActive: !recipe.isActive,
        version: recipe.version,
      });
      setMsg({ type: 'success', text: t('production.recipeUpdated') });
      await qc.invalidateQueries({ queryKey: ['production', 'recipes'] });
    } catch (error) {
      const errorMsg =
        error instanceof ApiRequestError
          ? error.detail.message
          : (error as Error)?.message || t('production.saveFailed');
      setMsg({ type: 'error', text: errorMsg });
    } finally {
      setBusyId(null);
    }
  };

  const handleSetDefault = async (recipe: Recipe) => {
    setBusyId(recipe.id);
    setMsg(null);

    try {
      await productionApi.updateRecipe(recipe.id, {
        isDefault: true,
        isActive: true,
        version: recipe.version,
      });
      setMsg({ type: 'success', text: t('production.recipeUpdated') });
      await qc.invalidateQueries({ queryKey: ['production', 'recipes'] });
    } catch (error) {
      const errorMsg =
        error instanceof ApiRequestError
          ? error.detail.message
          : (error as Error)?.message || t('production.saveFailed');
      setMsg({ type: 'error', text: errorMsg });
    } finally {
      setBusyId(null);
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
    <Screen>
      <BrickScreenHeader
        title={t('production.recipes')}
        subtitle={t('production.recipesDesc')}
        showBack={true}
      />

      {renderBanner()}

      {/* CREATE RECIPE FORM */}
      <View style={s.card}>
        <View style={s.cardHeaderRow}>
          <Text style={s.sectionTitle}>{t('production.addNewRecipe')}</Text>
        </View>

        <TextField
          label={t('management.name')}
          value={name}
          onChangeText={setName}
          placeholder="e.g. 8-inch Standard Mix"
        />

        <OptionChips
          label={t('production.brick')}
          options={(bricksQuery.data ?? []).map((x) => ({
            id: x.id,
            label: x.name,
            meta: x.sizeLabel,
          }))}
          value={brick}
          onChange={setBrick}
        />

        <View style={s.subSection}>
          <Text style={s.subLabel}>{t('production.materials')}</Text>
          <OptionChips
            label=""
            options={(materialsQuery.data ?? []).map((x) => ({
              id: x.id,
              label: x.name,
              meta: x.unit?.code,
            }))}
            value={material}
            onChange={setMaterial}
          />

          <View style={s.qtyRow}>
            <View style={{ flex: 1 }}>
              <TextField
                label={
                  selectedMaterialMaster?.unit?.code
                    ? `${t('production.consumptionPerUnit')} (${selectedMaterialMaster.unit.code} / brick)`
                    : t('production.consumptionPerUnit')
                }
                value={qty}
                onChangeText={setQty}
                keyboardType="decimal-pad"
                placeholder="e.g. 0.05"
              />
            </View>
            <Pressable
              style={[
                s.addMatButton,
                (!material || !qty) && s.addMatButtonDisabled,
              ]}
              onPress={handleAddMaterial}
              disabled={!material || !qty}
            >
              <Text style={s.addMatButtonText}>+ {t('production.addMaterial')}</Text>
            </Pressable>
          </View>
        </View>

        {addedMaterials.length > 0 ? (
          <View style={s.addedList}>
            <Text style={s.addedListTitle}>{t('production.materialsList')}:</Text>
            <View style={s.tagsRow}>
              {addedMaterials.map((item) => (
                <View key={item.materialId} style={s.materialTag}>
                  <Text style={s.materialTagText}>
                    {item.materialName} · {item.consumptionPerUnit} {item.unitCode}
                  </Text>
                  <Pressable
                    onPress={() => handleRemoveMaterial(item.materialId)}
                    hitSlop={6}
                    style={s.tagRemove}
                  >
                    <Text style={s.tagRemoveText}>✕</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* DEFAULT RECIPE TOGGLE */}
        <Pressable
          style={[s.defaultToggle, isDefault && s.defaultToggleActive]}
          onPress={() => setIsDefault(!isDefault)}
        >
          <View style={[s.checkbox, isDefault && s.checkboxChecked]}>
            {isDefault ? <Text style={s.checkmark}>✓</Text> : null}
          </View>
          <Text style={s.defaultToggleLabel}>⭐ {t('production.setAsDefault')}</Text>
        </Pressable>

        <PrimaryButton
          label={busyCreating ? t('production.saving') : t('production.createRecipe')}
          onPress={() => void handleCreate()}
          disabled={busyCreating}
        />
      </View>

      {/* RECIPES LIST */}
      <View style={s.listContainer}>
        <Text style={s.sectionTitle}>{t('production.existingRecipes')}</Text>

        {recipes.length === 0 ? (
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>{t('production.noRecipes')}</Text>
          </View>
        ) : (
          recipes.map((r) => {
            const isRecipeBusy = busyId === r.id;

            return (
              <View key={r.id} style={s.recipeCard}>
                <View style={s.recipeHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={s.titleBadgeRow}>
                      <Text style={s.recipeName}>{r.name}</Text>
                      {r.isDefault ? (
                        <View style={s.defaultBadge}>
                          <Text style={s.defaultBadgeText}>⭐ {t('production.default')}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={s.recipeMeta}>
                      {r.brickSize?.name ?? r.brickSizeId}
                      {r.brickSize?.sizeLabel ? ` (${r.brickSize.sizeLabel})` : ''} · v{r.version}
                    </Text>
                  </View>

                  <StatusBadge
                    label={r.isActive ? t('common.active') : t('common.inactive')}
                    tone={r.isActive ? 'success' : 'neutral'}
                  />
                </View>

                {/* MATERIALS BREAKDOWN */}
                {r.materials && r.materials.length > 0 ? (
                  <View style={s.recipeFormula}>
                    {r.materials.map((m) => (
                      <Text key={m.id} style={s.formulaItem}>
                        • {m.material?.name ?? m.materialId.slice(0, 8)}: {m.consumptionPerUnit}{' '}
                        {m.unit?.code ?? ''} / brick
                      </Text>
                    ))}
                  </View>
                ) : null}

                {/* ACTIONS */}
                <View style={s.recipeActionsRow}>
                  {isRecipeBusy ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <>
                      {!r.isDefault && r.isActive ? (
                        <Pressable
                          style={s.actionButtonPrimary}
                          onPress={() => void handleSetDefault(r)}
                        >
                          <Text style={s.actionButtonPrimaryText}>
                            ⭐ {t('production.makeDefault')}
                          </Text>
                        </Pressable>
                      ) : null}

                      {r.isDefault ? (
                        <View style={s.defaultInfoPill}>
                          <Text style={s.defaultInfoPillText}>
                            🔒 {t('production.default')}
                          </Text>
                        </View>
                      ) : (
                        <Pressable
                          style={r.isActive ? s.actionButtonDanger : s.actionButtonSuccess}
                          onPress={() => void handleToggleActive(r)}
                        >
                          <Text
                            style={
                              r.isActive
                                ? s.actionButtonDangerText
                                : s.actionButtonSuccessText
                            }
                          >
                            {r.isActive
                              ? t('production.deactivate')
                              : t('production.activate')}
                          </Text>
                        </Pressable>
                      )}
                    </>
                  )}
                </View>
              </View>
            );
          })
        )}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  subSection: {
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  subLabel: {
    color: colors.text,
    fontWeight: '800',
    fontSize: 14,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  addMatButton: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    height: 50,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addMatButtonDisabled: {
    opacity: 0.4,
    borderColor: colors.border,
  },
  addMatButtonText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  addedList: {
    backgroundColor: colors.background,
    padding: spacing.sm,
    borderRadius: radius.md,
    gap: spacing.xs,
  },
  addedListTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  materialTag: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  materialTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  tagRemove: {
    padding: 2,
  },
  tagRemoveText: {
    fontSize: 11,
    color: colors.danger,
    fontWeight: '800',
  },
  defaultToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  defaultToggleActive: {},
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkmark: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '900',
  },
  defaultToggleLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  banner: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  bannerClose: {
    paddingLeft: spacing.sm,
  },
  bannerCloseText: {
    fontSize: 14,
    fontWeight: '800',
  },
  listContainer: {
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  recipeCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  recipeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  recipeName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  defaultBadge: {
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.success,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  defaultBadgeText: {
    color: colors.success,
    fontSize: 11,
    fontWeight: '800',
  },
  recipeMeta: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
  },
  recipeFormula: {
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    padding: spacing.sm,
    gap: 4,
  },
  formulaItem: {
    fontSize: 12,
    color: colors.text,
    fontWeight: '500',
  },
  recipeActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  defaultInfoPill: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  defaultInfoPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.success,
  },
  actionButtonPrimary: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  actionButtonPrimaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  actionButtonDanger: {
    backgroundColor: colors.dangerSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  actionButtonDangerText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.danger,
  },
  actionButtonSuccess: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  actionButtonSuccessText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.success,
  },
});
