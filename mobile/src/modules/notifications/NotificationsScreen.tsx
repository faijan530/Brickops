import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, CircleAlert } from 'lucide-react-native';
import { PressableMotion } from '@/design-system/motion/BrickMotion';
import { notificationsApi, type MobileNotification } from './api';
import { isSafeMobileNotificationPath } from './push-policy';

function when(value: string) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function NotificationsScreen() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<'all' | 'unread'>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['notifications', status], queryFn: () => notificationsApi.list(status) });

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const result = await query.refetch();
      setActionError(result.error ? 'Unable to refresh notifications.' : null);
    } finally {
      setRefreshing(false);
    }
  }, [query]);

  const markAll = async () => {
    try {
      await notificationsApi.markAllRead();
      setActionError(null);
      await qc.invalidateQueries({ queryKey: ['notifications'] });
    } catch {
      setActionError('Unable to mark notifications as read.');
    }
  };

  const open = async (item: MobileNotification) => {
    const destination = isSafeMobileNotificationPath(item.mobilePath) ? item.mobilePath : null;
    try {
      if (!item.readAt) await notificationsApi.markRead(item.id);
      setActionError(null);
      await qc.invalidateQueries({ queryKey: ['notifications'] });
    } catch {
      setActionError('Unable to update this notification.');
    } finally {
      if (destination) router.push(destination as never);
    }
  };

  const rows = query.data?.rows ?? [];
  const unread = query.data?.unreadCount ?? 0;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}><Bell size={24} color="#0F172A" /><Text style={styles.title}>Notifications</Text></View>
        <Text style={styles.subtitle}>Important activity relevant to your role and plant.</Text>
      </View>

      <View style={styles.toolbar}>
        <View style={styles.tabs}>
          <PressableMotion style={[styles.tab, status === 'all' && styles.tabActive]} onPress={() => setStatus('all')}><Text style={[styles.tabText, status === 'all' && styles.tabTextActive]}>All</Text></PressableMotion>
          <PressableMotion style={[styles.tab, status === 'unread' && styles.tabActive]} onPress={() => setStatus('unread')}><Text style={[styles.tabText, status === 'unread' && styles.tabTextActive]}>Unread {unread ? `(${unread})` : ''}</Text></PressableMotion>
        </View>
        {unread > 0 ? <PressableMotion style={styles.markAll} onPress={markAll}><CheckCheck size={16} color="#FFFFFF" /><Text style={styles.markAllText}>Read all</Text></PressableMotion> : null}
      </View>

      {query.isError || actionError ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{actionError ?? 'Unable to load notifications.'}</Text>
          <PressableMotion style={styles.retryButton} onPress={() => void refresh()}>
            <Text style={styles.retryText}>Retry</Text>
          </PressableMotion>
        </View>
      ) : null}

      {query.isLoading ? <Text style={styles.empty}>Loading notifications…</Text> : query.isError && !query.data ? null : rows.length === 0 ? (
        <View style={styles.emptyCard}><Bell size={32} color="#94A3B8" /><Text style={styles.emptyTitle}>{status === 'unread' ? 'No unread notifications' : 'No notifications yet'}</Text><Text style={styles.emptyText}>Routine save confirmations stay transient. Important activity appears here.</Text></View>
      ) : rows.map((item) => (
        <PressableMotion key={item.id} style={[styles.card, !item.readAt && styles.cardUnread]} onPress={() => void open(item)}>
          <View style={[styles.icon, item.priority === 'URGENT' ? styles.iconUrgent : item.priority === 'HIGH' ? styles.iconHigh : styles.iconNormal]}>
            {item.priority === 'HIGH' || item.priority === 'URGENT' ? <CircleAlert size={19} color={item.priority === 'URGENT' ? '#B91C1C' : '#B45309'} /> : <Bell size={18} color="#475569" />}
          </View>
          <View style={styles.body}>
            <View style={styles.cardTitleRow}><Text style={[styles.cardTitle, !item.readAt && styles.cardTitleUnread]}>{item.title}</Text>{!item.readAt ? <View style={styles.unreadDot} /> : null}</View>
            <Text style={styles.message}>{item.message}</Text>
            <View style={styles.metaRow}><Text style={styles.category}>{item.category}</Text><Text style={styles.time}>{when(item.createdAt)}</Text></View>
          </View>
        </PressableMotion>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 96, gap: 12 },
  header: { paddingVertical: 8, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: '#0F172A', fontSize: 24, fontWeight: '800' },
  subtitle: { color: '#64748B', fontSize: 13 },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  tabs: { flexDirection: 'row', backgroundColor: '#E2E8F0', borderRadius: 12, padding: 3 },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 9 },
  tabActive: { backgroundColor: '#FFFFFF' },
  tabText: { color: '#64748B', fontSize: 13, fontWeight: '700' },
  tabTextActive: { color: '#C2410C' },
  markAll: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: '#0F172A', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 9 },
  markAllText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  card: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  cardUnread: { backgroundColor: '#FFF7ED', borderColor: '#FED7AA' },
  icon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  iconNormal: { backgroundColor: '#F1F5F9' },
  iconHigh: { backgroundColor: '#FFFBEB' },
  iconUrgent: { backgroundColor: '#FEF2F2' },
  body: { flex: 1, gap: 4 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  cardTitle: { flex: 1, color: '#334155', fontSize: 14, fontWeight: '600' },
  cardTitleUnread: { color: '#0F172A', fontWeight: '800' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#C2410C' },
  message: { color: '#64748B', fontSize: 13, lineHeight: 18 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 3 },
  category: { color: '#64748B', fontSize: 10, fontWeight: '700' },
  time: { color: '#94A3B8', fontSize: 10 },
  emptyCard: { minHeight: 220, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24, borderRadius: 18, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  emptyTitle: { color: '#334155', fontSize: 16, fontWeight: '700' },
  emptyText: { maxWidth: 280, textAlign: 'center', color: '#64748B', fontSize: 13, lineHeight: 18 },
  empty: { color: '#64748B', padding: 24, textAlign: 'center' },
  errorCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 14, borderWidth: 1, borderColor: '#FECACA', backgroundColor: '#FEF2F2', padding: 12 },
  errorText: { flex: 1, color: '#B91C1C', fontSize: 12.5, fontWeight: '700' },
  retryButton: { borderRadius: 9, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#FCA5A5', paddingHorizontal: 10, paddingVertical: 7 },
  retryText: { color: '#B91C1C', fontSize: 12, fontWeight: '800' }
});
