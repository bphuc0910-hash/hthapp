import { AppAlertModal, type AppAlertType } from '@/components/AppAlertModal';
import ChangePasswordModal from '@/components/ChangePasswordModal';
import { SakuraBackdrop } from '@/components/SakuraBackdrop';
import { THEME } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type AuthMode = 'login' | 'register';

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const { session, signOut } = useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [changePasswordVisible, setChangePasswordVisible] = useState(false);

  const [alertState, setAlertState] = useState<{
    visible: boolean;
    type: AppAlertType;
    title: string;
    message: string;
  }>({ visible: false, type: 'info', title: '', message: '' });

  const showAlert = (type: AppAlertType, title: string, message: string) => {
    setAlertState({ visible: true, type, title, message });
  };

  const handleAuthSubmit = async () => {
    if (!supabase) {
      showAlert('error', 'Lỗi cấu hình', 'Chưa cấu hình kết nối Supabase.');
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      showAlert('warning', 'Thiếu thông tin', 'Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }

    try {
      setLoading(true);
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          const msg = String(error.message || '').toLowerCase();
          if (
            msg.includes('invalid login credentials') ||
            msg.includes('invalid_credentials')
          ) {
            showAlert(
              'error',
              'Đăng nhập thất bại',
              'Tài khoản và mật khẩu không chính xác vui lòng kiểm tra lại.'
            );
          } else {
            showAlert('error', 'Không thể đăng nhập', error.message);
          }
        }
      } else {
        const { error } = await supabase.auth.signUp({ email: cleanEmail, password });
        if (error) {
          showAlert('error', 'Đăng ký thất bại', error.message);
          return;
        }
        showAlert('success', 'Đăng ký thành công', 'Hãy kiểm tra email xác nhận nếu có.');
        setMode('login');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!supabase) return;
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      showAlert('warning', 'Nhập email trước', 'Vui lòng nhập email đặt lại mật khẩu.');
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);
      if (error) showAlert('error', 'Thất bại', error.message);
      else showAlert('success', 'Đã gửi email', 'Vui lòng kiểm tra hộp thư.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOut();
      showAlert('info', 'Đã đăng xuất', 'Hẹn gặp lại bạn ở lần tiếp theo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.flex}>
      <SakuraBackdrop />
      <ScrollView
        style={styles.container}
        contentContainerStyle={{
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 36,
          paddingHorizontal: 20,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandHeader}>
          <Image
            source={require('../../../assets/images/app-icon-foreground.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.brandName}>HTH</Text>
          <Text style={styles.brandDesc}>
            Đăng nhập để lưu quán yêu thích, đánh giá và đóng góp địa chỉ mới.
          </Text>
        </View>

        {session ? (
          <View style={styles.card}>
            <View style={styles.avatarCircle}>
              <Ionicons name="person" size={32} color={THEME.primary} />
            </View>
            <Text style={styles.profileEmail}>{session.user.email}</Text>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => setChangePasswordVisible(true)}
            >
              <Ionicons name="key-outline" size={18} color={THEME.primary} />
              <Text style={styles.secondaryBtnText}>Đổi mật khẩu</Text>
            </Pressable>
            <Pressable style={styles.logoutBtn} onPress={handleSignOut}>
              <Ionicons name="log-out-outline" size={18} color={THEME.danger} />
              <Text style={styles.logoutBtnText}>Đăng xuất</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.segmentWrap}>
              <Pressable
                style={[styles.segmentBtn, mode === 'login' && styles.segmentBtnActive]}
                onPress={() => setMode('login')}
              >
                <Text style={[styles.segmentText, mode === 'login' && styles.segmentTextActive]}>
                  Đăng nhập
                </Text>
              </Pressable>
              <Pressable
                style={[styles.segmentBtn, mode === 'register' && styles.segmentBtnActive]}
                onPress={() => setMode('register')}
              >
                <Text style={[styles.segmentText, mode === 'register' && styles.segmentTextActive]}>
                  Đăng ký
                </Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Email</Text>
            <View style={styles.inputBox}>
              <Ionicons name="mail-outline" size={18} color={THEME.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="nhapemail@gmail.com"
                placeholderTextColor={THEME.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <Text style={styles.label}>Mật khẩu</Text>
            <View style={styles.inputBox}>
              <Ionicons name="lock-closed-outline" size={18} color={THEME.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="Nhập mật khẩu"
                placeholderTextColor={THEME.textMuted}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                value={password}
                onChangeText={setPassword}
              />
              <Pressable onPress={() => setShowPassword((prev) => !prev)}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={THEME.textMuted}
                />
              </Pressable>
            </View>

            {mode === 'login' && (
              <Pressable style={styles.forgotWrap} onPress={handleForgotPassword}>
                <Text style={styles.forgotText}>Quên mật khẩu?</Text>
              </Pressable>
            )}

            <Pressable style={styles.submitBtn} onPress={handleAuthSubmit} disabled={loading}>
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>
                  {mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
                </Text>
              )}
            </Pressable>
          </View>
        )}
      </ScrollView>

      <ChangePasswordModal
        visible={changePasswordVisible}
        userEmail={session?.user?.email}
        onClose={() => setChangePasswordVisible(false)}
      />
      <AppAlertModal
        visible={alertState.visible}
        type={alertState.type}
        title={alertState.title}
        message={alertState.message}
        onClose={() => setAlertState((prev) => ({ ...prev, visible: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: THEME.bg },
  container: { flex: 1 },
  brandHeader: { alignItems: 'center', marginBottom: 20 },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: '#FFF7E2',
    padding: 6,
    marginBottom: 10,
  },
  brandName: { fontSize: 24, fontWeight: '900', color: THEME.primary },
  brandDesc: { fontSize: 13, lineHeight: 19, color: THEME.textMuted, textAlign: 'center', marginTop: 6 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 999,
    padding: 4,
    marginBottom: 14,
  },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 999, alignItems: 'center' },
  segmentBtnActive: { backgroundColor: THEME.primary },
  segmentText: { fontSize: 14, fontWeight: '700', color: THEME.textMuted },
  segmentTextActive: { color: '#FFFFFF' },
  label: { fontSize: 13, fontWeight: '700', color: THEME.text, marginTop: 10, marginBottom: 6 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  input: { flex: 1, fontSize: 14, color: THEME.text },
  forgotWrap: { alignSelf: 'flex-end', marginTop: 10 },
  forgotText: { fontSize: 13, fontWeight: '700', color: THEME.primary },
  submitBtn: {
    marginTop: 18,
    backgroundColor: THEME.primary,
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: 'center',
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  avatarCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  profileEmail: { fontSize: 16, fontWeight: '800', color: THEME.text, textAlign: 'center', marginBottom: 20 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 999,
    backgroundColor: THEME.primarySoft,
    borderWidth: 1,
    borderColor: THEME.primary,
    marginBottom: 10,
  },
  secondaryBtnText: { color: THEME.primary, fontSize: 14, fontWeight: '700' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 999,
    backgroundColor: THEME.dangerSoft,
  },
  logoutBtnText: { color: THEME.danger, fontSize: 14, fontWeight: '700' },
});