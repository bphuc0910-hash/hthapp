import ChangePasswordModal from '@/components/ChangePasswordModal';
import { STATUS_LABELS } from '@/constants/config';
import { THEME } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { formatAreaText } from '@/lib/utils';
import type { Store } from '@/types/models';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

function getStatusColors(status: string) {
  switch (status) {
    case 'approved':
      return { bg: '#DCFCE7', text: '#15803D' };
    case 'pending':
      return { bg: THEME.accentSoft, text: '#92400E' };
    case 'rejected':
    case 'closed':
      return { bg: THEME.dangerSoft, text: THEME.danger };
    default:
      return { bg: THEME.primarySoft, text: THEME.primary };
  }
}

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const { session, profile, signIn, signUp, signOut, resetPassword } = useAuth();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);

  const [changePwdOpen, setChangePwdOpen] = useState(false);

  const [myStores, setMyStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);

  const loadMyStores = useCallback(async () => {
    if (!supabase || !session?.user?.id) {
      setMyStores([]);
      return;
    }
    setLoadingStores(true);
    const { data } = await supabase
      .from('stores')
      .select(
        'id, name, province_name, ward_name, address_text, status, rejection_reason, categories(name)'
      )
      .eq('created_by', session.user.id)
      .order('created_at', { ascending: false });
    const mapped: Store[] = (data || []).map((row: any) => ({
      ...row,
      categories: Array.isArray(row.categories)
        ? row.categories[0] ?? null
        : row.categories ?? null,
    })) as Store[];
    setMyStores(mapped);
    setLoadingStores(false);
  }, [session?.user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadMyStores();
    }, [loadMyStores])
  );

  const handleAuth = async () => {
    if (!email.trim() || password.length < 6) {
      Alert.alert('Chưa hợp lệ', 'Nhập đúng email và mật khẩu tối thiểu 6 ký tự.');
      return;
    }
    setAuthBusy(true);
    try {
      if (mode === 'login') {
        await signIn(email.trim(), password);
      } else {
        await signUp(email.trim(), password, displayName.trim());
        Alert.alert(
          'Thành công',
          'Đăng ký xong! Nếu Supabase bật xác nhận email, hãy kiểm tra hộp thư.'
        );
      }
    } catch (err: any) {
      Alert.alert('Lỗi', err?.message || 'Xác thực thất bại.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSendReset = async () => {
    if (!forgotEmail.trim().includes('@')) {
      Alert.alert('Email chưa đúng', 'Vui lòng nhập đúng email tài khoản.');
      return;
    }
    setForgotBusy(true);
    try {
      await resetPassword(forgotEmail.trim());
      Alert.alert(
        'Đã gửi email',
        `Kiểm tra hộp thư ${forgotEmail.trim()} (cả mục Spam) để đặt lại mật khẩu.`
      );
      setForgotOpen(false);
    } catch (err: any) {
      Alert.alert('Không gửi được email', err?.message || 'Thử lại sau.');
    } finally {
      setForgotBusy(false);
    }
  };

  const handleConfirmLogout = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất khỏi tài khoản HTH?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Đăng xuất', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  const handleDeleteOwn = (id: string) => {
    Alert.alert('Xóa quán', 'Xóa quán này khỏi danh sách đóng góp?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          if (!supabase) return;
          const { error } = await supabase.from('stores').delete().eq('id', id);
          if (error) Alert.alert('Lỗi', error.message);
          else loadMyStores();
        },
      },
    ]);
  };

  if (!session) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.guestWrap}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.brandHeader}>
              <View style={styles.logoFrame}>
                <Image
                  source={require('../../../assets/images/icon.png')}
                  style={styles.logo}
                  resizeMode="cover"
                />
              </View>
              <Text style={styles.brand}>HTH</Text>
              <Text style={styles.brandSub}>
                Đăng nhập để lưu quán yêu thích, đánh giá và đóng góp địa chỉ mới.
              </Text>
            </View>

            <View style={styles.authCard}>
              <View style={styles.segment}>
                <TouchableOpacity
                  style={[styles.segBtn, mode === 'login' && styles.segBtnActive]}
                  onPress={() => setMode('login')}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[styles.segText, mode === 'login' && styles.segTextActive]}
                  >
                    Đăng nhập
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.segBtn, mode === 'signup' && styles.segBtnActive]}
                  onPress={() => setMode('signup')}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[styles.segText, mode === 'signup' && styles.segTextActive]}
                  >
                    Đăng ký
                  </Text>
                </TouchableOpacity>
              </View>

              {mode === 'signup' && (
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Tên hiển thị</Text>
                  <View style={styles.inputBox}>
                    <Ionicons name="person-outline" size={18} color={THEME.textMuted} />
                    <TextInput
                      style={styles.input}
                      placeholder="Ví dụ: Minh Anh"
                      placeholderTextColor="#9A9086"
                      value={displayName}
                      onChangeText={setDisplayName}
                    />
                  </View>
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Email</Text>
                <View style={styles.inputBox}>
                  <Ionicons name="mail-outline" size={18} color={THEME.textMuted} />
                  <TextInput
                    style={styles.input}
                    placeholder="you@example.com"
                    placeholderTextColor="#9A9086"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Mật khẩu</Text>
                <View style={styles.inputBox}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color={THEME.textMuted}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Tối thiểu 6 ký tự"
                    placeholderTextColor="#9A9086"
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((v) => !v)}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={19}
                      color={THEME.textMuted}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.btnPrimary, authBusy && { opacity: 0.7 }]}
                onPress={handleAuth}
                disabled={authBusy}
                activeOpacity={0.85}
              >
                {authBusy ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.btnPrimaryText}>
                    {mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
                  </Text>
                )}
              </TouchableOpacity>

              {mode === 'login' && (
                <TouchableOpacity
                  onPress={() => {
                    setForgotEmail(email.trim());
                    setForgotOpen(true);
                  }}
                  style={styles.forgotBtn}
                >
                  <Text style={styles.forgotText}>Quên mật khẩu?</Text>
                </TouchableOpacity>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>

        <Modal
          visible={forgotOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setForgotOpen(false)}
        >
          <KeyboardAvoidingView
            style={[
              styles.modalBackdrop,
              { paddingBottom: Math.max(insets.bottom, 20) },
            ]}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Quên mật khẩu?</Text>
                <TouchableOpacity onPress={() => setForgotOpen(false)} hitSlop={8}>
                  <Ionicons name="close" size={23} color={THEME.textMuted} />
                </TouchableOpacity>
              </View>
              <Text style={styles.muted}>
                Nhập email tài khoản để nhận đường dẫn đặt lại mật khẩu.
              </Text>
              <View style={styles.inputBox}>
                <Ionicons name="mail-outline" size={18} color={THEME.textMuted} />
                <TextInput
                  style={styles.input}
                  placeholder="Email tài khoản"
                  placeholderTextColor="#9A9086"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={forgotEmail}
                  onChangeText={setForgotEmail}
                />
              </View>
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.btnGhost}
                  onPress={() => setForgotOpen(false)}
                  disabled={forgotBusy}
                >
                  <Text style={styles.btnGhostText}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.btnPrimaryModal, forgotBusy && { opacity: 0.7 }]}
                  onPress={handleSendReset}
                  disabled={forgotBusy}
                >
                  {forgotBusy ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.btnPrimaryText}>Gửi link</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </SafeAreaView>
    );
  }

  const displayEmail = profile?.email || session.user?.email || '';
  const displayTitle = profile?.display_name || 'Thành viên HTH';
  const avatarLetter = (displayTitle.trim().charAt(0) || 'H').toUpperCase();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.profileWrap}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.profileCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{avatarLetter}</Text>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.profileName} numberOfLines={1}>
              {displayTitle}
            </Text>
            {!!displayEmail && (
              <Text style={styles.profileEmail} numberOfLines={1}>
                {displayEmail}
              </Text>
            )}
            <View style={styles.rolePill}>
              <Ionicons
                name={
                  profile?.role === 'admin'
                    ? 'shield-checkmark'
                    : 'sparkles-outline'
                }
                size={12}
                color={THEME.primary}
              />
              <Text style={styles.roleBadgeText}>
                {profile?.role === 'admin' ? 'Quản trị viên' : 'Thành viên'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.menuCard}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setChangePwdOpen(true)}
            activeOpacity={0.75}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconWrap, { backgroundColor: THEME.primarySoft }]}>
                <Ionicons name="key-outline" size={19} color={THEME.primary} />
              </View>
              <View>
                <Text style={styles.menuTitle}>Đổi mật khẩu</Text>
                <Text style={styles.menuSub}>Cập nhật mật khẩu tài khoản HTH</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={THEME.textMuted} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={handleConfirmLogout}
            activeOpacity={0.75}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconWrap, { backgroundColor: THEME.dangerSoft }]}>
                <Ionicons name="log-out-outline" size={19} color={THEME.danger} />
              </View>
              <View>
                <Text style={[styles.menuTitle, { color: THEME.danger }]}>Đăng xuất</Text>
                <Text style={styles.menuSub}>Thoát phiên đăng nhập hiện tại</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#FCA5A5" />
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quán bạn đã đóng góp</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{myStores.length}</Text>
          </View>
        </View>

        {loadingStores ? (
          <ActivityIndicator color={THEME.primary} style={{ marginVertical: 20 }} />
        ) : myStores.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="storefront-outline" size={30} color={THEME.textMuted} />
            <Text style={styles.muted}>Bạn chưa đóng góp cửa hàng nào.</Text>
          </View>
        ) : (
          myStores.map((s) => {
            const st = getStatusColors(s.status);
            return (
              <View key={s.id} style={styles.storeCard}>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.storeHeaderRow}>
                    <Text style={styles.storeName} numberOfLines={2}>
                      {s.name}
                    </Text>
                    <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
                      <Text style={[styles.statusText, { color: st.text }]}>
                        {STATUS_LABELS[s.status] || s.status}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.storeAddr}>
                    {formatAreaText(s) ? `${formatAreaText(s)} • ` : ''}
                    {s.address_text}
                  </Text>
                  {!!s.rejection_reason && (
                    <View style={styles.reasonBox}>
                      <Ionicons
                        name="alert-circle-outline"
                        size={14}
                        color={THEME.danger}
                      />
                      <Text style={styles.reasonText}>
                        Lý do: {s.rejection_reason}
                      </Text>
                    </View>
                  )}
                </View>
                {(s.status === 'pending' || s.status === 'rejected') && (
                  <TouchableOpacity
                    onPress={() => handleDeleteOwn(s.id)}
                    style={styles.deleteBtn}
                    hitSlop={8}
                  >
                    <Ionicons name="trash-outline" size={18} color={THEME.danger} />
                  </TouchableOpacity>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      <ChangePasswordModal
        visible={changePwdOpen}
        userEmail={session.user?.email || profile?.email || undefined}
        onClose={() => setChangePwdOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: THEME.bg },
  guestWrap: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    paddingBottom: 36,
    gap: 18,
  },
  brandHeader: { alignItems: 'center', gap: 8 },
  logoFrame: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: THEME.accentSoft,
    borderWidth: 2,
    borderColor: '#FDE68A',
    overflow: 'hidden',
    elevation: 4,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  logo: { width: '100%', height: '100%' },
  brand: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '900',
    color: THEME.primary,
    letterSpacing: 0.6,
    includeFontPadding: false,
  },
  brandSub: {
    fontSize: 13,
    lineHeight: 19,
    color: THEME.textMuted,
    textAlign: 'center',
    maxWidth: 290,
  },
  authCard: {
    backgroundColor: THEME.surface,
    borderRadius: 24,
    padding: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    elevation: 3,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 14,
    padding: 4,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  segBtnActive: {
    backgroundColor: THEME.primary,
  },
  segText: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
    color: THEME.textMuted,
    includeFontPadding: false,
  },
  segTextActive: { color: '#FFFFFF' },
  inputGroup: { gap: 6 },
  inputLabel: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '700',
    color: THEME.text,
    includeFontPadding: false,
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
    fontSize: 14,
    color: THEME.text,
    includeFontPadding: false,
    paddingVertical: 0,
  },
  btnPrimary: {
    backgroundColor: THEME.primary,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  btnPrimaryModal: {
    flex: 1.4,
    backgroundColor: THEME.primary,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    includeFontPadding: false,
  },
  forgotBtn: { alignSelf: 'center', paddingVertical: 6, paddingHorizontal: 12 },
  forgotText: {
    color: THEME.primary,
    fontSize: 14,
    fontWeight: '700',
    includeFontPadding: false,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(31, 26, 23, 0.48)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: THEME.surface,
    borderRadius: 24,
    padding: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    color: THEME.text,
  },
  modalActions: { flexDirection: 'row', gap: 10 },
  btnGhost: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.surface,
  },
  btnGhostText: {
    color: THEME.textMuted,
    fontSize: 14,
    fontWeight: '700',
    includeFontPadding: false,
  },
  muted: {
    fontSize: 13,
    lineHeight: 19,
    color: THEME.textMuted,
  },
  profileWrap: { padding: 16, paddingBottom: 36, gap: 14 },
  profileCard: {
    backgroundColor: THEME.surface,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: THEME.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    elevation: 2,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  avatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: THEME.accentSoft,
    borderWidth: 2,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '900',
    color: THEME.primary,
    includeFontPadding: false,
  },
  profileName: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    color: THEME.text,
    includeFontPadding: false,
  },
  profileEmail: {
    fontSize: 13,
    lineHeight: 18,
    color: THEME.textMuted,
    includeFontPadding: false,
  },
  rolePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 2,
  },
  roleBadgeText: {
    fontSize: 11,
    lineHeight: 15,
    color: THEME.primary,
    fontWeight: '700',
    includeFontPadding: false,
  },
  menuCard: {
    backgroundColor: THEME.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: THEME.border,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  menuLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    color: THEME.text,
    includeFontPadding: false,
  },
  menuSub: {
    fontSize: 12,
    lineHeight: 16,
    color: THEME.textMuted,
    marginTop: 1,
    includeFontPadding: false,
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F3EDE4',
    marginLeft: 64,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '800',
    color: THEME.text,
    includeFontPadding: false,
  },
  countBadge: {
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  countBadgeText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    color: THEME.textMuted,
    includeFontPadding: false,
  },
  emptyBox: {
    backgroundColor: THEME.surface,
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  storeCard: {
    backgroundColor: THEME.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  storeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  storeName: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    color: THEME.text,
    includeFontPadding: false,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
    includeFontPadding: false,
  },
  storeAddr: {
    fontSize: 12,
    lineHeight: 17,
    color: THEME.textMuted,
  },
  reasonBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.dangerSoft,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    marginTop: 2,
  },
  reasonText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: THEME.danger,
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: THEME.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});