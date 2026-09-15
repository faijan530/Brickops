import type { ProfitabilityConfidence } from './api';

export type PlantHealth = 'HEALTHY' | 'NEEDS_ATTENTION' | 'CRITICAL' | 'INACTIVE';

export function canUseOwnerControl(roleName?: string | null) {
  return roleName === 'Owner';
}

export function resolvePlantHealth(input: {
  status?: string | null;
  alertCount: number;
  criticalAlertCount: number;
  hasResponsible: boolean;
}): PlantHealth {
  if (input.status === 'INACTIVE') return 'INACTIVE';
  if (input.criticalAlertCount > 0) return 'CRITICAL';
  if (input.alertCount > 0 || !input.hasResponsible) return 'NEEDS_ATTENTION';
  return 'HEALTHY';
}

export function healthLabel(value: PlantHealth) {
  if (value === 'CRITICAL') return 'Critical';
  if (value === 'NEEDS_ATTENTION') return 'Needs attention';
  if (value === 'INACTIVE') return 'Inactive';
  return 'Healthy';
}

export function confidenceLabel(value: ProfitabilityConfidence) {
  if (value === 'HIGH') return 'High confidence';
  if (value === 'PARTIAL') return 'Partial costing';
  return 'Low confidence';
}

export function profitabilityMethodologyNote() {
  return 'Management estimate only. GST is excluded from revenue and purchases are shown separately instead of being deducted as COGS. Finished-brick material COGS is estimated from recorded production cost snapshots, and confidence also reflects whether the underlying inventory valuation was trusted. Direct material resale uses sale-time cost snapshots.';
}

export function labourDuplicationWarning() {
  return 'If the same labour wages are also entered manually as an Expense, do not count them twice when reviewing profitability.';
}
