import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Laptop, RefreshCw, ShieldCheck, Smartphone } from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickLoadingSpinner } from '@/design-system/components/BrickLoadingSpinner';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { authApi, type OwnSession } from './api';

export function SessionsScreen() {
  const qc = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: authApi.listSessions,
  });

  const revoke = useMutation({
    mutationFn: (sessionId: string) => authApi.revokeSession(sessionId),
    onSuccess: async () => {
      setFeedback('Session signed out successfully.');
      await qc.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
    onError: () => setFeedback('Could not sign out that session. Refresh and try again.'),
  });

  const revokeOthers = useMutation({
    mutationFn: authApi.revokeOtherSessions,
    onSuccess: async (result) => {
      setFeedback(
        result.revokedCount > 0
          ? `${result.revokedCount} other session${result.revokedCount === 1 ? '' : 's'} signed out.`
          : 'No other active sessions were found.'
      );
      await qc.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
    onError: () => setFeedback('Could not sign out other sessions. Try again.'),
  });

  const rows = useMemo(() => query.data ?? [], [query.data]);
  const otherActiveCount = rows.filter((row) => row.status === 'ACTIVE' && !row.currentSession).length;
  const busy = revoke.isPending || revokeOthers.isPending;

  return (
    <Screen
      style={styles.safe}
      contentStyle={styles.content}
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
    >
      <BrickScreenHeader
        title="Sessions & devices"
        subtitle="Review where your BrickOps account is signed in and remove access you no longer need."
        showBack
        delay={0}
      />

      <View style={styles.body}>
        <MotionView delay={20} duration={220} translateY={6}>
          <View style={styles.securityCard}>
            <View style={styles.securityIcon}><ShieldCheck size={22} color="#047857" /></View>
            <View style={styles.securityText}>
              <Text style={styles.securityTitle}>Your account sessions</Text>
              <Text style={styles.securityBody}>
                Signing out another device revokes that server session immediately. Your current phone stays signed in.
              </Text>
            </View>
          </View>
        </MotionView>

        {feedback ? (
          <View style={styles.feedback}>
            <CheckCircle2 size={16} color="#047857" />
            <Text style={styles.feedbackText}>{feedback}</Text>
          </View>
        ) : null}

        {query.isError ? (
          <View style={styles.errorCard}>
            <AlertCircle size={18} color="#BE123C" />
            <Text style={styles.errorText}>Sessions could not be loaded.</Text>
            <PressableMotion onPress={() => void query.refetch()} style={styles.retryButton} scaleOnPress={0.97}>
              <RefreshCw size={14} color="#334155" />
              <Text style={styles.retryText}>Retry</Text>
            </PressableMotion>
          </View>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>SIGNED-IN DEVICES</Text>
          {otherActiveCount > 0 ? (
            <PressableMotion
              onPress={() => void revokeOthers.mutate()}
              disabled={busy}
              scaleOnPress={0.97}
              style={styles.revokeOthersButton}
            >
              <Text style={styles.revokeOthersText}>Sign out others</Text>
            </PressableMotion>
          ) : null}
        </View>

        {query.isLoading ? (
          <View style={styles.loadingCard}>
            <BrickLoadingSpinner />
            <Text style={styles.loadingText}>Loading sessions…</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {rows.map((session) => (
              <SessionCard
                key={session.id}
                session={session}
                disabled={busy}
                onRevoke={() => revoke.mutate(session.id)}
              />
            ))}
            {!query.isError && rows.length === 0 ? (
              <View style={styles.emptyCard}>
                <Laptop size={28} color="#64748B" />
                <Text style={styles.emptyTitle}>No sessions found</Text>
                <Text style={styles.emptyBody}>Refresh once. If this continues, sign out and sign in again.</Text>
              </View>
            ) : null}
          </View>
        )}
      </View>
    </Screen>
  );
}

function SessionCard({
  session,
  disabled,
  onRevoke,
}: {
  session: OwnSession;
  disabled: boolean;
  onRevoke: () => void;
}) {
  const active = session.status === 'ACTIVE';
  const device = session.deviceSummary || 'Unknown device';
  const DeviceIcon = /android|iphone|ipad/i.test(device) ? Smartphone : Laptop;

  return (
    <View style={[styles.sessionCard, session.currentSession && styles.currentCard]}>
      <View style={styles.sessionTop}>
        <View style={[styles.deviceIcon, session.currentSession && styles.currentIcon]}>
          <DeviceIcon size={20} color={session.currentSession ? '#047857' : '#475569'} />
        </View>
        <View style={styles.sessionText}>
          <View style={styles.titleRow}>
            <Text style={styles.deviceName}>{device}</Text>
            {session.currentSession ? <Text style={styles.currentBadge}>This phone</Text> : null}
          </View>
          <Text style={styles.meta}>
            {session.activePlant?.name ? `Plant: ${session.activePlant.name} · ` : ''}
            {active ? 'Active' : session.status}
          </Text>
          <Text style={styles.meta}>Last updated {formatDate(session.updatedAt)}</Text>
        </View>
      </View>

      {!session.currentSession && active ? (
        <PressableMotion
          onPress={onRevoke}
          disabled={disabled}
          scaleOnPress={0.97}
          style={styles.signOutButton}
        >
          <Text style={styles.signOutText}>Sign out this device</Text>
        </PressableMotion>
      ) : null}
    </View>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'recently';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const styles = StyleSheet.create({
  safe: { backgroundColor: '#C8EAD9' },
  content: { padding: 0, backgroundColor: '#F8FAFC', paddingBottom: 80 },
  body: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 30, gap: 14 },
  securityCard: {
    flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: '#ECFDF5',
    borderWidth: 1, borderColor: '#A7F3D0', borderRadius: 18, padding: 15,
  },
  securityIcon: {
    width: 42, height: 42, borderRadius: 13, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
  },
  securityText: { flex: 1 },
  securityTitle: { color: '#064E3B', fontSize: 15, fontWeight: '800' },
  securityBody: { color: '#065F46', fontSize: 12, lineHeight: 18, marginTop: 3 },
  feedback: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: 1,
    borderColor: '#A7F3D0', backgroundColor: '#FFFFFF', padding: 12, borderRadius: 14,
  },
  feedbackText: { flex: 1, color: '#065F46', fontSize: 12, fontWeight: '600' },
  errorCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFF1F2',
    borderColor: '#FECDD3', borderWidth: 1, borderRadius: 14, padding: 12,
  },
  errorText: { flex: 1, color: '#9F1239', fontSize: 12, fontWeight: '600' },
  retryButton: {
    flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7,
  },
  retryText: { color: '#334155', fontSize: 11, fontWeight: '800' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  sectionTitle: { color: '#64748B', fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  revokeOthersButton: { backgroundColor: '#0F172A', borderRadius: 10, paddingHorizontal: 11, paddingVertical: 8 },
  revokeOthersText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  loadingCard: {
    minHeight: 130, alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 18,
  },
  loadingText: { color: '#64748B', fontSize: 12 },
  list: { gap: 10 },
  sessionCard: {
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0',
    borderRadius: 18, padding: 14, gap: 12,
  },
  currentCard: { borderColor: '#A7F3D0', backgroundColor: '#F7FEFA' },
  sessionTop: { flexDirection: 'row', gap: 11, alignItems: 'flex-start' },
  deviceIcon: {
    width: 42, height: 42, borderRadius: 13, backgroundColor: '#F1F5F9',
    alignItems: 'center', justifyContent: 'center',
  },
  currentIcon: { backgroundColor: '#D1FAE5' },
  sessionText: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7 },
  deviceName: { color: '#0F172A', fontSize: 14, fontWeight: '800' },
  currentBadge: {
    color: '#047857', backgroundColor: '#D1FAE5', borderRadius: 999,
    paddingHorizontal: 8, paddingVertical: 3, fontSize: 10, fontWeight: '800',
  },
  meta: { color: '#64748B', fontSize: 11, lineHeight: 17, marginTop: 2 },
  signOutButton: {
    minHeight: 40, borderWidth: 1, borderColor: '#FECDD3', backgroundColor: '#FFF1F2',
    borderRadius: 12, alignItems: 'center', justifyContent: 'center',
  },
  signOutText: { color: '#BE123C', fontSize: 12, fontWeight: '800' },
  emptyCard: {
    alignItems: 'center', gap: 7, backgroundColor: '#FFFFFF', borderWidth: 1,
    borderColor: '#E2E8F0', borderRadius: 18, padding: 24,
  },
  emptyTitle: { color: '#0F172A', fontSize: 15, fontWeight: '800' },
  emptyBody: { color: '#64748B', fontSize: 12, lineHeight: 18, textAlign: 'center' },
});
