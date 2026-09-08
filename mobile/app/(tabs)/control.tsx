import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { OwnerControlScreen } from '@/modules/monitoring/OwnerControlScreen';
import { canUseOwnerControl } from '@/modules/monitoring/model';

export default function OwnerControlRoute() {
  const user = useAuthAccessStore((state) => state.user);
  const isOwner = canUseOwnerControl(user?.role.name);
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <OwnerControlScreen />
      {isOwner ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add plant"
          onPress={() => router.push('/add-plant')}
          style={({ pressed }) => [
            styles.addButton,
            { bottom: insets.bottom + 72 },
            pressed && styles.addButtonPressed,
          ]}
        >
          <Plus size={18} color="#FFFFFF" />
          <Text style={styles.addButtonText}>Add Plant</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  addButton: {
    position: 'absolute',
    right: 18,
    zIndex: 20,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 24,
    paddingHorizontal: 18,
    backgroundColor: '#E9500E',
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  addButtonPressed: { opacity: 0.86 },
  addButtonText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});
