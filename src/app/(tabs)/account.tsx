import { AppAlertModal, type AppAlertType } from '@/components/AppAlertModal';
import ChangePasswordModal from '@/components/ChangePasswordModal';
import { SakuraBackdrop } from '@/components/SakuraBackdrop';
import { SAKURA_UI, THEME } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type AuthMode = 'login' | 'register';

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

function getFriendlyErrorMessage(
  raw?: string | null,
  fallback = 'Đã xảy ra lỗi. Vui lòng thử lại sau.',
  errorName?: string | null
): string {
  const combined = `${errorName ?? ''} ${raw ?? ''}`.toLowerCase();
  if (NETWORK_ERROR_KEYWORDS.some((kw) => combined.includes(kw))) {
    return 'Không có kết nối mạng. Vui lòng kiểm tra Wi-Fi hoặc 4G rồi thử lại nhé.';
  }
  if (!raw) return fallback;
  return raw;
}

export default function AccountScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, signOut } = useAuth();

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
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

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvt, () => setKeyboardOpen(true));
    const hideSub = Keyboard.addListener(hideEvt, () => setKeyboardOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, []);

  const handleFocusInput = () => {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 180);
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

    Keyboard.dismiss();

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
            showAlert(
              'error',
              'Không thể đăng nhập',
              getFriendlyErrorMessage(
                error.message,
                'Không thể đăng nhập. Vui lòng thử lại sau.',
                error.name
              )
            );
          }
          return;
        }
        router.replace('/(tabs)');
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
        });
        if (error) {
          showAlert(
            'error',
            'Đăng ký thất bại',
            getFriendlyErrorMessage(
              error.message,
              'Đăng ký thất bại. Vui lòng thử lại sau.',
              error.name
            )
          );
          return;
        }
        if (data.session) {
          router.replace('/(tabs)');
          return;
        }
        showAlert('success', 'Đăng ký thành công', 'Hãy kiểm tra email xác nhận nếu có.');
        setMode('login');
      }
    } catch (err: unknown) {
      const info = extractErrorInfo(err);
      showAlert(
        'error',
        mode === 'login' ? 'Không thể đăng nhập' : 'Đăng ký thất bại',
        getFriendlyErrorMessage(info.message, undefined, info.name)
      );
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!supabase) {
      showAlert('error', 'Lỗi cấu hình', 'Chưa cấu hình kết nối Supabase.');
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      showAlert('warning', 'Nhập email trước', 'Vui lòng nhập email đặt lại mật khẩu.');
      return;
    }

    Keyboard.dismiss();
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);
      if (error) {
        showAlert(
          'error',
          'Thất bại',
          getFriendlyErrorMessage(
            error.message,
            'Không gửi được email đặt lại mật khẩu. Vui lòng thử lại sau.',
            error.name
          )
        );
      } else {
        showAlert('success', 'Đã gửi email', 'Vui lòng kiểm tra hộp thư.');
      }
    } catch (err: unknown) {
      const info = extractErrorInfo(err);
      showAlert(
        'error',
        'Thất bại',
        getFriendlyErrorMessage(
          info.message,
          'Không gửi được email đặt lại mật khẩu. Vui lòng thử lại sau.',
          info.name
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOut();
      router.replace('/(tabs)');
    } catch (err: unknown) {
      const info = extractErrorInfo(err);
      showAlert(
        'error',
        'Đăng xuất thất bại',
        getFriendlyErrorMessage(
          info.message,
          'Không đăng xuất được. Vui lòng thử lại sau.',
          info.name
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.flex}>
      <SakuraBackdrop>
        <KeyboardAvoidingView
          style={styles.transparentFlex}
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}
        >
          <ScrollView
            ref={scrollRef}
            style={styles.container}
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingTop: insets.top + 20,
                paddingBottom: keyboardOpen ? 48 : 20,
              },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.brandHeader}>
              <View style={styles.logoFrame}>
                <Image
                  source={require('../../../assets/images/icon.png')}
                  style={styles.logo}
                  resizeMode="cover"
                />
              </View>
              <Text style={styles.brandDesc}>
                {session
                  ? 'Quản lý tài khoản, quán yêu thích và đánh giá của bạn.'
                  : 'Đăng nhập để lưu quán yêu thích, đánh giá và đóng góp địa chỉ mới.'}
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
                  disabled={loading}
                >
                  <Ionicons name="key-outline" size={18} color={THEME.primary} />
                  <Text style={styles.secondaryBtnText}>Đổi mật khẩu</Text>
                </Pressable>
                <Pressable
                  style={[styles.logoutBtn, loading && styles.logoutBtnDisabled]}
                  onPress={handleSignOut}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color={THEME.danger} />
                  ) : (
                    <>
                      <Ionicons name="log-out-outline" size={18} color={THEME.danger} />
                      <Text style={styles.logoutBtnText}>Đăng xuất</Text>
                    </>
                  )}
                </Pressable>
              </View>
            ) : (
              <View style={styles.card}>
                <View style={styles.segmentWrap}>
                  <Pressable
                    style={styles.segmentBtn}
                    onPress={() => setMode('login')}
                  >
                    {mode === 'login' ? (
                      <LinearGradient
                        colors={[THEME.primaryStart, THEME.primaryEnd]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.segmentBtnActive}
                      >
                        <Text style={styles.segmentTextActive}>Đăng nhập</Text>
                      </LinearGradient>
                    ) : (
                      <View style={styles.segmentBtnInactive}>
                        <Text style={styles.segmentText}>Đăng nhập</Text>
                      </View>
                    )}
                  </Pressable>
                  <Pressable
                    style={styles.segmentBtn}
                    onPress={() => setMode('register')}
                  >
                    {mode === 'register' ? (
                      <LinearGradient
                        colors={[THEME.primaryStart, THEME.primaryEnd]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.segmentBtnActive}
                      >
                        <Text style={styles.segmentTextActive}>Đăng ký</Text>
                      </LinearGradient>
                    ) : (
                      <View style={styles.segmentBtnInactive}>
                        <Text style={styles.segmentText}>Đăng ký</Text>
                      </View>
                    )}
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
                    onFocus={handleFocusInput}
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
                    onFocus={handleFocusInput}
                  />
                  <Pressable onPress={() => setShowPassword((prev) => !prev)} hitSlop={8}>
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

                <Pressable
                  style={styles.submitBtnWrap}
                  onPress={handleAuthSubmit}
                  disabled={loading}
                >
                  <LinearGradient
                    colors={[THEME.primaryStart, THEME.primaryEnd]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.submitBtnText}>
                        {mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
                      </Text>
                    )}
                  </LinearGradient>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SakuraBackdrop>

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
  transparentFlex: { flex: 1 },
  container: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  brandHeader: { alignItems: 'center', marginBottom: 22 },
  logoFrame: {
    width: 76,
    height: 76,
    borderRadius: 22,
    backgroundColor: '#FFFBEF',
    borderWidth: 1.5,
    borderColor: THEME.logoBorder,
    overflow: 'hidden',
    marginBottom: 12,
    elevation: 3,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  logo: { width: '100%', height: '100%' },
  brandDesc: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#5C3B4B',
    textAlign: 'center',
    fontWeight: '500',
    paddingHorizontal: 10,
  },
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: SAKURA_UI.cardRadius,
    padding: 20,
    borderWidth: 1,
    borderColor: '#FAE4EE',
    elevation: 4,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: THEME.surfaceAlt,
    borderRadius: SAKURA_UI.pillRadius,
    padding: 4,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(244, 207, 224, 0.7)',
  },
  segmentBtn: { flex: 1 },
  segmentBtnActive: {
    paddingVertical: 10,
    borderRadius: SAKURA_UI.pillRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnInactive: {
    paddingVertical: 10,
    borderRadius: SAKURA_UI.pillRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 14, fontWeight: '700', color: THEME.textMuted },
  segmentTextActive: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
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
  input: { flex: 1, fontSize: 14, color: THEME.text, paddingVertical: 0 },
  forgotWrap: { alignSelf: 'flex-end', marginTop: 10 },
  forgotText: { fontSize: 13, fontWeight: '700', color: THEME.primary },
  submitBtnWrap: { marginTop: 18 },
  submitBtn: {
    paddingVertical: 14,
    borderRadius: SAKURA_UI.pillRadius,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: THEME.primary,
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  submitBtnDisabled: { opacity: 0.7 },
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
  profileEmail: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.text,
    textAlign: 'center',
    marginBottom: 20,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: SAKURA_UI.pillRadius,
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
    borderRadius: SAKURA_UI.pillRadius,
    backgroundColor: THEME.dangerSoft,
  },
  logoutBtnDisabled: { opacity: 0.7 },
  logoutBtnText: { color: THEME.danger, fontSize: 14, fontWeight: '700' },
});