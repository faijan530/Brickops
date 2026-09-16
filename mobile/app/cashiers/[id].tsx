import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { CashierDetailScreen } from '@/modules/cashier/CashierDetailScreen';
import { cashierApi } from '@/modules/cashier/api';

export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useAuthAccessStore((s) => s.user);
  const role = user?.role?.name;
  const canAddFunds = role === 'Owner' || role === 'Manager';
  const cashiersQuery = useQuery({
    queryKey: ['cashiers'],
    queryFn: () => cashierApi.list(),
  });
  const cashier = cashiersQuery.data?.find((item) => item.id === id);

  return (
    <View style={styles.container}>
      <CashierDetailScreen />
      {canAddFunds && cashier?.isActive ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add funds to cashier"
          style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
          onPress={() =>
            router.push({
              pathname: '/cashiers/[id]/add-funds',
              params: { id: id! },
            })
          }
        >
          <Plus size={18} color="#FFFFFF" strokeWidth={2.6} />
          <Text style={styles.fabText}>Add Funds</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 22,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 24,
    backgroundColor: '#0D8A58',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 6,
  },
  fabPressed: { opacity: 0.88, transform: [{ scale: 0.98 }] },
  fabText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
});
