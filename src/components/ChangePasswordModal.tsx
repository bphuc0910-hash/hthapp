import { AppAlertModal } from '@/components/AppAlertModal';
import { THEME } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface ChangePasswordModalProps {
  visible: boolean;
  userEmail?: string;
  onClose: () => void;
}

const NETWORK_ERROR_KEYWORDS = [
  'unknownhostexception',
  'unable to resolve host',
  'no address associated with hostname',
  'fetch failed',
  'network request failed',
  'failed to fetch',
  'network error',
  'authretryablefetcherror',
  'econnreset',
  'etimedout',
  'timed out',
  'timeout',
  'socket',
];

function extractErrorInfo(err: unknown): { message?: string; name?: string } {
  if (err instanceof Error) {
    return { message: err.message, name: err.name };
  }
  if (err && typeof err === 'object') {
    const record = err as { message?: unknown; name?: unknown };
    return {
      message: typeof record.message === 'string' ? record.message : undefined,
      name: typeof record.name === 'string' ? record.name : undefined,
    };
  }
  return {};
}

function isNetworkErrorMessage(raw?: string | null, errorName?: string | null): boolean {
  const combined = `${errorName ?? ''} ${raw ?? ''}`.toLowerCase();
  return NETWORK_ERROR_KEYWORDS.some((kw) => combined.includes(kw));
}

function getFriendlyErrorMessage(
  raw?: string | null,
  fallback = 'Không thể đổi mật khẩu. Vui lòng thử lại sau.',
  errorName?: string | null
): string {
  if (isNetworkErrorMessage(raw, errorName)) {
    return 'Không có kết nối mạng. Vui lòng kiểm tra Wi-Fi hoặc 4G rồi thử lại nhé.';
  }
  if (!raw) return fallback;
  return raw;
}

export default function ChangePasswordModal({
  visible,
  userEmail,
  onClose,
}: ChangePasswordModalProps) {
  const insets = useSafeAreaInsets();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successAlertVisible, setSuccessAlertVisible] = useState(false);

  const resetAndClose = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setErrorMsg('');
    onClose();
  };

  const handleSubmit = async () => {
    setErrorMsg('');

    if (!supabase) {
      setErrorMsg('Chưa cấu hình kết nối Supabase.');
      return;
    }
    if (userEmail && !currentPassword) {
      setErrorMsg('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg('Mật khẩu mới cần tối thiểu 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu nhập lại không khớp.');
      return;
    }
    if (currentPassword && newPassword === currentPassword) {
      setErrorMsg('Mật khẩu mới phải khác mật khẩu hiện tại.');
      return;
    }

    Keyboard.dismiss();
    setLoading(true);
    try {
      if (userEmail) {
        const { error: verifyError } = await supabase.auth.signInWithPassword({
          email: userEmail,
          password: currentPassword,
        });
        if (verifyError) {
          if (isNetworkErrorMessage(verifyError.message, verifyError.name)) {
            setErrorMsg(
              'Không có kết nối mạng. Vui lòng kiểm tra Wi-Fi hoặc 4G rồi thử lại nhé.'
            );
          } else {
            setErrorMsg('Mật khẩu hiện tại không chính xác.');
          }
          return;
        }
      }

      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        setErrorMsg(
          getFriendlyErrorMessage(
            error.message,
            'Không thể đổi mật khẩu. Vui lòng thử lại.',
            error.name
          )
        );
        return;
      }

      resetAndClose();
      setSuccessAlertVisible(true);
    } catch (err: unknown) {
      const info = extractErrorInfo(err);
      setErrorMsg(
        getFriendlyErrorMessage(
          info.message,
          'Có lỗi kết nối. Vui lòng thử lại sau.',
          info.name
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={resetAndClose}
      >
        <KeyboardAvoidingView
          style={[
            styles.overlay,
            { paddingBottom: Math.max(insets.bottom, 20) },
          ]}
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}
        >
          <View style={styles.sheet}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.header}>
                <View style={styles.titleRow}>
                  <View style={styles.iconBadge}>
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={20}
                      color={THEME.primary}
                    />
                  </View>
                  <Text style={styles.title}>Đổi mật khẩu</Text>
                </View>
                <TouchableOpacity onPress={resetAndClose} hitSlop={10}>
                  <Ionicons name="close" size={24} color={THEME.textMuted} />
                </TouchableOpacity>
              </View>

              {userEmail ? (
                <View style={styles.field}>
                  <Text style={styles.label}>Mật khẩu hiện tại</Text>
                  <View style={styles.inputBox}>
                    <Ionicons
                      name="lock-closed-outline"
                      size={18}
                      color={THEME.textMuted}
                    />
                    <TextInput
                      style={styles.input}
                      placeholder="Nhập mật khẩu đang dùng"
                      placeholderTextColor="#9A9086"
                      secureTextEntry={!showCurrent}
                      value={currentPassword}
                      onChangeText={setCurrentPassword}
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      onPress={() => setShowCurrent((v) => !v)}
                      hitSlop={8}
                    >
                      <Ionicons
                        name={showCurrent ? 'eye-off-outline' : 'eye-outline'}
                        size={19}
                        color={THEME.textMuted}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}

              <View style={styles.field}>
                <Text style={styles.label}>Mật khẩu mới</Text>
                <View style={styles.inputBox}>
                  <Ionicons
                    name="key-outline"
                    size={18}
                    color={THEME.textMuted}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Tối thiểu 6 ký tự"
                    placeholderTextColor="#9A9086"
                    secureTextEntry={!showNew}
                    value={newPassword}
                    onChangeText={setNewPassword}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity
                    onPress={() => setShowNew((v) => !v)}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={showNew ? 'eye-off-outline' : 'eye-outline'}
                      size={19}
                      color={THEME.textMuted}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Nhập lại mật khẩu mới</Text>
                <View style={styles.inputBox}>
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={18}
                    color={THEME.textMuted}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Xác nhận mật khẩu mới"
                    placeholderTextColor="#9A9086"
                    secureTextEntry={!showConfirm}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity
                    onPress={() => setShowConfirm((v) => !v)}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                      size={19}
                      color={THEME.textMuted}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {errorMsg ? (
                <View style={styles.errorBox}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={16}
                    color={THEME.danger}
                  />
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              <View style={styles.actions}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={resetAndClose}
                  disabled={loading}
                >
                  <Text style={styles.cancelText}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveBtn, loading && { opacity: 0.7 }]}
                  onPress={handleSubmit}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.saveText}>Cập nhật</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <AppAlertModal
        visible={successAlertVisible}
        type="success"
        title="Thành công"
        message="Mật khẩu tài khoản HTH đã được cập nhật."
        onClose={() => setSuccessAlertVisible(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(31, 26, 23, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  sheet: {
    maxHeight: '90%',
    backgroundColor: THEME.surface,
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: '800', color: THEME.text },
  field: { marginBottom: 14 },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.text,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.surfaceAlt,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: THEME.text,
    includeFontPadding: false,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.dangerSoft,
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  errorText: { flex: 1, fontSize: 13, color: THEME.danger, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.surface,
  },
  cancelText: { fontSize: 15, fontWeight: '700', color: THEME.textMuted },
  saveBtn: {
    flex: 1.4,
    height: 48,
    borderRadius: 14,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
});