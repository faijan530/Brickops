import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  Boxes,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  FilePlus,
  Layers,
  Lock,
  NotebookTabs,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { ProductionHeaderIllustration } from '@/design-system/components/BrickIcons';
import { colors } from '@/design-system/tokens';
import { ApiRequestError } from '@/core/api/client';
import { managementApi, type MasterRow } from '@/modules/management/api';
import { normalizeRecipes, productionApi, type Recipe } from './api';

interface RecipeMaterialRow {
  id: string;
  materialId: string;
  unitId: string;
  consumptionPerUnit: string;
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

  const unitsQuery = useQuery({
    queryKey: ['masters', 'units'],
    queryFn: managementApi.units,
  });

  // Form State
  const [editingRecipeId, setEditingRecipeId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [brick, setBrick] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [materialRows, setMaterialRows] = useState<RecipeMaterialRow[]>([
    { id: '1', materialId: '', unitId: '', consumptionPerUnit: '' },
  ]);

  // UI / Feedback State
  const [filterTab, setFilterTab] = useState<'ALL' | 'ACTIVE' | 'DEFAULT'>('ALL');
  const [msg, setMsg] = useState<MessageState | null>(null);
  const [saving, setSaving] = useState(false);

  const recipes = normalizeRecipes(recipesQuery.data);
  const activeBricks = (bricksQuery.data ?? []).filter((b) => b.status !== 'INACTIVE');
  const activeMaterials = (materialsQuery.data ?? []).filter((m) => m.status !== 'INACTIVE');
  const activeUnits = (unitsQuery.data ?? []).filter((u) => u.status !== 'INACTIVE');

  // Materials map for easy lookup
  const materialById = useMemo(
    () => new Map<string, MasterRow>(activeMaterials.map((m) => [m.id, m])),
    [activeMaterials]
  );
  const unitById = useMemo(
    () => new Map<string, MasterRow>(activeUnits.map((u) => [u.id, u])),
    [activeUnits]
  );

  // Auto-select first active brick if none selected
  const effectiveBrickId = brick || (activeBricks.length > 0 ? activeBricks[0]?.id ?? '' : '');

  // Filtered recipes
  const filteredRecipes = useMemo(() => {
    if (filterTab === 'ACTIVE') return recipes.filter((r) => r.isActive);
    if (filterTab === 'DEFAULT') return recipes.filter((r) => r.isDefault);
    return recipes;
  }, [recipes, filterTab]);

  // Material Icon Helper
  const getMaterialIcon = (matName: string) => {
    const lower = matName.toLowerCase();
    if (lower.includes('cement')) {
      return <Package size={16} color="#0B8F52" strokeWidth={2.2} />;
    }
    if (lower.includes('sand') || lower.includes('ash') || lower.includes('fly')) {
      return <Boxes size={16} color="#0B8F52" strokeWidth={2.2} />;
    }
    return <Layers size={16} color="#0B8F52" strokeWidth={2.2} />;
  };

  // Add a new material row
  const handleAddMaterialRow = () => {
    const newId = `${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
    // Pre-select first unselected material if available
    const selectedMatIds = new Set(materialRows.map((r) => r.materialId).filter(Boolean));
    const nextAvailableMat = activeMaterials.find((m) => !selectedMatIds.has(m.id)) ?? activeMaterials[0];
    const initialUnitId = nextAvailableMat?.unitId || nextAvailableMat?.unit?.id || activeUnits[0]?.id || '';

    setMaterialRows([
      ...materialRows,
      {
        id: newId,
        materialId: nextAvailableMat?.id ?? '',
        unitId: initialUnitId,
        consumptionPerUnit: '',
      },
    ]);
  };

  // Remove a material row
  const handleRemoveMaterialRow = (rowId: string) => {
    if (materialRows.length <= 1) {
      // Clear instead of removing last row
      setMaterialRows([
        {
          id: '1',
          materialId: '',
          unitId: '',
          consumptionPerUnit: '',
        },
      ]);
      return;
    }
    setMaterialRows(materialRows.filter((r) => r.id !== rowId));
  };

  // Update a field in a specific material row
  const handleUpdateMaterialRow = (
    rowId: string,
    field: keyof RecipeMaterialRow,
    value: string
  ) => {
    setMaterialRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;

        if (field === 'materialId') {
          const selectedMat = materialById.get(value);
          const autoUnitId = selectedMat?.unitId || selectedMat?.unit?.id || row.unitId;
          return {
            ...row,
            materialId: value,
            unitId: autoUnitId,
          };
        }

        return { ...row, [field]: value };
      })
    );
  };

  // Reset form to blank create state
  const handleResetForm = () => {
    setEditingRecipeId(null);
    setName('');
    setBrick(activeBricks[0]?.id ?? '');
    setIsDefault(false);
    setIsActive(true);
    setMaterialRows([
      { id: '1', materialId: '', unitId: '', consumptionPerUnit: '' },
    ]);
    setMsg(null);
  };

  // Populate form for editing an existing recipe
  const handleStartEdit = (recipe: Recipe) => {
    setEditingRecipeId(recipe.id);
    setName(recipe.name);
    setBrick(recipe.brickSizeId);
    setIsDefault(recipe.isDefault);
    setIsActive(recipe.isActive);

    if (recipe.materials && recipe.materials.length > 0) {
      setMaterialRows(
        recipe.materials.map((m, idx) => ({
          id: `${m.id || idx}`,
          materialId: m.materialId,
          unitId: m.unitId,
          consumptionPerUnit: String(m.consumptionPerUnit),
        }))
      );
    } else {
      setMaterialRows([
        { id: '1', materialId: '', unitId: '', consumptionPerUnit: '' },
      ]);
    }

    setMsg({
      type: 'info',
      text: `Editing recipe: "${recipe.name}" (v${recipe.version})`,
    });
  };

  // Validate and submit recipe
  const handleSubmit = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setMsg({
        type: 'warning',
        text: t('production.nameRequired', { defaultValue: 'Recipe name is required.' }),
      });
      return;
    }

    if (!effectiveBrickId) {
      setMsg({
        type: 'warning',
        text: t('production.brickRequired', { defaultValue: 'Please select a brick size.' }),
      });
      return;
    }

    if (materialRows.length === 0) {
      setMsg({
        type: 'warning',
        text: t('production.materialRequired', { defaultValue: 'At least one material is required.' }),
      });
      return;
    }

    // Validate each material row
    const seenMaterials = new Set<string>();
    const formattedMaterials: Array<{ materialId: string; unitId: string; consumptionPerUnit: number }> = [];

    for (let i = 0; i < materialRows.length; i++) {
      const row = materialRows[i]!;
      if (!row.materialId) {
        setMsg({
          type: 'warning',
          text: `Please select a material for row #${i + 1}.`,
        });
        return;
      }

      if (seenMaterials.has(row.materialId)) {
        const mat = materialById.get(row.materialId);
        setMsg({
          type: 'warning',
          text: `Material "${mat?.name ?? 'item'}" cannot be added more than once.`,
        });
        return;
      }
      seenMaterials.add(row.materialId);

      const parsedQty = parseFloat(row.consumptionPerUnit);
      if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
        const mat = materialById.get(row.materialId);
        setMsg({
          type: 'warning',
          text: `Enter a valid positive consumption for "${mat?.name ?? `row #${i + 1}`}".`,
        });
        return;
      }

      const effectiveUnitId = row.unitId || materialById.get(row.materialId)?.unitId || activeUnits[0]?.id || '';
      if (!effectiveUnitId) {
        setMsg({
          type: 'warning',
          text: `Unit is required for "${materialById.get(row.materialId)?.name ?? `row #${i + 1}`}".`,
        });
        return;
      }

      formattedMaterials.push({
        materialId: row.materialId,
        unitId: effectiveUnitId,
        consumptionPerUnit: parsedQty,
      });
    }

    // Default recipe must be active validation
    if (isDefault && !isActive) {
      setMsg({
        type: 'warning',
        text: t('production.defaultMustBeActive', { defaultValue: 'Default recipe must be active.' }),
      });
      return;
    }

    setSaving(true);
    setMsg(null);

    try {
      if (editingRecipeId) {
        const currentRecipe = recipes.find((r) => r.id === editingRecipeId);
        await productionApi.updateRecipe(editingRecipeId, {
          name: trimmedName,
          isDefault,
          isActive,
          version: currentRecipe?.version,
          materials: formattedMaterials,
        });

        setMsg({
          type: 'success',
          text: t('production.recipeUpdated', { defaultValue: 'Recipe updated successfully.' }),
        });
      } else {
        await productionApi.createRecipe({
          name: trimmedName,
          brickSizeId: effectiveBrickId,
          isDefault,
          isActive,
          materials: formattedMaterials,
        });

        setMsg({
          type: 'success',
          text: t('production.recipeCreated', { defaultValue: 'Recipe created successfully.' }),
        });
      }

      handleResetForm();
      await qc.invalidateQueries({ queryKey: ['production', 'recipes'] });
    } catch (error) {
      const errorMsg =
        error instanceof ApiRequestError
          ? error.detail.message
          : (error as Error)?.message ||
            t('production.saveFailed', { defaultValue: 'Could not save recipe.' });
      setMsg({ type: 'error', text: errorMsg });
    } finally {
      setSaving(false);
    }
  };

  const renderBanner = () => {
    if (!msg) return null;

    let bannerBg: string = colors.surface;
    let borderColor: string = colors.border;
    let textColor: string = colors.text;

    if (msg.type === 'success') {
      bannerBg = '#ECFDF5';
      borderColor = '#10B981';
      textColor = '#047857';
    } else if (msg.type === 'error') {
      bannerBg = '#FEF2F2';
      borderColor = '#EF4444';
      textColor = '#B91C1C';
    } else if (msg.type === 'warning') {
      bannerBg = '#FFFBEB';
      borderColor = '#F59E0B';
      textColor = '#B45309';
    } else if (msg.type === 'info') {
      bannerBg = '#EFF6FF';
      borderColor = '#3B82F6';
      textColor = '#1D4ED8';
    }

    return (
      <View style={[s.banner, { backgroundColor: bannerBg, borderColor }]}>
        <Text style={[s.bannerText, { color: textColor }]}>{msg.text}</Text>
        <Pressable onPress={() => setMsg(null)} hitSlop={8} style={s.bannerClose}>
          <X size={16} color={textColor} strokeWidth={2.5} />
        </Pressable>
      </View>
    );
  };

  return (
    <Screen style={s.screenSafeArea} contentStyle={s.screenContent}>
      {/* 1. Header with back navigation */}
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

        {/* 2. RECIPE FORM (CREATE OR EDIT) */}
        <MotionView delay={30} duration={260} translateY={6} style={s.formCardContainer}>
          {/* Form Header */}
          <View style={s.formHeadingRow}>
            <View style={[s.headingIconTile, editingRecipeId && s.headingIconTileEditing]}>
              {editingRecipeId ? (
                <Pencil size={22} color="#0B8F52" strokeWidth={2.4} />
              ) : (
                <FilePlus size={24} color="#0B8F52" strokeWidth={2.2} />
              )}
            </View>
            <View style={s.headingTextCol}>
              <Text style={s.formHeadingText}>
                {editingRecipeId
                  ? t('production.editRecipe', { defaultValue: 'Edit recipe' })
                  : t('production.addNewRecipe', { defaultValue: 'Add new recipe' })}
              </Text>
              <Text style={s.formSubheadingText}>
                {editingRecipeId
                  ? t('production.editRecipeSubtitle', { defaultValue: 'Update recipe formula and status' })
                  : t('production.newRecipeSubtitle', { defaultValue: 'Configure brick size and material ratios' })}
              </Text>
            </View>
            {editingRecipeId ? (
              <Pressable onPress={handleResetForm} style={s.cancelEditButton}>
                <RotateCcw size={14} color="#64748B" strokeWidth={2} />
                <Text style={s.cancelEditText}>{t('common.cancel', { defaultValue: 'Cancel' })}</Text>
              </Pressable>
            ) : null}
          </View>

          {/* Section: Recipe Details */}
          <View style={s.formSection}>
            <Text style={s.sectionBadgeLabel}>
              {t('production.recipeDetails', { defaultValue: '1. RECIPE DETAILS' })}
            </Text>

            {/* Recipe Name Input */}
            <View style={s.fieldGroup}>
              <Text style={s.fieldLabel}>
                {t('management.recipeName', { defaultValue: 'Recipe name' })}{' '}
                <Text style={s.requiredStar}>*</Text>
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
                {t('production.brick', { defaultValue: 'Brick / size' })}{' '}
                <Text style={s.requiredStar}>*</Text>
              </Text>
              <View style={s.brickGrid}>
                {activeBricks.map((b) => {
                  const isSelected = effectiveBrickId === b.id;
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
                          <CheckCircle2 size={18} color="#0B8F52" strokeWidth={2.5} />
                        </View>
                      ) : null}
                    </PressableMotion>
                  );
                })}
              </View>
            </View>

            {/* Status Toggles: Active & Default */}
            <View style={s.togglesContainer}>
              {/* Active Toggle */}
              <PressableMotion
                scaleOnPress={0.99}
                style={s.toggleRow}
                onPress={() => {
                  const nextActive = !isActive;
                  setIsActive(nextActive);
                  if (!nextActive && isDefault) {
                    setIsDefault(false);
                  }
                }}
                accessibilityRole="switch"
                accessibilityState={{ checked: isActive }}
              >
                <View style={[s.switchTrack, isActive ? s.switchTrackOn : s.switchTrackOff]}>
                  <View style={[s.switchThumb, isActive && s.switchThumbOn]} />
                </View>
                <View style={s.toggleTextCol}>
                  <View style={s.toggleTitleRow}>
                    <CheckCircle2
                      size={16}
                      color={isActive ? '#0B8F52' : '#94A3B8'}
                      strokeWidth={2.2}
                    />
                    <Text style={s.toggleLabel}>
                      {t('production.activeRecipe', { defaultValue: 'Active recipe' })}
                    </Text>
                  </View>
                  <Text style={s.toggleHelperText}>
                    {t('production.activeRecipeHelp', {
                      defaultValue: 'Active recipes can be used for production.',
                    })}
                  </Text>
                </View>
              </PressableMotion>

              {/* Set as Default Toggle */}
              <PressableMotion
                scaleOnPress={0.99}
                style={[s.toggleRow, s.toggleRowBordered]}
                onPress={() => {
                  const nextDefault = !isDefault;
                  setIsDefault(nextDefault);
                  if (nextDefault && !isActive) {
                    setIsActive(true);
                  }
                }}
                accessibilityRole="switch"
                accessibilityState={{ checked: isDefault }}
              >
                <View style={[s.switchTrack, isDefault ? s.switchTrackOn : s.switchTrackOff]}>
                  <View style={[s.switchThumb, isDefault && s.switchThumbOn]} />
                </View>
                <View style={s.toggleTextCol}>
                  <View style={s.toggleTitleRow}>
                    <Star
                      size={16}
                      color={isDefault ? '#0B8F52' : '#94A3B8'}
                      fill={isDefault ? '#0B8F52' : 'none'}
                      strokeWidth={2}
                    />
                    <Text style={s.toggleLabel}>
                      {t('production.setAsDefaultForThisBrick', {
                        defaultValue: 'Set as default for this brick',
                      })}
                    </Text>
                  </View>
                  <Text style={s.toggleHelperText}>
                    {t('production.defaultRecipeHelp', {
                      defaultValue: 'Default recipe automatically selected for this brick size.',
                    })}
                  </Text>
                </View>
              </PressableMotion>
            </View>
          </View>

          {/* Section: Material Composition (Formula) */}
          <View style={s.formSection}>
            <View style={s.sectionHeaderRow}>
              <Text style={s.sectionBadgeLabel}>
                {t('production.materialFormula', { defaultValue: '2. MATERIAL FORMULA' })}
              </Text>
              <Text style={s.materialsCountBadge}>
                {materialRows.length} {materialRows.length === 1 ? 'material' : 'materials'}
              </Text>
            </View>

            {/* Dynamic Material Rows */}
            <View style={s.materialRowsContainer}>
              {materialRows.map((row, index) => {
                const selectedMat = materialById.get(row.materialId);
                const selectedUnit =
                  unitById.get(row.unitId) ||
                  (selectedMat?.unit?.code ? { id: row.unitId, code: selectedMat.unit.code } : null);
                const unitDisplayCode = selectedUnit?.code || selectedMat?.unit?.code || 'UNIT';
                const isCementBag =
                  selectedMat?.name?.toLowerCase().includes('cement') &&
                  unitDisplayCode.toUpperCase() === 'BAG';

                return (
                  <View key={row.id} style={s.materialRowCard}>
                    {/* Row Header */}
                    <View style={s.materialRowCardHeader}>
                      <View style={s.materialIndexBadge}>
                        <Text style={s.materialIndexBadgeText}>#{index + 1}</Text>
                      </View>
                      <Text style={s.materialRowTitle} numberOfLines={1}>
                        {selectedMat ? selectedMat.name : 'Select material'}
                      </Text>
                      {materialRows.length > 1 ? (
                        <Pressable
                          onPress={() => handleRemoveMaterialRow(row.id)}
                          hitSlop={8}
                          style={s.removeRowButton}
                          accessibilityLabel={`Remove material ${index + 1}`}
                        >
                          <Trash2 size={16} color="#EF4444" strokeWidth={2} />
                          <Text style={s.removeRowButtonText}>Remove</Text>
                        </Pressable>
                      ) : null}
                    </View>

                    {/* Material Selector Chips */}
                    <View style={s.rowMaterialChipsWrap}>
                      {activeMaterials.map((m) => {
                        const isChosen = row.materialId === m.id;
                        const uCode = m.unit?.code ? ` · ${m.unit.code}` : '';
                        const label = `${m.name}${uCode}`;

                        return (
                          <Pressable
                            key={m.id}
                            onPress={() => handleUpdateMaterialRow(row.id, 'materialId', m.id)}
                            style={[
                              s.rowMaterialChip,
                              isChosen ? s.rowMaterialChipSelected : s.rowMaterialChipUnselected,
                            ]}
                          >
                            {getMaterialIcon(m.name)}
                            <Text
                              style={[
                                s.rowMaterialChipText,
                                isChosen && s.rowMaterialChipTextSelected,
                              ]}
                              numberOfLines={1}
                            >
                              {label}
                            </Text>
                            {isChosen ? (
                              <Check size={14} color="#0B8F52" strokeWidth={2.5} />
                            ) : null}
                          </Pressable>
                        );
                      })}
                    </View>

                    {/* Consumption Value Input & Unit Row */}
                    <View style={s.rowInputsFlex}>
                      <View style={s.rowConsumptionCol}>
                        <Text style={s.inputMiniLabel}>
                          {t('production.consumptionPerUnit', {
                            defaultValue: 'Consumption per brick',
                          })}{' '}
                          <Text style={s.requiredStar}>*</Text>
                        </Text>
                        <View style={s.consumptionInputWrapper}>
                          <TextInput
                            style={s.rowConsumptionInput}
                            value={row.consumptionPerUnit}
                            onChangeText={(val) =>
                              handleUpdateMaterialRow(row.id, 'consumptionPerUnit', val)
                            }
                            keyboardType="decimal-pad"
                            placeholder="e.g. 0.05"
                            placeholderTextColor="#94A3B8"
                          />
                          <View style={s.unitSuffixBadge}>
                            <Text style={s.unitSuffixText}>{unitDisplayCode} / brick</Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* Cement Conversion Helper Note */}
                    {isCementBag ? (
                      <View style={s.cementHelperBox}>
                        <Text style={s.cementHelperText}>
                          💡 For Cement in BAG, enter value in KG per brick. System converts
                          internally using 1 BAG = 50 KG.
                        </Text>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>

            {/* Add Material Button */}
            <PressableMotion
              scaleOnPress={0.98}
              onPress={handleAddMaterialRow}
              style={s.addMaterialRowBtn}
              accessibilityRole="button"
              accessibilityLabel="Add material to formula"
            >
              <Plus size={18} color="#0B8F52" strokeWidth={2.5} />
              <Text style={s.addMaterialRowBtnText}>
                {t('production.addMaterial', { defaultValue: 'Add material' })}
              </Text>
            </PressableMotion>
          </View>

          {/* Primary Action CTA */}
          <View style={s.formActionsRow}>
            {editingRecipeId ? (
              <PressableMotion
                scaleOnPress={0.98}
                onPress={handleResetForm}
                style={s.cancelFormBtn}
              >
                <Text style={s.cancelFormBtnText}>
                  {t('common.cancel', { defaultValue: 'Cancel' })}
                </Text>
              </PressableMotion>
            ) : null}

            <PressableMotion
              scaleOnPress={0.98}
              onPress={() => void handleSubmit()}
              disabled={saving}
              style={[
                s.submitCtaButton,
                editingRecipeId ? s.submitCtaButtonHalf : s.submitCtaButtonFull,
                saving && s.submitCtaButtonDisabled,
              ]}
              accessibilityRole="button"
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Save size={20} color="#FFFFFF" strokeWidth={2.2} />
                  <Text style={s.submitCtaText}>
                    {editingRecipeId
                      ? t('common.saveChanges', { defaultValue: 'Save changes' })
                      : t('production.createRecipe', { defaultValue: 'Create recipe' })}
                  </Text>
                </>
              )}
            </PressableMotion>
          </View>
        </MotionView>

        {/* 3. CONFIGURED RECIPES SECTION */}
        <MotionView delay={60} duration={260} translateY={8} style={s.existingSectionContainer}>
          <View style={s.existingHeaderSection}>
            <View style={s.existingTitleRow}>
              <NotebookTabs size={22} color="#0F172A" strokeWidth={2.2} />
              <Text style={s.existingHeadingTitle}>
                {t('production.configuredRecipes', { defaultValue: 'Configured recipes' })}
              </Text>
            </View>
            <Text style={s.existingHeadingSubtitle}>
              {t('production.existingRecipesDesc', {
                defaultValue: 'All saved brick recipes with material formulas',
              })}
            </Text>
          </View>

          {/* Filter Tabs */}
          <View style={s.filterTabsRow}>
            {(['ALL', 'ACTIVE', 'DEFAULT'] as const).map((tab) => {
              const isSelected = filterTab === tab;
              const label =
                tab === 'ALL'
                  ? `All (${recipes.length})`
                  : tab === 'ACTIVE'
                  ? `Active (${recipes.filter((r) => r.isActive).length})`
                  : `Default (${recipes.filter((r) => r.isDefault).length})`;

              return (
                <Pressable
                  key={tab}
                  onPress={() => setFilterTab(tab)}
                  style={[s.filterTabBtn, isSelected && s.filterTabBtnSelected]}
                >
                  <Text
                    style={[s.filterTabBtnText, isSelected && s.filterTabBtnTextSelected]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Recipes List */}
          {filteredRecipes.length === 0 ? (
            <View style={s.emptyCard}>
              <BookOpen size={36} color="#94A3B8" strokeWidth={1.5} />
              <Text style={s.emptyTitle}>
                {t('production.noRecipes', { defaultValue: 'No recipes configured yet.' })}
              </Text>
              <Text style={s.emptySubtitle}>
                Create your first production recipe above to enable automatic material consumption.
              </Text>
            </View>
          ) : (
            filteredRecipes.map((r) => {
              return (
                <View key={r.id} style={s.recipeCard}>
                  {/* Top Row: Icon + Title/Meta + Status Badges */}
                  <View style={s.recipeTopRow}>
                    <View style={s.recipeBookIconTile}>
                      <BookOpen size={26} color="#0B8F52" strokeWidth={2.2} />
                    </View>

                    <View style={s.recipeTitleMetaCol}>
                      <Text style={s.recipeNameText} numberOfLines={1}>
                        {r.name}
                      </Text>

                      <View style={s.recipeMetaSubRow}>
                        {r.isDefault ? (
                          <View style={s.defaultBadge}>
                            <Star size={11} color="#0B8F52" fill="#0B8F52" strokeWidth={1} />
                            <Text style={s.defaultBadgeText}>
                              {t('production.default', { defaultValue: 'Default' })}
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
                      <View
                        style={[
                          s.activeStatusBadge,
                          !r.isActive && s.inactiveStatusBadge,
                        ]}
                      >
                        <Text
                          style={[
                            s.activeStatusText,
                            !r.isActive && s.inactiveStatusText,
                          ]}
                        >
                          {r.isActive
                            ? t('common.active', { defaultValue: 'Active' })
                            : t('common.inactive', { defaultValue: 'Inactive' })}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Material Consumption Breakdown Box */}
                  {r.materials && r.materials.length > 0 ? (
                    <View style={s.breakdownSurface}>
                      <Text style={s.breakdownHeading}>Formula Composition:</Text>
                      {r.materials.map((m) => (
                        <View key={m.id} style={s.breakdownRow}>
                          <View style={s.breakdownDot} />
                          <Text style={s.breakdownMatName}>
                            {m.material?.name ?? m.materialId.slice(0, 8)}
                          </Text>
                          <Text style={s.breakdownQty}>
                            {m.consumptionPerUnit} {m.unit?.code ?? ''} / brick
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {/* Card Footer Divider + Edit Action */}
                  <View style={s.recipeFooterRow}>
                    <View style={s.footerMetaItem}>
                      <Lock size={14} color="#64748B" strokeWidth={2} />
                      <Text style={s.footerMetaText}>
                        {r.isDefault
                          ? t('production.defaultFormula', { defaultValue: 'Default formula' })
                          : t('production.standardRecipe', { defaultValue: 'Standard formula' })}
                      </Text>
                    </View>

                    {/* Edit Recipe Button */}
                    <PressableMotion
                      scaleOnPress={0.96}
                      onPress={() => handleStartEdit(r)}
                      style={s.editRecipeBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit recipe ${r.name}`}
                    >
                      <Pencil size={14} color="#0B8F52" strokeWidth={2.2} />
                      <Text style={s.editRecipeBtnText}>
                        {t('common.edit', { defaultValue: 'Edit' })}
                      </Text>
                    </PressableMotion>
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
    paddingBottom: 96,
  },
  bodyContainer: {
    paddingHorizontal: 16,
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
    lineHeight: 20,
  },
  bannerClose: {
    paddingLeft: 12,
  },

  /* ---------------- FORM CONTAINER ---------------- */
  formCardContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
    marginBottom: 32,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  formHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headingIconTile: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#E6F7EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headingIconTileEditing: {
    backgroundColor: '#FEF3C7',
  },
  headingTextCol: {
    flex: 1,
  },
  formHeadingText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  formSubheadingText: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  cancelEditButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  cancelEditText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },

  /* Form Sections */
  formSection: {
    marginBottom: 22,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionBadgeLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0B8F52',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  materialsCountBadge: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  fieldGroup: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },
  requiredStar: {
    color: '#EF4444',
  },
  textInput: {
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    fontSize: 15,
    color: '#0F172A',
  },

  /* Brick Grid */
  brickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  brickCard: {
    flex: 1,
    minWidth: 140,
    height: 52,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brickCardSelected: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: '#0B8F52',
  },
  brickCardUnselected: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  brickCardText: {
    fontSize: 13.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  brickCardTextSelected: {
    color: '#0B8F52',
    fontWeight: '700',
  },
  brickCardTextUnselected: {
    color: '#334155',
  },
  brickCheckWrapper: {
    marginLeft: 6,
  },

  /* Toggles */
  togglesContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  toggleRowBordered: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  switchTrack: {
    width: 46,
    height: 26,
    borderRadius: 13,
    padding: 2.5,
    justifyContent: 'center',
  },
  switchTrackOn: {
    backgroundColor: '#078A45',
  },
  switchTrackOff: {
    backgroundColor: '#CBD5E1',
  },
  switchThumb: {
    width: 21,
    height: 21,
    borderRadius: 10.5,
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
  toggleTextCol: {
    flex: 1,
  },
  toggleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  toggleHelperText: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },

  /* Material Rows */
  materialRowsContainer: {
    gap: 12,
    marginBottom: 12,
  },
  materialRowCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  materialRowCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  materialIndexBadge: {
    backgroundColor: '#E2E8F0',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 8,
  },
  materialIndexBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
  },
  materialRowTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  removeRowButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  removeRowButtonText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#DC2626',
  },

  /* Row Chips */
  rowMaterialChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  rowMaterialChip: {
    height: 38,
    borderRadius: 10,
    paddingHorizontal: 10,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowMaterialChipSelected: {
    borderWidth: 1.5,
    borderColor: '#0B8F52',
    backgroundColor: '#F0FDF4',
  },
  rowMaterialChipUnselected: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  rowMaterialChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
  },
  rowMaterialChipTextSelected: {
    color: '#0B8F52',
    fontWeight: '700',
  },

  /* Inputs Flex */
  rowInputsFlex: {
    flexDirection: 'row',
    gap: 10,
  },
  rowConsumptionCol: {
    flex: 1,
  },
  inputMiniLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
  },
  consumptionInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    overflow: 'hidden',
  },
  rowConsumptionInput: {
    flex: 1,
    height: 46,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  unitSuffixBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: '#E2E8F0',
  },
  unitSuffixText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  cementHelperBox: {
    marginTop: 10,
    backgroundColor: '#FEF3C7',
    padding: 8,
    borderRadius: 8,
  },
  cementHelperText: {
    fontSize: 11.5,
    color: '#92400E',
    lineHeight: 16,
    fontWeight: '500',
  },

  /* Add Material Button */
  addMaterialRowBtn: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#0B8F52',
    borderStyle: 'dashed',
    backgroundColor: '#F0FDF4',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addMaterialRowBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0B8F52',
  },

  /* Actions CTA */
  formActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  cancelFormBtn: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelFormBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#64748B',
  },
  submitCtaButton: {
    backgroundColor: '#078A45',
    height: 52,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#078A45',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
  },
  submitCtaButtonFull: {
    flex: 1,
  },
  submitCtaButtonHalf: {
    flex: 2,
  },
  submitCtaButtonDisabled: {
    opacity: 0.7,
  },
  submitCtaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },

  /* ---------------- CONFIGURED RECIPES SECTION ---------------- */
  existingSectionContainer: {
    marginTop: 8,
  },
  existingHeaderSection: {
    marginBottom: 14,
  },
  existingTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  existingHeadingTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  existingHeadingSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },

  /* Filter Tabs */
  filterTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  filterTabBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  filterTabBtnSelected: {
    backgroundColor: '#0B8F52',
  },
  filterTabBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  filterTabBtnTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  /* Empty State */
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },

  /* Recipe Card */
  recipeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 14,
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
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#E6F7EE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  recipeTitleMetaCol: {
    flex: 1,
    justifyContent: 'center',
  },
  recipeNameText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
    marginBottom: 3,
  },
  recipeMetaSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  defaultBadge: {
    backgroundColor: '#EAF8F0',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  defaultBadgeText: {
    color: '#0B8F52',
    fontSize: 11,
    fontWeight: '700',
  },
  recipeMetadataText: {
    fontSize: 12.5,
    color: '#64748B',
    fontWeight: '500',
  },
  recipeRightBadgeWrapper: {
    marginLeft: 6,
  },
  activeStatusBadge: {
    backgroundColor: '#E6F7EE',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  inactiveStatusBadge: {
    backgroundColor: '#F1F5F9',
  },
  activeStatusText: {
    color: '#0B8F52',
    fontSize: 12,
    fontWeight: '700',
  },
  inactiveStatusText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
  },

  /* Breakdown */
  breakdownSurface: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    gap: 6,
  },
  breakdownHeading: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  breakdownDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#0B8F52',
  },
  breakdownMatName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  breakdownQty: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },

  /* Footer */
  recipeFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  footerMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  footerMetaText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  editRecipeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6F7EE',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  editRecipeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0B8F52',
  },
});
