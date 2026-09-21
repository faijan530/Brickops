import { useEffect } from 'react';
import { router, usePathname } from 'expo-router';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { shouldForcePlantReselectionNavigation } from '@/core/plant/session-plant';

export function PlantReselectionGate() {
  const pathname = usePathname();
  const required = useAuthAccessStore((state) => state.plantReselectionRequired);
  const mode = useAuthAccessStore((state) => state.mode);

  useEffect(() => {
    if (!shouldForcePlantReselectionNavigation(required, mode === 'OPERATIONAL', pathname)) return;
    router.replace('/plant-context');
  }, [required, mode, pathname]);

  return null;
}
