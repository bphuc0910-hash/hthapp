import { AppAlertModal, type AppAlertType } from '@/components/AppAlertModal';
import { SakuraBackdrop } from '@/components/SakuraBackdrop';
import { THEME } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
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

const CATEGORIES = [
  'Ăn vặt',
  'Cafe & Trà',
  'Cơm & Bún',
  'Shop váy xinh',
  'Khác',
] as const;

const STORAGE_BUCKET = 'store-photos';
const MAX_PHOTOS = 5;

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/^data:image\/\w+;base64,/, '');
  const binary = globalThis.atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function inferImageExt(asset: ImagePicker.ImagePickerAsset): {
  ext: string;
  contentType: string;
} {
  const fromUri = asset.uri.split('.').pop()?.split('?')[0]?.toLowerCase();
  if (fromUri === 'png' || asset.mimeType === 'image/png') {
    return { ext: 'png', contentType: 'image/png' };
  }
  if (fromUri === 'webp' || asset.mimeType === 'image/webp') {
    return { ext: 'webp', contentType: 'image/webp' };
  }
  return { ext: 'jpg', contentType: 'image/jpeg' };
}

export default function AddStoreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();

  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [address, setAddress] = useState('');
  const [priceRange, setPriceRange] = useState('');
  const [description, setDescription] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [selectedPhotos, setSelectedPhotos] = useState<
    ImagePicker.ImagePickerAsset[]
  >([]);

  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');

  const [alertState, setAlertState] = useState<{
    visible: boolean;
    type: AppAlertType;
    title: string;
    message: string;
  }>({ visible: false, type: 'info', title: '', message: '' });

  const showAlert = (type: AppAlertType, title: string, message: string) => {
    setAlertState({ visible: true, type, title, message });
  };

  const handlePickPhotos = async () => {
    const remaining = MAX_PHOTOS - selectedPhotos.length;
    if (remaining <= 0) {
      showAlert(
        'warning',
        'Đã đạt giới hạn ảnh',
        `Bạn chỉ có thể đính kèm tối đa ${MAX_PHOTOS} ảnh cho mỗi quán.`
      );
      return;
    }

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showAlert(
          'warning',
          'Thiếu quyền thư viện ảnh',
          'Vui lòng cấp quyền truy cập thư viện ảnh để chọn ảnh quán.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 0.8,
        base64: true,
      });

      if (result.canceled || !result.assets?.length) return;
      const validAssets = result.assets.filter((item) => Boolean(item.base64));
      setSelectedPhotos((prev) => [...prev, ...validAssets].slice(0, MAX_PHOTOS));
    } catch {
      showAlert('error', 'Không mở được thư viện', 'Vui lòng thử lại.');
    }
  };

  const handleRemovePhoto = (index: number) => {
    setSelectedPhotos((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleGetLocation = async () => {
    try {
      setLocating(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        showAlert(
          'warning',
          'Thiếu quyền vị trí',
          'Vui lòng cấp quyền vị trí để tự động lấy tọa độ quán.'
        );
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLatitude(pos.coords.latitude);
      setLongitude(pos.coords.longitude);
      showAlert(
        'success',
        'Đã lấy tọa độ',
        `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`
      );
    } catch {
      showAlert('error', 'Không lấy được GPS', 'Vui lòng thử lại.');
    } finally {
      setLocating(false);
    }
  };

  const uploadPhotosToStorage = async (userId: string): Promise<string[]> => {
    if (!supabase || selectedPhotos.length === 0) return [];
    const uploadedUrls: string[] = [];

    for (let i = 0; i < selectedPhotos.length; i += 1) {
      const asset = selectedPhotos[i];
      if (!asset.base64) continue;
      setUploadStatus(`Đang tải ảnh ${i + 1}/${selectedPhotos.length}...`);

      const { ext, contentType } = inferImageExt(asset);
      const filePath = `${userId}/${Date.now()}_${i}_${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;
      const bytes = base64ToUint8Array(asset.base64);

      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(filePath, bytes, { contentType, upsert: false });

      if (uploadError) {
        throw new Error(`Tải ảnh ${i + 1} thất bại: ${uploadError.message}`);
      }

      const { data: publicData } = supabase.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(filePath);
      if (publicData?.publicUrl) uploadedUrls.push(publicData.publicUrl);
    }

    return uploadedUrls;
  };

  const handleSubmit = async () => {
    if (!supabase) {
      showAlert('error', 'Lỗi cấu hình', 'Chưa cấu hình kết nối Supabase.');
      return;
    }
    const userId = session?.user?.id;
    if (!userId) {
      showAlert('warning', 'Cần đăng nhập', 'Vui lòng đăng nhập trước.');
      return;
    }

    const cleanName = name.trim();
    const cleanAddress = address.trim();
    if (!cleanName || !cleanAddress) {
      showAlert(
        'warning',
        'Thiếu thông tin',
        'Vui lòng nhập đầy đủ tên quán và địa chỉ.'
      );
      return;
    }

    try {
      setSubmitting(true);
      setUploadStatus('Đang kiểm tra trùng lặp...');

      const { data: existing, error: checkError } = await supabase
        .from('stores')
        .select('id')
        .ilike('name', cleanName)
        .ilike('address', cleanAddress)
        .limit(1);

      if (checkError) throw checkError;
      if (existing && existing.length > 0) {
        showAlert(
          'warning',
          'Quán có thể đã tồn tại',
          'Đã có quán cùng tên và địa chỉ trong hệ thống.'
        );
        return;
      }

      const photoUrls = await uploadPhotosToStorage(userId);
      setUploadStatus('Đang lưu thông tin quán...');

      const payload: Record<string, unknown> = {
        name: cleanName,
        category,
        address: cleanAddress,
        price_range: priceRange.trim() || null,
        description: description.trim() || null,
        created_by: userId,
        photo_url: photoUrls[0] ?? null,
        photo_urls: photoUrls,
      };
      if (latitude !== null && longitude !== null) {
        payload.latitude = latitude;
        payload.longitude = longitude;
      }

      const { error: insertError } = await supabase.from('stores').insert(payload);
      if (insertError) throw insertError;

      setName('');
      setAddress('');
      setPriceRange('');
      setDescription('');
      setLatitude(null);
      setLongitude(null);
      setSelectedPhotos([]);

      showAlert(
        'success',
        'Đã gửi quán mới',
        'Cảm ơn bạn đã đóng góp địa chỉ mới cho cộng đồng HTH.'
      );
    } catch (err: unknown) {
      showAlert(
        'error',
        'Thêm quán thất bại',
        err instanceof Error && err.message ? err.message : 'Vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
      setUploadStatus('');
    }
  };

  if (!session) {
    return (
      <View
        style={[
          styles.emptyContainer,
          { paddingTop: insets.top + 16, paddingBottom: 24 },
        ]}
      >
        <SakuraBackdrop />
        <View style={styles.emptyCard}>
          <View style={styles.iconWrap}>
            <Ionicons name="add-circle" size={38} color={THEME.primary} />
          </View>
          <Text style={styles.emptyTitle}>Thêm quán mới</Text>
          <Text style={styles.emptySubtitle}>
            Đăng nhập để thêm quán ăn ngon, tiệm cafe và shop váy xinh bạn yêu
            thích nhé.
          </Text>
          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
            ]}
            onPress={() => router.push('/(tabs)/account')}
          >
            <Ionicons name="log-in-outline" size={18} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Đăng nhập ngay</Text>
          </Pressable>
        </View>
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

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <SakuraBackdrop />
      <ScrollView
        style={styles.container}
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 36,
          paddingHorizontal: 16,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.headerTitle}>Thêm quán mới</Text>
        <Text style={styles.headerSubtitle}>
          Chia sẻ địa điểm ăn uống hoặc mua sắm chất lượng cho mọi người.
        </Text>

        <View style={styles.formCard}>
          <Text style={styles.label}>Tên quán *</Text>
          <TextInput
            style={styles.input}
            placeholder="Ví dụ: Tiệm bánh Nắng Ấm"
            placeholderTextColor={THEME.textMuted}
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.label}>Danh mục</Text>
          <View style={styles.chipRow}>
            {CATEGORIES.map((item) => {
              const active = category === item;
              return (
                <Pressable
                  key={item}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setCategory(item)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Địa chỉ *</Text>
          <TextInput
            style={styles.input}
            placeholder="Số nhà, đường, phường/xã, quận/huyện"
            placeholderTextColor={THEME.textMuted}
            value={address}
            onChangeText={setAddress}
          />

          <Text style={styles.label}>Khoảng giá</Text>
          <TextInput
            style={styles.input}
            placeholder="Ví dụ: 35k - 80k"
            placeholderTextColor={THEME.textMuted}
            value={priceRange}
            onChangeText={setPriceRange}
          />

          <Text style={styles.label}>Ghi chú / món nổi bật</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Mô tả ngắn gọn về không gian, món ngon..."
            placeholderTextColor={THEME.textMuted}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
          />

          <View style={styles.photoHeaderRow}>
            <Text style={styles.label}>
              Ảnh quán ({selectedPhotos.length}/{MAX_PHOTOS})
            </Text>
            <Pressable
              style={styles.pickBtn}
              onPress={handlePickPhotos}
              disabled={submitting || selectedPhotos.length >= MAX_PHOTOS}
            >
              <Ionicons name="images-outline" size={16} color={THEME.primary} />
              <Text style={styles.pickBtnText}>Chọn ảnh</Text>
            </Pressable>
          </View>

          {selectedPhotos.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photoStrip}
            >
              {selectedPhotos.map((photo, index) => (
                <View key={`${photo.uri}-${index}`} style={styles.photoTile}>
                  <Image source={{ uri: photo.uri }} style={styles.photoImg} />
                  <Pressable
                    style={styles.removePhotoBtn}
                    onPress={() => handleRemovePhoto(index)}
                  >
                    <Ionicons name="close" size={14} color="#FFFFFF" />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          )}

          <Pressable style={styles.gpsBtn} onPress={handleGetLocation}>
            {locating ? (
              <ActivityIndicator size="small" color={THEME.primary} />
            ) : (
              <Ionicons name="location-outline" size={18} color={THEME.primary} />
            )}
            <Text style={styles.gpsBtnText}>
              {latitude !== null && longitude !== null
                ? `Đã ghim GPS (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`
                : 'Lấy vị trí GPS hiện tại'}
            </Text>
          </Pressable>

          <Pressable
            style={styles.submitBtn}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.submitBtnText}>
                {uploadStatus || 'Lưu quán mới'}
              </Text>
            )}
          </Pressable>
        </View>
      </ScrollView>

      <AppAlertModal
        visible={alertState.visible}
        type={alertState.type}
        title={alertState.title}
        message={alertState.message}
        onClose={() => setAlertState((prev) => ({ ...prev, visible: false }))}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: THEME.bg },
  container: { flex: 1 },
  emptyContainer: {
    flex: 1,
    backgroundColor: THEME.bg,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  emptyCard: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: THEME.text, marginBottom: 8 },
  emptySubtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: THEME.textMuted,
    textAlign: 'center',
    marginBottom: 20,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.primary,
    paddingHorizontal: 26,
    paddingVertical: 13,
    borderRadius: 999,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  headerTitle: { fontSize: 22, fontWeight: '800', color: THEME.text },
  headerSubtitle: { fontSize: 13, color: THEME.textMuted, marginTop: 4, marginBottom: 14 },
  formCard: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  label: { fontSize: 13, fontWeight: '700', color: THEME.text, marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: THEME.text,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  textArea: { minHeight: 84, textAlignVertical: 'top' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: THEME.surfaceAlt,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  chipActive: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: THEME.textMuted },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  photoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.primarySoft,
    borderWidth: 1,
    borderColor: THEME.primary,
  },
  pickBtnText: { fontSize: 12, fontWeight: '700', color: THEME.primary },
  photoStrip: { gap: 10, paddingVertical: 6 },
  photoTile: { width: 88, height: 88, borderRadius: 16, overflow: 'hidden', position: 'relative' },
  photoImg: { width: '100%', height: '100%' },
  removePhotoBtn: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(220,38,38,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: THEME.primarySoft,
    borderWidth: 1,
    borderColor: THEME.primary,
  },
  gpsBtnText: { color: THEME.primary, fontSize: 13, fontWeight: '700' },
  submitBtn: {
    marginTop: 18,
    backgroundColor: THEME.primary,
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: 'center',
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});