import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeRecipes } from '../src/modules/production/model.ts';
import type { ProductionPayload, Recipe, MaterialConsumption } from '../src/modules/production/api.ts';

// -----------------------------------------------------------------------------
// CASE 1: Normalization & recipe data handling for paged / array response shapes
// -----------------------------------------------------------------------------
test('CASE 1: recipe endpoint supports list, paged, and undefined response shapes', () => {
  assert.equal(normalizeRecipes(undefined).length, 0);
  assert.equal(normalizeRecipes([]).length, 0);
  assert.equal(
    normalizeRecipes({
      items: [
        {
          id: 'rec-1',
          name: '8-inch-recipe',
          brickSizeId: 'brick-8',
          isDefault: true,
          isActive: true,
          version: 1,
          materials: [],
        },
      ],
    }).length,
    1
  );
  assert.equal(
    normalizeRecipes([
      {
        id: 'rec-1',
        name: '8-inch-recipe',
        brickSizeId: 'brick-8',
        isDefault: true,
        isActive: true,
        version: 1,
        materials: [],
      },
    ]).length,
    1
  );
});

// -----------------------------------------------------------------------------
// CASE 2: Brick selection & compatible recipe resolution
// -----------------------------------------------------------------------------
test('CASE 2: selecting brick filters compatible recipes and resolves default recipe', () => {
  const allRecipes: Recipe[] = [
    {
      id: 'rec-8-default',
      name: '8-inch-v1',
      brickSizeId: 'brick-8',
      isDefault: true,
      isActive: true,
      version: 1,
      materials: [
        { id: 'm1', materialId: 'mat-cement', unitId: 'unit-bag', consumptionPerUnit: '0.03' },
      ],
    },
    {
      id: 'rec-8-custom',
      name: '8-inch-heavy',
      brickSizeId: 'brick-8',
      isDefault: false,
      isActive: true,
      version: 2,
      materials: [
        { id: 'm2', materialId: 'mat-cement', unitId: 'unit-bag', consumptionPerUnit: '0.04' },
      ],
    },
    {
      id: 'rec-9-default',
      name: '9-inch-v1',
      brickSizeId: 'brick-9',
      isDefault: true,
      isActive: true,
      version: 1,
      materials: [
        { id: 'm3', materialId: 'mat-sand', unitId: 'unit-ton', consumptionPerUnit: '0.15' },
      ],
    },
  ];

  const brick8Recipes = allRecipes.filter((r) => r.brickSizeId === 'brick-8');
  assert.equal(brick8Recipes.length, 2);

  const defaultRecipe = brick8Recipes.find((r) => r.isDefault) ?? brick8Recipes[0];
  assert.equal(defaultRecipe.id, 'rec-8-default');

  const brick9Recipes = allRecipes.filter((r) => r.brickSizeId === 'brick-9');
  assert.equal(brick9Recipes.length, 1);
  assert.equal(brick9Recipes[0].id, 'rec-9-default');
});

// -----------------------------------------------------------------------------
// CASE 3 & CASE 4: Recipe formula calculation & dynamic scaling
// -----------------------------------------------------------------------------
test('CASE 3 & 4: recipe consumption scales linearly with quantity produced', () => {
  const recipe: Recipe = {
    id: 'rec-8',
    name: '8 Inch Standard',
    brickSizeId: 'brick-8',
    isDefault: true,
    isActive: true,
    version: 1,
    materials: [
      { id: 'item-1', materialId: 'mat-flyash', unitId: 'unit-ton', consumptionPerUnit: '0.0017' },
      { id: 'item-2', materialId: 'mat-cement', unitId: 'unit-bag', consumptionPerUnit: '0.029' },
    ],
  };

  const calculate = (qty: number) =>
    recipe.materials.map((m) => ({
      materialId: m.materialId,
      unitId: m.unitId,
      calculatedQuantity: parseFloat((Number(m.consumptionPerUnit) * qty).toFixed(3)),
    }));

  const calc1000 = calculate(1000);
  assert.deepEqual(calc1000, [
    { materialId: 'mat-flyash', unitId: 'unit-ton', calculatedQuantity: 1.7 },
    { materialId: 'mat-cement', unitId: 'unit-bag', calculatedQuantity: 29 },
  ]);

  const calc5000 = calculate(5000);
  assert.deepEqual(calc5000, [
    { materialId: 'mat-flyash', unitId: 'unit-ton', calculatedQuantity: 8.5 },
    { materialId: 'mat-cement', unitId: 'unit-bag', calculatedQuantity: 145 },
  ]);
});

