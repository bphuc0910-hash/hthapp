import { AppAlertModal, type AppAlertType } from '@/components/AppAlertModal';
import { SakuraBackdrop } from '@/components/SakuraBackdrop';
import { SAKURA_UI, THEME } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import {
    buildGoogleMapsDirectionUrl,
    formatAreaText,
    formatDistance,
    formatRating,
    getStorePhotos,
    getStoreThumbEmoji,
} from '@/lib/utils';
import type { Store } from '@/types/models';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Image,
    KeyboardAvoidingView,
    Linking,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface StoreReview {
  id: string;
  store_id: string;
  user_id: string;
  author_name?: string | null;
  rating: number;
  comment: string;
  created_at: string;
}

export default function StoreDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, favoriteIds, toggleFavorite } = useAuth();

  const [store, setStore] = useState<Store | null>(null);
  const [reviews, setReviews] = useState<StoreReview[]>([]);
  const [loading, setLoading] = useState(true);

  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [alertState, setAlertState] = useState<{
    visible: boolean;
    type: AppAlertType;
    title: string;
    message: string;
  }>({ visible: false, type: 'info', title: '', message: '' });

  const showAlert = (type: AppAlertType, title: string, message: string) => {
    setAlertState({ visible: true, type, title, message });
  };

  const loadData = useCallback(async () => {
    if (!supabase || !id) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const [storeRes, reviewRes] = await Promise.all([
        supabase.from('stores').select('*').eq('id', id).single(),
        supabase
          .from('store_reviews')
          .select('id, store_id, user_id, author_name, rating, comment, created_at')
          .eq('store_id', id)
          .order('created_at', { ascending: false }),
      ]);

      if (!storeRes.error && storeRes.data) {
        setStore(storeRes.data as Store);
      }
      if (!reviewRes.error && reviewRes.data) {
        setReviews(reviewRes.data as StoreReview[]);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmitReview = async () => {
    if (!supabase || !id) return;
    const userId = session?.user?.id;
    if (!userId) {
      showAlert('warning', 'Cần đăng nhập', 'Vui lòng đăng nhập để đánh giá và bình luận.');
      return;
    }

    const cleanComment = comment.trim();
    if (!cleanComment) {
      showAlert('warning', 'Thiếu nội dung', 'Hãy nhập bình luận trước khi gửi.');
      return;
    }

    try {
      setSubmitting(true);
      const authorName =
        session.user.user_metadata?.full_name ||
        session.user.email?.split('@')[0] ||
        'Thành viên';

      const { error } = await supabase.from('store_reviews').insert({
        store_id: id,
        user_id: userId,
        author_name: authorName,
        rating,
        comment: cleanComment,
      });

      if (error) throw error;

      setComment('');
      setRating(5);
      await loadData();
      showAlert('success', 'Đã gửi', 'Đánh giá và bình luận của bạn đã được lưu.');
    } catch (err: unknown) {
      showAlert(
        'error',
        'Gửi thất bại',
        err instanceof Error && err.message ? err.message : 'Vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDirections = () => {
    if (!store) return;
    Linking.openURL(buildGoogleMapsDirectionUrl(store));
  };

  if (loading) {
    return (
      <View style={styles.flex}>
        <SakuraBackdrop>
          <View style={styles.centerWrap}>
            <ActivityIndicator size="large" color={THEME.primary} />
          </View>
        </SakuraBackdrop>
      </View>
    );
  }

  if (!store) {
    return (
      <View style={styles.flex}>
        <SakuraBackdrop>
          <View style={styles.centerWrap}>
            <Text style={styles.emptyText}>Không tìm thấy thông tin quán.</Text>
            <TouchableOpacity onPress={() => router.back()} style={styles.backPill}>
              <Text style={styles.backPillText}>Quay lại</Text>
            </TouchableOpacity>
          </View>
        </SakuraBackdrop>
      </View>
    );
  }

  const photos = getStorePhotos(store);
  const isFav = favoriteIds.has(store.id);
  const areaText = formatAreaText(store);
  const distText = formatDistance(store.distance_km);

  return (
    <View style={styles.flex}>
      <SakuraBackdrop>
        <KeyboardAvoidingView
          style={styles.flexTransparent}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={{
              paddingTop: insets.top + 12,
              paddingBottom: insets.bottom + 32,
              paddingHorizontal: 14,
              gap: 14,
            }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.topBar}>
              <TouchableOpacity style={styles.circleBtn} onPress={() => router.back()}>
                <Ionicons name="arrow-back" size={20} color={THEME.text} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.circleBtn}
                onPress={() => toggleFavorite(store.id)}
              >
                <Ionicons
                  name={isFav ? 'heart' : 'heart-outline'}
                  size={20}
                  color={isFav ? THEME.primary : THEME.text}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              {photos[0] ? (
                <Image source={{ uri: photos[0] }} style={styles.heroImg} />
              ) : (
                <View style={styles.heroFallback}>
                  <Text style={styles.heroEmoji}>{getStoreThumbEmoji(store)}</Text>
                </View>
              )}

              <Text style={styles.storeName}>{store.name}</Text>
              <Text style={styles.metaText}>
                {areaText || store.address_text || 'Đang cập nhật địa chỉ'}
                {distText ? ` • ${distText}` : ''}
              </Text>

              <View style={styles.ratingSummaryRow}>
                <Ionicons name="star" size={16} color={THEME.accent} />
                <Text style={styles.ratingValue}>
                  {formatRating(store.avg_rating)}
                </Text>
                <Text style={styles.ratingCount}>({reviews.length} bình luận)</Text>
              </View>

              <TouchableOpacity onPress={handleOpenDirections} activeOpacity={0.85}>
                <LinearGradient
                  colors={[THEME.primaryStart, THEME.primaryEnd]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.primaryBtn}
                >
                  <Ionicons name="navigate" size={16} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Chỉ đường</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Đánh giá &amp; bình luận</Text>

              <View style={styles.starRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity
                    key={star}
                    onPress={() => setRating(star)}
                    hitSlop={6}
                  >
                    <Ionicons
                      name={star <= rating ? 'star' : 'star-outline'}
                      size={28}
                      color={THEME.accent}
                    />
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                style={styles.input}
                placeholder="Chia sẻ trải nghiệm của bạn về quán..."
                placeholderTextColor={THEME.textMuted}
                value={comment}
                onChangeText={setComment}
                multiline
                numberOfLines={3}
              />

              <TouchableOpacity
                onPress={handleSubmitReview}
                disabled={submitting}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={[THEME.primaryStart, THEME.primaryEnd]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.submitBtn}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.submitBtnText}>Gửi đánh giá</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                Bình luận ({reviews.length})
              </Text>
              {reviews.length === 0 ? (
                <Text style={styles.mutedText}>
                  Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ!
                </Text>
              ) : (
                <View style={{ gap: 10 }}>
                  {reviews.map((item) => (
                    <Pressable
                      key={item.id}
                      style={({ pressed }) => [
                        styles.reviewTile,
                        pressed && { opacity: 0.9 },
                      ]}
                      onPress={() =>
                        router.push({
                          pathname: '/store/review/[reviewId]',
                          params: {
                            reviewId: item.id,
                            storeName: store.name,
                            authorName: item.author_name || 'Thành viên',
                            rating: String(item.rating),
                            comment: item.comment,
                            createdAt: item.created_at,
                          },
                        } as never)
                      }
                    >
                      <View style={styles.reviewHeader}>
                        <Text style={styles.reviewAuthor}>
                          {item.author_name || 'Thành viên'}
                        </Text>
                        <View style={styles.reviewStars}>
                          <Ionicons name="star" size={13} color={THEME.accent} />
                          <Text style={styles.reviewStarText}>{item.rating}/5</Text>
                        </View>
                      </View>
                      <Text style={styles.reviewComment} numberOfLines={2}>
                        {item.comment}
                      </Text>
                      <View style={styles.reviewFooter}>
                        <Text style={styles.reviewDate}>
                          {new Date(item.created_at).toLocaleDateString('vi-VN')}
                        </Text>
                        <Text style={styles.openCardHint}>Xem thẻ riêng ›</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SakuraBackdrop>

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
  flexTransparent: { flex: 1 },
  centerWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between' },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FAE4EE',
  },
  card: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: SAKURA_UI.cardRadius,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: '#FAE4EE',
  },
  heroImg: { width: '100%', height: 190, borderRadius: 18 },
  heroFallback: {
    width: '100%',
    height: 150,
    borderRadius: 18,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEmoji: { fontSize: 48 },
  storeName: { fontSize: 20, fontWeight: '800', color: THEME.text },
  metaText: { fontSize: 13, color: THEME.textMuted },
  ratingSummaryRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ratingValue: { fontSize: 15, fontWeight: '800', color: THEME.text },
  ratingCount: { fontSize: 13, color: THEME.textMuted },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: SAKURA_UI.pillRadius,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: THEME.text },
  starRow: { flexDirection: 'row', gap: 8 },
  input: {
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 16,
    padding: 12,
    minHeight: 80,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: THEME.border,
    color: THEME.text,
  },
  submitBtn: {
    paddingVertical: 12,
    borderRadius: SAKURA_UI.pillRadius,
    alignItems: 'center',
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  reviewTile: {
    backgroundColor: '#FFF8FB',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F6DCE8',
    gap: 6,
  },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewAuthor: { fontSize: 14, fontWeight: '700', color: THEME.text },
  reviewStars: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  reviewStarText: { fontSize: 12, fontWeight: '700', color: THEME.text },
  reviewComment: { fontSize: 13.5, lineHeight: 19, color: THEME.text },
  reviewFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewDate: { fontSize: 11.5, color: THEME.textMuted },
  openCardHint: { fontSize: 12, fontWeight: '700', color: THEME.primary },
  mutedText: { fontSize: 13.5, color: THEME.textMuted },
  emptyText: { fontSize: 15, fontWeight: '700', color: THEME.text },
  backPill: {
    backgroundColor: THEME.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
  },
  backPillText: { color: '#FFFFFF', fontWeight: '700' },
});