import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Settings2 } from 'lucide-react-native';
import { InvoicesScreen } from '@/modules/sales/InvoicesScreen';
import { useAuthAccessStore } from '@/core/auth/access-state';

export default function Route() {
  const roleName = useAuthAccessStore((s) => s.user?.role?.name);
  const canManage = roleName === 'Owner' || roleName === 'Manager';

  return (
    <View style={styles.root}>
      <InvoicesScreen />
      {canManage ? (
        <Pressable
          style={styles.profileAction}
          onPress={() => router.push('/sales/invoice-profile')}
          accessibilityRole="button"
          accessibilityLabel="Business and Invoice Profile"
        >
          <Settings2 size={16} color="#FFFFFF" strokeWidth={2.4} />
          <Text style={styles.profileActionText}>Invoice Profile</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  profileAction: {
    position: 'absolute',
    right: 16,
    bottom: 24,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: '#0D8A58',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 5,
  },
  profileActionText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
