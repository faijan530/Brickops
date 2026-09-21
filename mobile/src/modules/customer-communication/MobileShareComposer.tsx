import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

export function MobileShareComposer(props: {
  visible: boolean;
  title: string;
  initialMessage: string;
  busy?: boolean;
  statusMessage?: string | null;
  errorMessage?: string | null;
  onClose: () => void;
  onSharePdf: (message: string) => Promise<void> | void;
  onWhatsApp: (message: string) => Promise<void> | void;
}) {
  const [message, setMessage] = useState(props.initialMessage);

  useEffect(() => {
    if (props.visible) setMessage(props.initialMessage);
  }, [props.initialMessage, props.visible]);

  return (
    <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFillObject} onPress={props.onClose} accessibilityLabel="Close share dialog" />
        <View style={styles.card}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Text style={styles.title}>{props.title}</Text>
            <Text style={styles.hint}>
              Review or edit the customer-facing message. Native PDF sharing and WhatsApp text are separate device actions; BrickOps does not claim delivery status.
            </Text>
            <TextInput
              multiline
              value={message}
              onChangeText={setMessage}
              editable={!props.busy}
              style={styles.input}
              textAlignVertical="top"
              maxLength={1500}
              accessibilityLabel="Customer share message"
            />
            {props.errorMessage ? <Text style={styles.error}>{props.errorMessage}</Text> : null}
            {props.statusMessage ? <Text style={styles.status}>{props.statusMessage}</Text> : null}
            <View style={styles.actions}>
              <Pressable disabled={props.busy} style={styles.secondaryButton} onPress={props.onClose}>
                <Text style={styles.secondaryText}>Close</Text>
              </Pressable>
              <Pressable
                disabled={props.busy || !message.trim()}
                style={[styles.whatsAppButton, (props.busy || !message.trim()) && styles.disabled]}
                onPress={() => void props.onWhatsApp(message.trim())}
              >
                <Text style={styles.whatsAppText}>WhatsApp message</Text>
              </Pressable>
              <Pressable
                disabled={props.busy}
                style={[styles.primaryButton, props.busy && styles.disabled]}
                onPress={() => void props.onSharePdf(message.trim())}
              >
                {props.busy ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={styles.primaryText}>Share PDF</Text>}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 18,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
  },
  card: {
    width: '100%',
    maxWidth: 620,
    maxHeight: '86%',
    alignSelf: 'center',
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  content: { padding: 18, gap: 12 },
  title: { fontSize: 18, fontWeight: '900', color: '#07152F' },
  hint: { fontSize: 12.5, lineHeight: 18, color: '#64748B' },
  input: {
    minHeight: 170,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    lineHeight: 20,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  error: { color: '#B91C1C', fontSize: 12.5, fontWeight: '600' },
  status: { color: '#0D8A58', fontSize: 12.5, fontWeight: '600' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 },
  secondaryButton: {
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  secondaryText: { color: '#475569', fontWeight: '800', fontSize: 12.5 },
  whatsAppButton: {
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
  },
  whatsAppText: { color: '#15803D', fontWeight: '800', fontSize: 12.5 },
  primaryButton: {
    minHeight: 42,
    minWidth: 104,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#0D8A58',
  },
  primaryText: { color: '#FFFFFF', fontWeight: '900', fontSize: 12.5 },
  disabled: { opacity: 0.55 },
});