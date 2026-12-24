import { COLORS, STATUS_LABELS } from '@/constants/config';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { formatAreaText } from '@/lib/utils';
import type { Store } from '@/types/models';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function AccountScreen() {
  const { session, profile, signIn, signUp, signOut, resetPassword } = useAuth();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);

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
      .select('id, name, province_name, ward_name, address_text, status, rejection_reason, categories(name)')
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
        Alert.alert('Thành công', 'Đăng ký xong! Nếu Supabase bật xác nhận email, hãy kiểm tra hộp thư.');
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
      Alert.alert('Đã gửi email', `Kiểm tra hộp thư ${forgotEmail.trim()} (cả mục Spam) để đặt lại mật khẩu.`);
      setForgotOpen(false);
    } catch (err: any) {
      Alert.alert('Không gửi được email', err?.message || 'Thử lại sau.');
    } finally {
      setForgotBusy(false);
    }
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
        <ScrollView contentContainerStyle={styles.guestWrap} keyboardShouldPersistTaps="handled">
          <Text style={styles.brand}>HTH</Text>
          <Text style={styles.muted}>Đăng nhập để lưu quán yêu thích, đánh giá và đóng góp quán mới.</Text>

          <View style={styles.segment}>
            <TouchableOpacity
              style={[styles.segBtn, mode === 'login' && styles.segBtnActive]}
              onPress={() => setMode('login')}
            >
              <Text style={[styles.segText, mode === 'login' && styles.segTextActive]}>Đăng nhập</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.segBtn, mode === 'signup' && styles.segBtnActive]}
              onPress={() => setMode('signup')}
            >
              <Text style={[styles.segText, mode === 'signup' && styles.segTextActive]}>Đăng ký</Text>
            </TouchableOpacity>
          </View>

          {mode === 'signup' && (
            <TextInput
              style={styles.input}
              placeholder="Tên hiển thị"
              value={displayName}
              onChangeText={setDisplayName}
            />
          )}
          <TextInput
            style={styles.input}
            placeholder="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={styles.input}
            placeholder="Mật khẩu (tối thiểu 6 ký tự)"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <TouchableOpacity style={styles.btnPrimary} onPress={handleAuth} disabled={authBusy}>
            <Text style={styles.btnPrimaryText}>
              {authBusy ? 'Đang xử lý...' : mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
            </Text>
          </TouchableOpacity>

          {mode === 'login' && (
            <TouchableOpacity
              onPress={() => {
                setForgotEmail(email.trim());
                setForgotOpen(true);
              }}
              style={{ alignSelf: 'center', padding: 8 }}
            >
              <Text style={{ color: COLORS.primary, fontWeight: '600' }}>Quên mật khẩu?</Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        <Modal visible={forgotOpen} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Quên mật khẩu?</Text>
              <Text style={styles.muted}>Nhập email để nhận link đặt lại mật khẩu.</Text>
              <TextInput
                style={styles.input}
                placeholder="Email tài khoản"
                autoCapitalize="none"
                keyboardType="email-address"
                value={forgotEmail}
                onChangeText={setForgotEmail}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity style={styles.btnGhost} onPress={() => setForgotOpen(false)}>
                  <Text style={styles.btnGhostText}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.btnPrimary, { flex: 1 }]} onPress={handleSendReset} disabled={forgotBusy}>
                  <Text style={styles.btnPrimaryText}>{forgotBusy ? 'Đang gửi...' : 'Gửi link'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.profileWrap}>
        <View style={styles.profileCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName}>{profile?.display_name || 'Thành viên'}</Text>
            <Text style={styles.muted}>{profile?.email || ''}</Text>
            <Text style={styles.roleBadge}>
              {profile?.role === 'admin' ? 'Quản trị viên' : 'Thành viên'}
            </Text>
          </View>
          <TouchableOpacity style={styles.btnLogout} onPress={signOut}>
            <Text style={styles.btnLogoutText}>Đăng xuất</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Quán bạn đã đóng góp ({myStores.length})</Text>
        {loadingStores ? (
          <ActivityIndicator color={COLORS.primary} />
        ) : myStores.length === 0 ? (
          <Text style={styles.muted}>Bạn chưa đóng góp cửa hàng nào.</Text>
        ) : (
          myStores.map((s) => (
            <View key={s.id} style={styles.storeCard}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.storeName}>{s.name}</Text>
                <Text style={styles.storeAddr}>{formatAreaText(s) ? `${formatAreaText(s)} • ` : ''}{s.address_text}</Text>
                <Text style={styles.statusText}>{STATUS_LABELS[s.status] || s.status}</Text>
                {!!s.rejection_reason && (
                  <Text style={{ fontSize: 12, color: COLORS.errText }}>
                    Lý do: {s.rejection_reason}
                  </Text>
                )}
              </View>
              {(s.status === 'pending' || s.status === 'rejected') && (
                <TouchableOpacity onPress={() => handleDeleteOwn(s.id)} style={{ padding: 6 }}>
                  <Text style={{ color: COLORS.errText, fontWeight: '700', fontSize: 13 }}>Xóa</Text>
                </TouchableOpacity>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  guestWrap: { padding: 24, gap: 12, justifyContent: 'center', flexGrow: 1 },
  brand: { fontSize: 28, fontWeight: '900', color: COLORS.primary, textAlign: 'center' },
  muted: { fontSize: 13, color: COLORS.muted },
  segment: { flexDirection: 'row', backgroundColor: COLORS.white, borderRadius: 10, padding: 4, borderWidth: 1, borderColor: COLORS.border },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  segBtnActive: { backgroundColor: COLORS.primary },
  segText: { fontWeight: '700', color: COLORS.muted },
  segTextActive: { color: COLORS.white },
  input: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.text,
  },
  btnPrimary: { backgroundColor: COLORS.primary, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  btnPrimaryText: { color: COLORS.white, fontSize: 15, fontWeight: '700' },
  btnGhost: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border },
  btnGhostText: { color: COLORS.textSecondary, fontWeight: '600' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: COLORS.white, borderRadius: 16, padding: 18, gap: 12 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  profileWrap: { padding: 16, gap: 12 },
  profileCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  profileName: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  roleBadge: { fontSize: 12, color: COLORS.primaryDark, fontWeight: '700', marginTop: 4 },
  btnLogout: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: COLORS.errBg },
  btnLogoutText: { color: COLORS.errText, fontWeight: '700', fontSize: 13 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text, marginTop: 4 },
  storeCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  storeName: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  storeAddr: { fontSize: 12, color: COLORS.textSecondary },
  statusText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
});