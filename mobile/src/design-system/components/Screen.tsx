import type { PropsWithChildren } from 'react';
import {
  RefreshControl,
  ScrollView,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing } from '../tokens';

type Props = PropsWithChildren<{
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  refreshing?: boolean;
  onRefresh?: () => void | Promise<void>;
  refreshControl?: React.ReactElement;
  edges?: readonly ('top' | 'right' | 'bottom' | 'left')[];
}>;

export function Screen({
  children,
  scroll = true,
  contentStyle,
  style,
  refreshing = false,
  onRefresh,
  refreshControl,
  edges,
}: Props) {
  const content = <View style={[styles.content, contentStyle]}>{children}</View>;

  const defaultRefreshControl = onRefresh ? (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      colors={['#0D8A58']}
      tintColor="#0D8A58"
      progressBackgroundColor="#FFFFFF"
    />
  ) : undefined;

  return (
    <SafeAreaView style={[styles.safeArea, style]} edges={edges ?? ['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[styles.scrollContent, contentStyle]}
          showsVerticalScrollIndicator={false}
          bounces={true}
          alwaysBounceVertical={true}
          overScrollMode="always"
          refreshControl={refreshControl ?? defaultRefreshControl}
        >
          {children}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8F9FA' },
  scrollView: { flex: 1, backgroundColor: '#F8F9FA' },
  scrollContent: { padding: spacing.lg, gap: spacing.lg },
  content: { flex: 1, padding: spacing.lg, gap: spacing.lg },
});

