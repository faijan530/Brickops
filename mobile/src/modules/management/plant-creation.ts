import type { CreatePlantPayload } from './api';

export type PlantCreationDraft = CreatePlantPayload & { mobile?: string };

export function normalizeAndValidatePlantCreation(input: PlantCreationDraft):
  | { ok: true; payload: CreatePlantPayload }
  | { ok: false; message: string } {
  const name = input.name.trim();
  const address = input.address.trim();
  const state = input.state.trim();
  const district = input.district.trim();
  const mobile = input.mobile?.trim() ?? '';

  if (name.length < 2 || name.length > 120) {
    return { ok: false, message: 'Plant name must be between 2 and 120 characters.' };
  }
  if (address.length < 5 || address.length > 200) {
    return { ok: false, message: 'Plant address must be between 5 and 200 characters.' };
  }
  if (state.length < 2 || state.length > 80 || district.length < 2 || district.length > 80) {
    return { ok: false, message: 'Please enter a valid state and district.' };
  }
  if (mobile && !/^[6-9]\d{9}$/.test(mobile)) {
    return { ok: false, message: 'Enter a valid 10-digit Indian mobile number.' };
  }

  return {
    ok: true,
    payload: {
      name,
      address,
      state,
      district,
      ...(mobile ? { mobile } : {}),
    },
  };
}