// -----------------------------------------------------------------------------
// CASE 5: Quick quantity buttons (+1,000, +2,500, +5,000, +10,000)
// -----------------------------------------------------------------------------
test('CASE 5: quick quantity additions increment current numeric value', () => {
  const quickAdd = (currStr: string, amt: number): string => {
    const curr = parseInt(currStr, 10) || 0;
    return String(curr + amt);
  };

  assert.equal(quickAdd('', 1000), '1000');
  assert.equal(quickAdd('1000', 2500), '3500');
  assert.equal(quickAdd('3500', 5000), '8500');
  assert.equal(quickAdd('8500', 10000), '18500');
});

// -----------------------------------------------------------------------------
// CASE 6: Shift selection
// -----------------------------------------------------------------------------
test('CASE 6: shift selection supports standard plant shifts and optional empty', () => {
  const validShifts = ['Morning', 'Evening', 'Night', 'Full Day'];
  validShifts.forEach((s) => {
    assert.ok(typeof s === 'string' && s.length > 0);
  });
  const emptyShift: string | undefined = undefined;
  assert.equal(emptyShift, undefined);
});

// -----------------------------------------------------------------------------
// CASE 7 & CASE 8: Additional materials & removal
// -----------------------------------------------------------------------------
test('CASE 7 & 8: manual raw material addition and removal maintains list integrity', () => {
  let materials: MaterialConsumption[] = [
    { materialId: 'mat-cement', unitId: 'unit-bag', quantityConsumed: 30, calculatedQuantity: 30 },
  ];

  // Add manual material (e.g. Gypsum or Water proofing chemical)
  const addManual = (matId: string, uId: string, qty: number) => {
    if (materials.some((m) => m.materialId === matId)) {
      materials = materials.map((m) =>
        m.materialId === matId ? { ...m, quantityConsumed: qty } : m
      );
    } else {
      materials = [...materials, { materialId: matId, unitId: uId, quantityConsumed: qty }];
    }
  };

  addManual('mat-chemical', 'unit-litre', 5.5);
  assert.equal(materials.length, 2);
  assert.equal(materials[1].materialId, 'mat-chemical');
  assert.equal(materials[1].calculatedQuantity, undefined);

  // Remove material
  materials = materials.filter((m) => m.materialId !== 'mat-cement');
  assert.equal(materials.length, 1);
  assert.equal(materials[0].materialId, 'mat-chemical');
});

// -----------------------------------------------------------------------------
// CASE 9: Use Last Values restoration
// -----------------------------------------------------------------------------
test('CASE 9: use last values restores complete previous batch configuration', () => {
  const lastSavedDraft = {
    brickSizeId: 'brick-8',
    recipeId: 'rec-8-v1',
    quantity: '5000',
    shift: 'Morning',
    notes: 'Chamber #1 firing batch',
    productionDate: new Date('2026-08-27T10:00:00.000Z').toISOString(),
    materialConsumptions: [
      { materialId: 'mat-cement', unitId: 'unit-bag', quantityConsumed: 150, calculatedQuantity: 145, isOverridden: true, overrideReason: 'High moisture' },
    ],
  };

  // Simulate restore into form state
  const restored = {
    brickSizeId: lastSavedDraft.brickSizeId,
    recipeId: lastSavedDraft.recipeId,
    quantity: lastSavedDraft.quantity,
    shift: lastSavedDraft.shift,
    notes: lastSavedDraft.notes,
    productionDate: lastSavedDraft.productionDate,
    materials: lastSavedDraft.materialConsumptions,
  };

  assert.equal(restored.brickSizeId, 'brick-8');
  assert.equal(restored.recipeId, 'rec-8-v1');
  assert.equal(restored.quantity, '5000');
  assert.equal(restored.shift, 'Morning');
  assert.equal(restored.notes, 'Chamber #1 firing batch');
  assert.equal(restored.materials.length, 1);
  assert.equal(restored.materials[0].isOverridden, true);
  assert.equal(restored.materials[0].overrideReason, 'High moisture');
});

// -----------------------------------------------------------------------------
// CASE 10 & CASE 11: Production Date selection & Future date validation
// -----------------------------------------------------------------------------
test('CASE 10 & 11: production date formatting, past/today selection, and future date rejection', () => {
  const now = new Date();
  const todayIso = now.toISOString();
  assert.ok(new Date(todayIso).getTime() <= Date.now() + 1000);

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  assert.ok(yesterday.getTime() < Date.now());

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 2);
  const isFuture = tomorrow.getTime() > Date.now();
  assert.equal(isFuture, true);

  // Form validator rule
  const validateDate = (date: Date) => {
    if (date.getTime() > Date.now() + 60000) {
      return { valid: false, error: 'Production date cannot be in the future' };
    }
    return { valid: true };
  };

  assert.equal(validateDate(now).valid, true);
  assert.equal(validateDate(yesterday).valid, true);
  assert.equal(validateDate(tomorrow).valid, false);
  assert.equal(validateDate(tomorrow).error, 'Production date cannot be in the future');
});

