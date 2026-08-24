import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { IconCalendar, IconChevronLeft, IconChevronRight } from './BrickIcons';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

interface BrickDatePickerModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string | undefined;
  selectedDate?: string | undefined; // YYYY-MM-DD
  onSelectDate: (dateStr: string) => void;
  minDate?: string | undefined; // YYYY-MM-DD
  maxDate?: string | undefined; // YYYY-MM-DD
}

function formatDateString(year: number, month: number, day: number): string {
  const y = year.toString();
  const m = (month + 1).toString().padStart(2, '0');
  const d = day.toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateString(dateStr?: string): { year: number; month: number; day: number } | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  return { year: y, month: m - 1, day: d };
}

function BrickDatePickerContent({
  onClose,
  title,
  selectedDate,
  onSelectDate,
  minDate,
  maxDate,
}: Omit<BrickDatePickerModalProps, 'visible'>) {
  const now = useMemo(() => new Date(), []);
  const todayStr = useMemo(
    () => formatDateString(now.getFullYear(), now.getMonth(), now.getDate()),
    [now]
  );

  const parsedInitial = useMemo(() => parseDateString(selectedDate), [selectedDate]);

  const [viewYear, setViewYear] = useState(parsedInitial ? parsedInitial.year : now.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsedInitial ? parsedInitial.month : now.getMonth());
  const [tempDate, setTempDate] = useState<string>(selectedDate ?? todayStr);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();

  const handleSelectDay = (day: number) => {
    const formatted = formatDateString(viewYear, viewMonth, day);
    setTempDate(formatted);
    onSelectDate(formatted);
    onClose();
  };

  const handleSelectToday = () => {
    setTempDate(todayStr);
    onSelectDate(todayStr);
    onClose();
  };

  const calendarDays = useMemo(() => {
    const days: { day: number; dateStr: string; disabled: boolean }[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = formatDateString(viewYear, viewMonth, d);
      const isBeforeMin = minDate ? dateStr < minDate : false;
      const isAfterMax = maxDate ? dateStr > maxDate : false;
      days.push({
        day: d,
        dateStr,
        disabled: isBeforeMin || isAfterMax,
      });
    }
    return days;
  }, [viewYear, viewMonth, daysInMonth, minDate, maxDate]);

  return (
    <Pressable style={styles.backdrop} onPress={onClose}>
      <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <View style={styles.calendarIconBox}>
              <IconCalendar size={16} color="#0D8A58" />
            </View>
            <Text style={styles.headerTitle}>{title ?? 'Select Date'}</Text>
          </View>
          <Pressable style={styles.closeButton} onPress={onClose} hitSlop={10}>
            <Text style={styles.closeButtonText}>✕</Text>
          </Pressable>
        </View>

        {/* Month / Year Navigator */}
        <View style={styles.monthNavRow}>
          <Pressable style={styles.navButton} onPress={prevMonth} hitSlop={8}>
            <IconChevronLeft size={16} color="#0F172A" />
          </Pressable>

          <Text style={styles.monthYearTitle}>
            {MONTH_NAMES[viewMonth]} {viewYear}
          </Text>

          <Pressable style={styles.navButton} onPress={nextMonth} hitSlop={8}>
            <IconChevronRight size={16} color="#0F172A" />
          </Pressable>
        </View>

        {/* Weekdays Header */}
        <View style={styles.weekdaysRow}>
          {WEEKDAY_NAMES.map((name) => (
            <View key={name} style={styles.weekdayCell}>
              <Text style={styles.weekdayText}>{name}</Text>
            </View>
          ))}
        </View>

        {/* Days Grid */}
        <View style={styles.daysGrid}>
          {/* Blank offset cells for first day of week */}
          {Array.from({ length: firstDayOfWeek }).map((_, index) => (
            <View key={`empty-${index}`} style={styles.dayCell} />
          ))}

          {/* Actual day cells */}
          {calendarDays.map(({ day, dateStr, disabled }) => {
            const isSelected = tempDate === dateStr;
            const isToday = todayStr === dateStr;

            return (
              <View key={dateStr} style={styles.dayCell}>
                <Pressable
                  disabled={disabled}
                  style={[
                    styles.dayButton,
                    isToday && !isSelected && styles.todayButton,
                    isSelected && styles.selectedDayButton,
                    disabled && styles.disabledDayButton,
                  ]}
                  onPress={() => handleSelectDay(day)}
                >
                  <Text
                    style={[
                      styles.dayText,
                      isToday && !isSelected && styles.todayText,
                      isSelected && styles.selectedDayText,
                      disabled && styles.disabledDayText,
                    ]}
                  >
                    {day}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>

        {/* Action Footer */}
        <View style={styles.footerRow}>
          <Pressable style={styles.todayQuickButton} onPress={handleSelectToday}>
            <Text style={styles.todayQuickText}>Today</Text>
          </Pressable>

          <View style={styles.footerActionButtons}>
            <Pressable style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </Pressable>
            {tempDate ? (
              <Pressable
                style={styles.doneButton}
                onPress={() => {
                  onSelectDate(tempDate);
                  onClose();
                }}
              >
                <Text style={styles.doneButtonText}>Done</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Pressable>
    </Pressable>
  );
}

export function BrickDatePickerModal({
  visible,
  onClose,
  title = 'Select Date',
  selectedDate,
  onSelectDate,
  minDate,
  maxDate,
}: BrickDatePickerModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {visible ? (
        <BrickDatePickerContent
          key={selectedDate ?? 'none'}
          onClose={onClose}
          title={title}
          selectedDate={selectedDate}
          onSelectDate={onSelectDate}
          minDate={minDate}
          maxDate={maxDate}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  calendarIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: '#0F172A',
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  closeButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '700',
  },
  monthNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  navButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthYearTitle: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  weekdaysRow: {
    flexDirection: 'row',
    marginTop: 8,
    marginBottom: 4,
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  weekdayText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 4,
  },
  dayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  dayButton: {
    width: '100%',
    height: '100%',
    maxWidth: 38,
    maxHeight: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    color: '#0F172A',
    fontSize: 13.5,
    fontWeight: '600',
  },
  todayButton: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: '#0D8A58',
  },
  todayText: {
    color: '#0D8A58',
    fontWeight: '800',
  },
  selectedDayButton: {
    backgroundColor: '#0D8A58',
  },
  selectedDayText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  disabledDayButton: {
    opacity: 0.25,
  },
  disabledDayText: {
    color: '#94A3B8',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  todayQuickButton: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  todayQuickText: {
    color: '#0D8A58',
    fontSize: 12.5,
    fontWeight: '700',
  },
  footerActionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cancelButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  cancelButtonText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '600',
  },
  doneButton: {
    backgroundColor: '#0D8A58',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  doneButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
