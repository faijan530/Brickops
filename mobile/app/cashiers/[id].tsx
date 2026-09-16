import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { CashierDetailScreen } from '@/modules/cashier/CashierDetailScreen';
import { cashierApi } from '@/modules/cashier/api';

export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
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
      <View style={styles.detailContainer}>
        <CashierDetailScreen />
      </View>
      {canAddFunds && cashier?.isActive ? (
        <View style={[styles.actionBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add funds to cashier"
            style={({ pressed }) => [styles.addFundsButton, pressed && styles.addFundsButtonPressed]}
            onPress={() =>
              router.push({
                pathname: '/cashiers/[id]/add-funds',
                params: { id: id! },
              })
            }
          >
            <Plus size={18} color="#FFFFFF" strokeWidth={2.6} />
            <Text style={styles.addFundsText}>Add Funds</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  detailContainer: { flex: 1 },
  actionBar: {
    paddingTop: 10,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  addFundsButton: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#0D8A58',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 5,
    elevation: 3,
  },
  addFundsButtonPressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  addFundsText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});
