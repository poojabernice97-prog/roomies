import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Chip, ErrorText, Field } from '@/components/ui';
import { theme } from '@/constants/theme';
import { REPORT_REASONS, type ReportReason } from '@/lib/options';

export function SafetySheet({
  visible,
  name,
  onClose,
  onReport,
  onBlock,
}: {
  visible: boolean;
  name: string;
  onClose: () => void;
  onReport: (reason: ReportReason, details: string) => Promise<void>;
  onBlock: () => Promise<void>;
}) {
  const [reason, setReason] = useState<ReportReason>('safety');
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitReport() {
    setBusy(true);
    setError(null);
    try {
      await onReport(reason, details.trim());
      setDetails('');
      onClose();
    } catch (reportError) {
      setError(reportError instanceof Error ? reportError.message : 'Could not send the report.');
    } finally {
      setBusy(false);
    }
  }

  async function submitBlock() {
    setBusy(true);
    setError(null);
    try {
      await onBlock();
      onClose();
    } catch (blockError) {
      setError(blockError instanceof Error ? blockError.message : 'Could not block this person.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal animationType="slide" transparent visible={visible} onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <Text style={styles.title}>Safety</Text>
          <Text style={styles.copy}>
            Report {name} if something feels off. Blocking hides both of you from each other.
          </Text>
          <View style={styles.chips}>
            {REPORT_REASONS.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={reason === option.value}
                onPress={() => setReason(option.value)}
              />
            ))}
          </View>
          <Field
            label="Details"
            value={details}
            onChangeText={setDetails}
            multiline
            placeholder="Optional context for the report."
          />
          <ErrorText>{error}</ErrorText>
          <Button label="Send report" onPress={() => void submitReport()} loading={busy} />
          <Button
            label={`Block ${name}`}
            variant="danger"
            onPress={() => void submitBlock()}
            disabled={busy}
          />
          <Button label="Close" variant="ghost" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: 'rgba(28, 25, 23, 0.45)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: theme.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    gap: 12,
    padding: 20,
    paddingBottom: 32,
  },
  title: {
    color: theme.ink,
    fontSize: 24,
    fontWeight: '700',
  },
  copy: {
    color: theme.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
