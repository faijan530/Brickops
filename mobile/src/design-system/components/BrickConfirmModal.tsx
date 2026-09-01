import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertTriangle,
  ArrowRightLeft,
  Banknote,
  CheckCircle2,
  Info,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { PressableMotion } from '@/design-system/motion/BrickMotion';

export type BrickConfirmModalVariant =
  | 'primary'
  | 'cash'
  | 'transfer'
  | 'danger'
  | 'warning'
  | 'info'
  | 'success';

export interface BrickConfirmModalRow {
  label: string;
  value: string;
  icon?: React.ReactNode | undefined;
  color?: string | undefined;
}

export interface BrickConfirmModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  subtitle?: string | undefined;
  message?: string | undefined;
  variant?: BrickConfirmModalVariant | undefined;
  icon?: React.ReactNode | undefined;
  confirmText?: string | undefined;
  confirmIcon?: React.ReactNode | undefined;
  cancelText?: string | undefined;
  loading?: boolean | undefined;
  cancelable?: boolean | undefined;

  // Highlight Summary Box
  highlightAmount?: string | number | undefined;
  highlightAmountPrefix?: string | undefined;
  highlightLabel?: string | undefined;
  highlightBadge?: string | undefined;
  highlightRows?: BrickConfirmModalRow[] | undefined;

  // Security / Safety / Notice Banner
  noticeText?: string | undefined;
  noticeType?: 'info' | 'security' | 'warning' | undefined;

  children?: React.ReactNode | undefined;
}