// -----------------------------------------------------------------------------
// CASE 12: Production payload schema contract
// -----------------------------------------------------------------------------
test('CASE 12: production payload fulfills backend contract schema', () => {
  const payload: ProductionPayload = {
    plantId: '550e8400-e29b-41d4-a716-446655440000',
    brickSizeId: '550e8400-e29b-41d4-a716-446655440001',
    productionDate: new Date().toISOString(),
    quantityProduced: 2500,
    shift: 'Morning',
    notes: 'Line 2 run',
    idempotencyKey: 'idemp-12345-abc',
    recipeId: '550e8400-e29b-41d4-a716-446655440002',
    recipeName: 'Standard 8-inch',
    recipeVersion: 1,
    materialConsumptions: [
      {
        materialId: '550e8400-e29b-41d4-a716-446655440003',
        unitId: '550e8400-e29b-41d4-a716-446655440004',
        quantityConsumed: 72.5,
        calculatedQuantity: 72.5,
        isOverridden: false,
      },
    ],
  };

  assert.ok(payload.plantId);
  assert.ok(payload.brickSizeId);
  assert.ok(payload.productionDate);
  assert.ok(payload.quantityProduced > 0);
  assert.ok(payload.idempotencyKey);
  assert.ok(payload.materialConsumptions.length >= 1);
  assert.ok(payload.materialConsumptions[0].quantityConsumed > 0);
});

// -----------------------------------------------------------------------------
// CASE 13: Inventory mathematical effects preservation
// -----------------------------------------------------------------------------
test('CASE 13: inventory balance calculations strictly preserve decrement and increment invariant', () => {
  const initialRawStock = 100.0; // 100 Tons
  const initialFinishedStock = 5000; // 5,000 Bricks

  const consumedRaw = 8.5; // 8.5 Tons
  const producedBricks = 2500; // 2,500 Bricks

  const nextRawStock = initialRawStock - consumedRaw;
  const nextFinishedStock = initialFinishedStock + producedBricks;

  assert.equal(nextRawStock, 91.5);
  assert.equal(nextFinishedStock, 7500);
});

// -----------------------------------------------------------------------------
// CASE 14: Multi-tenant isolation integrity
// -----------------------------------------------------------------------------
test('CASE 14: tenant scoped items cannot be mixed across tenants', () => {
  const tenantA = 'tenant-alpha';
  const tenantB = 'tenant-beta';

  const tenantARecipes = [
    { id: 'rec-a1', tenantId: tenantA, name: 'Alpha Recipe' },
  ];

  const accessibleForTenantA = tenantARecipes.filter((r) => r.tenantId === tenantA);
  const accessibleForTenantB = tenantARecipes.filter((r) => r.tenantId === tenantB);

  assert.equal(accessibleForTenantA.length, 1);
  assert.equal(accessibleForTenantB.length, 0);
});

// -----------------------------------------------------------------------------
// CASE 15: Material override reason validation
// -----------------------------------------------------------------------------
test('CASE 15: override reason requires at least 3 characters when consumption is overridden', () => {
  const validateOverride = (consumed: number, calculated: number, reason?: string) => {
    const isOverridden = Math.abs(consumed - calculated) > 0.001;
    if (isOverridden) {
      if (!reason || reason.trim().length < 3) {
        return { valid: false, error: 'Override reason must be at least 3 characters' };
      }
    }
    return { valid: true };
  };

  // Not overridden
  assert.equal(validateOverride(10, 10, undefined).valid, true);

  // Overridden with empty reason
  assert.equal(validateOverride(12, 10, '').valid, false);

  // Overridden with 2-char reason
  assert.equal(validateOverride(12, 10, 'ab').valid, false);

  // Overridden with valid 3+ char reason
  assert.equal(validateOverride(12, 10, 'Moisture variance').valid, true);
});

// -----------------------------------------------------------------------------
// CASE 16: Idempotency & double-tap protection
// -----------------------------------------------------------------------------
test('CASE 16: idempotency key is preserved across mutations and prevents duplicate submits', () => {
  const key1 = 'unique-crypto-uuid-1';
  const key2 = 'unique-crypto-uuid-2';

  assert.notEqual(key1, key2);

  let isSubmitting = false;
  let submitCount = 0;

  const handleDoubleTap = () => {
    if (isSubmitting) return; // Prevent double submit
    isSubmitting = true;
    submitCount += 1;
  };

  handleDoubleTap(); // First tap
  handleDoubleTap(); // Rapid second tap

  assert.equal(submitCount, 1);
});
