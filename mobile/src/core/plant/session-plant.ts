export type CanonicalSessionPlant = {
  activePlantId: string | null;
  plantReselectionRequired: boolean;
};

export function requiresExplicitPlantReselection(
  session: CanonicalSessionPlant,
  allowedPlantIds: readonly string[]
): boolean {
  return session.plantReselectionRequired
    || Boolean(session.activePlantId && !allowedPlantIds.includes(session.activePlantId));
}


export function shouldForcePlantReselectionNavigation(
  required: boolean,
  operational: boolean,
  pathname: string
): boolean {
  return required && operational && pathname !== '/plant-context';
}
