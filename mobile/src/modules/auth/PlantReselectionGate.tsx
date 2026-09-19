import { useEffect } from 'react';
import { router, usePathname } from 'expo-router';
import { useAuthAccessStore } from '@/core/auth/access-state';

export function PlantReselectionGate() {
  const pathname = usePathname();
  const required = useAuthAccessStore((state) => state.plantReselectionRequired);
  const mode = useAuthAccessStore((state) => state.mode);

  useEffect(() => {
    if (!required || mode !== 'OPERATIONAL') return;
    if (pathname === '/plant-context') return;
    router.replace('/plant-context');
  }, [required, mode, pathname]);

  return null;
}
