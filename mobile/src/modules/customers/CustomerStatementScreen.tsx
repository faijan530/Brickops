import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import {
  ShimmerProvider,
  SkeletonBox,
} from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCheck,
  IconOpenBook,
  IconShieldAlert,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import {
  formatCurrencyINR,
  formatDate,
  type SupportedLocale,
} from '@/core/i18n';
import { customerCommunicationApi } from '@/modules/customer-communication/api';
import { MobileShareComposer } from '@/modules/customer-communication/MobileShareComposer';
import {
  buildStatementShareMessage,
  openWhatsAppMessage,
  shareAuthenticatedPdf,
} from '@/modules/customer-communication/share';
import { customersApi } from './api';

export function CustomerStatementScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;

  const query = useQuery({
    queryKey: ['customers', 'statement', id],
    queryFn: () => customersApi.statement(id!),
    enabled: Boolean(id),
  });

  const [sharing, setSharing] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareMessage, setShareMessage] = useState('');
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);

  const data = query.data;

  const prepareShare = async () => {
    if (!id || !data) return;
    setSharing(true);
    setMsg(null);
    setShareStatus(null);
    setShareError(null);
    try {
      const tenant = await customerCommunicationApi.tenant();
      setShareMessage(buildStatementShareMessage({
        businessName: tenant.businessName,
        customerName: data.customer.name,
        outstanding: data.summary?.currentOutstanding ?? Math.max(0, data.statement.closingBalance),
      }));
      setShareOpen(true);
    } catch (error: any) {
      setMsg({
        text: error?.userMessage ?? error?.message ?? 'Unable to prepare statement sharing.',
        type: 'error',
      });
    } finally {
      setSharing(false);
    }
  };

  const recordShare = async () => {
    if (!id) return;
    await customerCommunicationApi.recordShareStarted('STATEMENT', id).catch(() => undefined);
  };

  const sharePdf = async (_editedMessage: string) => {
    if (!id || !data) return;
    setSharing(true);
    setShareError(null);
    setShareStatus(null);
    try {
      const status = await shareAuthenticatedPdf({
        path: `/customer-statements/${id}/pdf`,
        fileName: `customer-statement-${data.customer.name}.pdf`,
        title: t('customers.statement', { defaultValue: 'Customer Statement' }),
      });
      setShareStatus(status);
      setMsg({ text: status, type: 'success' });
      await recordShare();
    } catch (error: any) {
      const text = error?.userMessage ?? error?.message ?? 'Unable to download/share statement PDF.';
      setShareError(text);
      setMsg({ text, type: 'error' });
    } finally {
      setSharing(false);
    }
  };

  const shareWhatsApp = async (editedMessage: string) => {
    if (!data) return;
    setSharing(true);
    setShareError(null);
    setShareStatus(null);
    try {
      const status = await openWhatsAppMessage({
        message: editedMessage,
        mobile: data.customer.mobile,
        title: t('customers.statement', { defaultValue: 'Customer Statement' }),
      });
      setShareStatus(status);
      setMsg({ text: status, type: 'success' });
      await recordShare();
    } catch (error: any) {
      const text = error?.userMessage ?? error?.message ?? 'Unable to open WhatsApp sharing.';
      setShareError(text);
      setMsg({ text, type: 'error' });
    } finally {
      setSharing(false);
    }
  };

  const rows = data?.ledger?.rows ?? [];

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={t('customers.statement', { defaultValue: 'Customer Statement' })}
          subtitle={data?.customer?.name ? `${data.customer.name} · Transaction Ledger` : 'Account statement & transaction history'}
          illustration={<PeopleHeaderIllustration width={120} height={96} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <ScrollView
          style={s.scrollView}
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {query.isLoading ? (
            <ShimmerProvider>
              <View style={s.skeletonStack}>
                <SkeletonBox width="100%" height={110} borderRadius={18} />
                <SkeletonBox width="100%" height={48} borderRadius={14} />
                <SkeletonBox width="100%" height={240} borderRadius={18} />
              </View>
            </ShimmerProvider>
          ) : query.isError || !data ? (
            <View style={s.errorCard}>
              <View style={s.errorIconCircle}>
                <IconShieldAlert size={28} color="#DC2626" />
              </View>
              <Text style={s.errorTitle}>Could not load statement</Text>
              <Text style={s.errorDesc}>
                {t('customers.loadFailed', { defaultValue: 'Statement could not be loaded. Check connection.' })}
              </Text>
              <PressableMotion
                scaleOnPress={0.96}
                style={s.retryBtn}
                onPress={() => void query.refetch()}
              >
                <Text style={s.retryBtnText}>Retry</Text>
              </PressableMotion>
            </View>
          ) : (
            <>
              {/* 2. Customer Summary Card */}
              <MotionView delay={30} duration={240} translateY={4}>
                <View style={s.summaryCard}>
                  <View style={s.customerHeaderRow}>
                    <View style={s.customerAvatarCircle}>
                      <Text style={s.customerAvatarText}>
                        {data.customer.name ? data.customer.name.slice(0, 2).toUpperCase() : 'CU'}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.customerName} numberOfLines={1}>
                        {data.customer.name}
                      </Text>
                      <Text style={s.customerDistrict}>
                        {data.customer.mobile ? `📞 ${data.customer.mobile}` : 'Account Ledger'}
                        {data.customer.district ? ` · ${data.customer.district}` : ''}
                      </Text>
                    </View>
                  </View>

                  {/* 2-Column Balance Stats Grid */}
                  <View style={s.statsGrid}>
                    <View style={s.statItem}>
                      <Text style={s.statLabel}>
                        {t('customers.openingBalance', { defaultValue: 'OPENING BALANCE' })}
                      </Text>
                      <Text style={s.statValue}>
                        {formatCurrencyINR(data.statement.openingBalance, locale)}
                      </Text>
                    </View>

                    <View style={s.statDivider} />

                    <View style={s.statItem}>
                      <Text style={s.statLabel}>
                        {t('customers.closingBalance', { defaultValue: 'CLOSING BALANCE' })}
                      </Text>
                      <Text
                        style={[
                          s.statValue,
                          data.statement.closingBalance > 0
                            ? { color: '#DC2626' }
                            : { color: '#0D8A58' },
                        ]}
                      >
                        {formatCurrencyINR(data.statement.closingBalance, locale)}
                      </Text>
                    </View>
                  </View>
                </View>
              </MotionView>

              <MotionView delay={45} duration={220} translateY={3}>
                <View style={s.periodNote}>
                  <Text style={s.periodNoteTitle}>Statement period</Text>
                  <Text style={s.periodNoteValue}>All time</Text>
                </View>
              </MotionView>

              {/* 3. Export PDF Action Button */}
              <MotionView delay={50} duration={240} translateY={4}>
                <PressableMotion
                  scaleOnPress={0.97}
                  style={[s.exportBtn, sharing && s.exportBtnDisabled]}
                  onPress={() => void prepareShare()}
                  disabled={sharing}
                >
                  {sharing ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <IconOpenBook size={18} color="#FFFFFF" />
                      <Text style={s.exportBtnText}>
                        {t('customers.shareStatement', { defaultValue: 'Share Statement' })}
                      </Text>
                    </>
                  )}
                </PressableMotion>
              </MotionView>

              {/* Feedback Banner */}
              {msg && (
                <View
                  style={[
                    s.msgBanner,
                    msg.type === 'error' ? s.msgBannerError : s.msgBannerSuccess,
                  ]}
                >
                  {msg.type === 'error' ? (
                    <IconShieldAlert size={16} color="#DC2626" />
                  ) : (
                    <IconCheck size={16} color="#0D8A58" />
                  )}
                  <Text
                    style={[
                      s.msgBannerText,
                      msg.type === 'error' ? s.msgTextError : s.msgTextSuccess,
                    ]}
                  >
                    {msg.text}
                  </Text>
                </View>
              )}

              {/* 4. Ledger Breakdown List */}
              <MotionView delay={70} duration={240} translateY={4}>
                <View style={s.ledgerSection}>
                  <View style={s.ledgerSectionHeader}>
                    <Text style={s.ledgerSectionTitle}>
                      {t('customers.ledger', { defaultValue: 'Ledger Entries' })}
                    </Text>
                    <View style={s.entriesCountPill}>
                      <Text style={s.entriesCountText}>{rows.length} entries</Text>
                    </View>
                  </View>

                  {rows.length === 0 ? (
                    <View style={s.emptyLedgerCard}>
                      <Text style={s.emptyLedgerText}>No transactions recorded in this ledger</Text>
                    </View>
                  ) : (
                    <View style={s.ledgerList}>
                      {rows.map((r) => {
                        const debit = Number(r.debit) || 0;
                        const credit = Number(r.credit) || 0;
                        const balance = Number(r.balanceAfter) || 0;

                        return (
                          <View key={r.id} style={s.ledgerCard}>
                            <View style={s.ledgerCardTop}>
                              <View style={s.entryTypeBadge}>
                                <Text style={s.entryTypeBadgeText}>{r.entryType}</Text>
                              </View>
                              <Text style={s.balanceAfterText}>
                                Bal: {formatCurrencyINR(balance, locale)}
                              </Text>
                            </View>

                            <View style={s.ledgerAmountRow}>
                              <Text style={s.ledgerDate}>
                                {formatDate(r.createdAt, locale)}
                              </Text>
                              <View style={s.amountPillsRow}>
                                {debit > 0 && (
                                  <Text style={s.debitAmount}>
                                    +{formatCurrencyINR(debit, locale)}
                                  </Text>
                                )}
                                {credit > 0 && (
                                  <Text style={s.creditAmount}>
                                    -{formatCurrencyINR(credit, locale)}
                                  </Text>
                                )}
                              </View>
                            </View>

                            {r.notes ? (
                              <Text style={s.ledgerNotes} numberOfLines={2}>
                                💬 {r.notes}
                              </Text>
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              </MotionView>
            </>
          )}
        </ScrollView>
      </Screen>

      <MobileShareComposer
        visible={shareOpen}
        title="Share customer statement"
        initialMessage={shareMessage}
        busy={sharing}
        statusMessage={shareStatus}
        errorMessage={shareError}
        onClose={() => {
          setShareOpen(false);
          setShareStatus(null);
          setShareError(null);
        }}
        onSharePdf={sharePdf}
        onWhatsApp={shareWhatsApp}
      />
    </View>
  );
}

const s = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#C8EAD9',
  },
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 40,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
    gap: 14,
  },

  /* Skeleton Stack */
  skeletonStack: {
    gap: 12,
  },

  /* Summary Card */
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.035,
    shadowRadius: 12,
    elevation: 2,
    gap: 14,
  },
  customerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  customerAvatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerAvatarText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0D8A58',
  },
  customerName: {
    color: '#07152F',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  customerDistrict: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '500',
  },

  /* Stats Grid */
  statsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  statItem: {
    flex: 1,
  },
  statLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
    marginBottom: 3,
  },
  statValue: {
    color: '#07152F',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 12,
  },

  periodNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  periodNoteTitle: {
    color: '#64748B',
    fontSize: 11.5,
    fontWeight: '700',
  },
  periodNoteValue: {
    color: '#0F172A',
    fontSize: 11.5,
    fontWeight: '800',
  },

  /* Export Button */
  exportBtn: {
    backgroundColor: '#0D8A58',
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  exportBtnDisabled: {
    opacity: 0.6,
  },
  exportBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },

  /* Ledger Section */
  ledgerSection: {
    gap: 10,
  },
  ledgerSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  ledgerSectionTitle: {
    color: '#07152F',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  entriesCountPill: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  entriesCountText: {
    color: '#64748B',
    fontSize: 11.5,
    fontWeight: '700',
  },
  ledgerList: {
    gap: 8,
  },
  ledgerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    padding: 12,
    gap: 8,
  },
  ledgerCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  entryTypeBadge: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  entryTypeBadgeText: {
    color: '#334155',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  balanceAfterText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
  },
  ledgerAmountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ledgerDate: {
    color: '#94A3B8',
    fontSize: 11.5,
  },
  amountPillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  debitAmount: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '900',
  },
  creditAmount: {
    color: '#0D8A58',
    fontSize: 14,
    fontWeight: '900',
  },
  ledgerNotes: {
    color: '#64748B',
    fontSize: 11.5,
    marginTop: 2,
  },
  emptyLedgerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyLedgerText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },

  /* Messages */
  msgBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 8,
  },
  msgBannerError: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  msgBannerSuccess: {
    backgroundColor: '#E8F8F0',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  msgBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
  },
  msgTextError: {
    color: '#B91C1C',
  },
  msgTextSuccess: {
    color: '#065F46',
  },

  /* Error State */
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  errorTitle: {
    color: '#991B1B',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
  },
  errorDesc: {
    color: '#B91C1C',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 16,
  },
  retryBtn: {
    backgroundColor: '#DC2626',
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 10,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