export function BrickConfirmModal({
  visible,
  onClose,
  onConfirm,
  title,
  subtitle,
  message,
  variant = 'primary',
  icon,
  confirmText = 'Confirm',
  confirmIcon,
  cancelText = 'Cancel',
  loading = false,
  cancelable = true,
  highlightAmount,
  highlightAmountPrefix,
  highlightLabel,
  highlightBadge,
  highlightRows,
  noticeText,
  noticeType = 'info',
  children,
}: BrickConfirmModalProps) {
  if (!visible) return null;

  const getVariantStyles = () => {
    switch (variant) {
      case 'danger':
        return {
          iconBg: '#FFF1F2',
          iconBorder: '#FECDD3',
          iconColor: '#E11D48',
          confirmBg: '#E11D48',
          confirmColor: '#FFFFFF',
          noticeBg: '#FFF1F2',
          noticeBorder: '#FFE4E6',
          noticeColor: '#9F1239',
          defaultIcon: <AlertTriangle size={22} color="#E11D48" strokeWidth={2.2} />,
        };
      case 'warning':
        return {
          iconBg: '#FFFBEB',
          iconBorder: '#FDE68A',
          iconColor: '#D97706',
          confirmBg: '#D97706',
          confirmColor: '#FFFFFF',
          noticeBg: '#FFFBEB',
          noticeBorder: '#FEF3C7',
          noticeColor: '#92400E',
          defaultIcon: <AlertTriangle size={22} color="#D97706" strokeWidth={2.2} />,
        };
      case 'info':
        return {
          iconBg: '#F0F9FF',
          iconBorder: '#BAE6FD',
          iconColor: '#0284C7',
          confirmBg: '#0284C7',
          confirmColor: '#FFFFFF',
          noticeBg: '#F0F9FF',
          noticeBorder: '#E0F2FE',
          noticeColor: '#0369A1',
          defaultIcon: <Info size={22} color="#0284C7" strokeWidth={2.2} />,
        };
      case 'cash':
      case 'transfer':
        return {
          iconBg: '#ECFDF5',
          iconBorder: '#A7F3D0',
          iconColor: '#0D8A58',
          confirmBg: '#0D8A58',
          confirmColor: '#FFFFFF',
          noticeBg: '#F0FDF4',
          noticeBorder: '#DCFCE7',
          noticeColor: '#15803D',
          defaultIcon: <Banknote size={22} color="#0D8A58" strokeWidth={2.2} />,
        };
      case 'success':
        return {
          iconBg: '#ECFDF5',
          iconBorder: '#A7F3D0',
          iconColor: '#0D8A58',
          confirmBg: '#0D8A58',
          confirmColor: '#FFFFFF',
          noticeBg: '#F0FDF4',
          noticeBorder: '#DCFCE7',
          noticeColor: '#15803D',
          defaultIcon: <CheckCircle2 size={22} color="#0D8A58" strokeWidth={2.2} />,
        };
      case 'primary':
      default:
        return {
          iconBg: '#ECFDF5',
          iconBorder: '#A7F3D0',
          iconColor: '#0D8A58',
          confirmBg: '#0D8A58',
          confirmColor: '#FFFFFF',
          noticeBg: '#F0FDF4',
          noticeBorder: '#DCFCE7',
          noticeColor: '#15803D',
          defaultIcon: <ArrowRightLeft size={22} color="#0D8A58" strokeWidth={2.2} />,
        };
    }
  };

  const vStyles = getVariantStyles();

  const handleBackdropPress = () => {
    if (cancelable && !loading) {
      onClose();
    }
  };

  const handleConfirmPress = () => {
    if (!loading) {
      void onConfirm();
    }
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={handleBackdropPress}
      statusBarTranslucent
    >
      <Pressable style={styles.backdrop} onPress={handleBackdropPress}>
        <Pressable
          style={styles.modalCard}
          onPress={(e) => e.stopPropagation()}
          accessibilityRole="alert"
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.iconTile,
                  {
                    backgroundColor: vStyles.iconBg,
                    borderColor: vStyles.iconBorder,
                  },
                ]}
              >
                {icon ?? vStyles.defaultIcon}
              </View>
              <View style={styles.headerTextCol}>
                <Text style={styles.title} numberOfLines={1}>
                  {title}
                </Text>
                {subtitle ? (
                  <Text style={styles.subtitle} numberOfLines={1}>
                    {subtitle}
                  </Text>
                ) : null}
              </View>
            </View>

            {cancelable ? (
              <Pressable
                style={styles.closeBtn}
                onPress={onClose}
                disabled={loading}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Close dialog"
              >
                <X size={16} color="#64748B" strokeWidth={2.2} />
              </Pressable>
            ) : null}
          </View>

          {/* Prompt Message */}
          {message ? <Text style={styles.messageText}>{message}</Text> : null}

          {/* Highlight Summary Card */}
          {highlightAmount !== undefined || (highlightRows && highlightRows.length > 0) ? (
            <View style={styles.highlightCard}>
              {/* Highlight Top Row */}
              {highlightLabel || highlightBadge ? (
                <View style={styles.highlightTopRow}>
                  {highlightLabel ? (
                    <Text style={styles.highlightLabel}>{highlightLabel}</Text>
                  ) : null}
                  {highlightBadge ? (
                    <View style={styles.highlightBadge}>
                      <Text style={styles.highlightBadgeText} numberOfLines={1}>
                        {highlightBadge}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* Amount Display */}
              {highlightAmount !== undefined ? (
                <View style={styles.amountBox}>
                  <Text style={[styles.amountValue, { color: vStyles.iconColor }]}>
                    {highlightAmountPrefix ?? ''}
                    {highlightAmount}
                  </Text>
                </View>
              ) : null}

              {/* Detail Rows */}
              {highlightRows && highlightRows.length > 0 ? (
                <View style={styles.rowsList}>
                  {highlightRows.map((row, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.detailRow,
                        idx > 0 && styles.detailRowBorder,
                      ]}
                    >
                      <View style={styles.rowLabelGroup}>
                        {row.icon ? (
                          <View style={styles.rowIconWrapper}>{row.icon}</View>
                        ) : null}
                        <Text style={styles.rowLabelText}>{row.label}</Text>
                      </View>
                      <Text
                        style={[
                          styles.rowValueText,
                          row.color ? { color: row.color } : null,
                        ]}
                        numberOfLines={1}
                        ellipsizeMode="middle"
                      >
                        {row.value}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Custom Children */}
          {children}

          {/* Notice Banner */}
          {noticeText ? (
            <View
              style={[
                styles.noticeBanner,
                {
                  backgroundColor: vStyles.noticeBg,
                  borderColor: vStyles.noticeBorder,
                },
              ]}
            >
              <View style={styles.noticeIconBox}>
                {noticeType === 'security' ? (
                  <ShieldCheck size={16} color={vStyles.noticeColor} strokeWidth={2.2} />
                ) : noticeType === 'warning' ? (
                  <ShieldAlert size={16} color={vStyles.noticeColor} strokeWidth={2.2} />
                ) : (
                  <Info size={16} color={vStyles.noticeColor} strokeWidth={2.2} />
                )}
              </View>
              <Text
                style={[styles.noticeText, { color: vStyles.noticeColor }]}
              >
                {noticeText}
              </Text>
            </View>
          ) : null}

          {/* Action Buttons */}
          <View style={styles.actionsRow}>
            {cancelable ? (
              <PressableMotion
                scaleOnPress={0.97}
                style={[styles.cancelBtn, loading && styles.btnDisabled]}
                onPress={onClose}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel={cancelText}
              >
                <Text style={styles.cancelBtnText}>{cancelText}</Text>
              </PressableMotion>
            ) : null}

            <PressableMotion
              scaleOnPress={0.97}
              style={[
                styles.confirmBtn,
                { backgroundColor: vStyles.confirmBg },
                loading && styles.btnDisabled,
              ]}
              onPress={handleConfirmPress}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel={confirmText}
            >
              {loading ? (
                <ActivityIndicator color={vStyles.confirmColor} size="small" />
              ) : (
                <View style={styles.confirmBtnContent}>
                  {confirmIcon}
                  <Text
                    style={[
                      styles.confirmBtnText,
                      { color: vStyles.confirmColor },
                    ]}
                  >
                    {confirmText}
                  </Text>
                </View>
              )}
            </PressableMotion>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },

  /* Header */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 8,
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
  },
  title: {
    fontSize: 17.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Message */
  messageText: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
    marginBottom: 14,
    fontWeight: '500',
  },

  /* Highlight Summary Card */
  highlightCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 14,
  },
  highlightTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  highlightLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  highlightBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  highlightBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
  },
  amountBox: {
    marginVertical: 4,
  },
  amountValue: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },

  /* Rows */
  rowsList: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
    gap: 12,
  },
  detailRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: 2,
    paddingTop: 7,
  },
  rowLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
    maxWidth: '45%',
  },
  rowIconWrapper: {
    opacity: 0.75,
  },
  rowLabelText: {
    fontSize: 12.5,
    color: '#64748B',
    fontWeight: '600',
  },
  rowValueText: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '700',
    flex: 1,
    textAlign: 'right',
  },

  /* Notice Banner */
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    marginBottom: 16,
  },
  noticeIconBox: {
    marginTop: 1,
  },
  noticeText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
    flex: 1,
  },

  /* Action Buttons */
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  confirmBtn: {
    flex: 1.4,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  confirmBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  confirmBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  btnDisabled: {
    opacity: 0.6,
  },
});
