import { THEME } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

export type AppAlertType = 'error' | 'success' | 'info' | 'warning';

interface AppAlertModalProps {
  visible: boolean;
  type?: AppAlertType;
  title: string;
  message: string;
  confirmText?: string;
  onClose: () => void;
}

const ALERT_CONFIG: Record<
  AppAlertType,
  { icon: keyof typeof Ionicons.glyphMap; color: string; bg: string }
> = {
  error: { icon: 'alert-circle', color: THEME.danger, bg: THEME.dangerSoft },
  success: { icon: 'checkmark-circle', color: THEME.success, bg: '#DCFCE7' },
  warning: { icon: 'warning', color: THEME.accent, bg: THEME.accentSoft },
  info: { icon: 'information-circle', color: THEME.primary, bg: THEME.primarySoft },
};

export function AppAlertModal({
  visible,
  type = 'info',
  title,
  message,
  confirmText = 'Đã hiểu',
  onClose,
}: AppAlertModalProps) {
  const cfg = ALERT_CONFIG[type];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <View style={[styles.iconCircle, { backgroundColor: cfg.bg }]}>
            <Ionicons name={cfg.icon} size={32} color={cfg.color} />
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <Pressable
            style={({ pressed }) => [
              styles.button,
              pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
            ]}
            onPress={onClose}
          >
            <Text style={styles.buttonText}>{confirmText}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(35, 23, 29, 0.42)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: THEME.surface,
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.16,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  message: {
    fontSize: 14,
    lineHeight: 21,
    color: THEME.textMuted,
    textAlign: 'center',
    marginBottom: 22,
  },
  button: {
    backgroundColor: THEME.primary,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 999,
    minWidth: 140,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});