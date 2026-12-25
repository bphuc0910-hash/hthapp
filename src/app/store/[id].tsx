import { AppAlertModal, type AppAlertType } from '@/components/AppAlertModal';
import { SakuraBackdrop } from '@/components/SakuraBackdrop';
import { SAKURA_UI, THEME } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  buildGoogleMapsDirectionUrl,
  formatAreaText,
  formatRating,
  getCategoryEmoji,
  getStorePhotos,
  getStoreThumbEmoji,
} from '@/lib/utils';
import type { Store, Subcategory } from '@/types/models';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

interface StoreReview {
  id: string;
  store_id: string;
  user_id: string;
  author_name?: string | null;
  rating: number;
  comment: string;
  created_at: string;
}

const normalizeText = (value?: string | null) =>
  (value ?? '').trim().toLowerCase();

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

const extractErrorInfo = (err: unknown): { message?: string; name?: string } => {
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
};

const isNetworkErrorMessage = (raw?: string | null, errorName?: string | null) => {
  const combined = `${errorName ?? ''} ${raw ?? ''}`.toLowerCase();
  return NETWORK_ERROR_KEYWORDS.some((kw) => combined.includes(kw));
};

const getFriendlyErrorMessage = (
  raw?: string | null,
  fallback = 'Không tải được thông tin quán. Vui lòng thử lại sau.',
  errorName?: string | null
) => {
  if (isNetworkErrorMessage(raw, errorName)) {
    return 'Không có kết nối mạng. Vui lòng kiểm tra Wi-Fi hoặc 4G rồi thử lại nhé.';
  }
  if (!raw) return fallback;
  return raw;
};

export default function StoreDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const storeId = Array.isArray(params.id) ? params.id[0] : params.id;

  const { session, favoriteIds, toggleFavorite } = useAuth();

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bodyOffsetY = useRef(0);
  const reviewOffsetY = useRef(0);

  const [store, setStore] = useState<Store | null>(null);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [reviews, setReviews] = useState<StoreReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isNetworkErr, setIsNetworkErr] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);

  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [loginPromptVisible, setLoginPromptVisible] = useState(false);

  const [alertState, setAlertState] = useState<{
    visible: boolean;
    type: AppAlertType;
    title: string;
    message: string;
  }>({ visible: false, type: 'info', title: '', message: '' });

  const showAlert = useCallback(
    (type: AppAlertType, title: string, message: string) => {
      setAlertState({ visible: true, type, title, message });
    },
    []
  );

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, []);

  const loadDetail = useCallback(async () => {
    if (!supabase || !storeId) {
      setIsNetworkErr(false);
      setErrorMsg(!supabase ? 'Chưa cấu hình kết nối Supabase.' : 'Thiếu mã cửa hàng.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setIsNetworkErr(false);

    try {
      const [storeRes, subRes, reviewRes] = await Promise.all([
        supabase
          .from('stores')
          .select(`
            id, name, sub_types, province_name, ward_name, address_text, latitude, longitude,
            maps_url, direction_note, opening_hours, phone, price_range, photo_url, photo_urls,
            avg_rating, review_count, status,
            categories ( slug, name, icon )
          `)
          .eq('id', storeId)
          .single(),
        supabase
          .from('subcategories')
          .select('id, category_id, slug, name, icon')
          .eq('is_active', true),
        supabase
          .from('store_reviews')
          .select('id, store_id, user_id, author_name, rating, comment, created_at')
          .eq('store_id', storeId)
          .order('created_at', { ascending: false }),
      ]);

      if (storeRes.error || !storeRes.data) {
        const info = extractErrorInfo(storeRes.error);
        setIsNetworkErr(isNetworkErrorMessage(info.message, info.name));
        setErrorMsg(
          getFriendlyErrorMessage(
            info.message,
            'Không tìm thấy thông tin quán.',
            info.name
          )
        );
        setStore(null);
      } else {
        const row = storeRes.data as any;
        const rawCat = Array.isArray(row.categories)
          ? row.categories[0]
          : row.categories;

        setStore({
          id: String(row.id),
          name: row.name || '',
          sub_types: row.sub_types ?? null,
          province_name: row.province_name ?? null,
          ward_name: row.ward_name ?? null,
          address_text: row.address_text || '',
          latitude: row.latitude ?? null,
          longitude: row.longitude ?? null,
          maps_url: row.maps_url ?? null,
          direction_note: row.direction_note ?? null,
          opening_hours: row.opening_hours ?? null,
          phone: row.phone ?? null,
          price_range: row.price_range ?? null,
          photo_url: row.photo_url ?? null,
          photo_urls: row.photo_urls ?? null,
          avg_rating: row.avg_rating ?? null,
          review_count: row.review_count ?? null,
          status: row.status,
          categories: rawCat ?? null,
          category_slug: rawCat?.slug || '',
          category_name: rawCat?.name || '',
          category_icon: rawCat?.icon ?? null,
        });
      }

      if (subRes.data) setSubcategories(subRes.data as Subcategory[]);
      if (!reviewRes.error && reviewRes.data) {
        setReviews(reviewRes.data as StoreReview[]);
      }
    } catch (err: unknown) {
      const info = extractErrorInfo(err);
      setIsNetworkErr(isNetworkErrorMessage(info.message, info.name));
      setErrorMsg(
        getFriendlyErrorMessage(
          info.message,
          'Không tải được thông tin quán. Vui lòng thử lại.',
          info.name
        )
      );
      setStore(null);
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  const handleToggleFav = async () => {
    if (!store) return;
    try {
      const res = await toggleFavorite(store.id);
      if (res === 'unauthenticated') {
        setLoginPromptVisible(true);
      } else if (res === 'error') {
        showAlert(
          'error',
          'Không cập nhật được',
          'Chưa lưu được quán yêu thích. Vui lòng kiểm tra mạng rồi thử lại nhé.'
        );
      }
    } catch (err: unknown) {
      const info = extractErrorInfo(err);
      showAlert(
        'error',
        'Không cập nhật được',
        getFriendlyErrorMessage(
          info.message,
          'Chưa lưu được quán yêu thích. Vui lòng thử lại sau.',
          info.name
        )
      );
    }
  };

  const handleOpenDirections = () => {
    if (!store) return;
    Linking.openURL(buildGoogleMapsDirectionUrl(store)).catch(() =>
      showAlert(
        'error',
        'Không mở được bản đồ',
        'Vui lòng kiểm tra ứng dụng Google Maps trên máy rồi thử lại.'
      )
    );
  };

  const handleCall = (phone: string) => {
    const cleaned = phone.replace(/[^\d+]/g, '');
    if (!cleaned) return;
    Linking.openURL(`tel:${cleaned}`).catch(() =>
      showAlert('error', 'Không gọi được', 'Không mở được ứng dụng gọi điện trên máy.')
    );
  };

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / Math.max(screenWidth, 1));
    setPhotoIndex(idx);
  };

  const handleFocusReviewInput = () => {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      const targetY = Math.max(bodyOffsetY.current + reviewOffsetY.current - 12, 0);
      scrollRef.current?.scrollTo({ y: targetY, animated: true });
    }, 180);
  };

  const handleSubmitReview = async () => {
    if (!supabase || !storeId) return;
    const userId = session?.user?.id;
    if (!userId) {
      showAlert('warning', 'Cần đăng nhập', 'Vui lòng đăng nhập để đánh giá và bình luận.');
      return;
    }

    const cleanComment = comment.trim();
    if (!cleanComment) {
      showAlert('warning', 'Thiếu nội dung', 'Hãy nhập bình luận trước khi gửi nhé.');
      return;
    }

    try {
      setSubmitting(true);
      const authorName =
        session.user.user_metadata?.full_name ||
        session.user.email?.split('@')[0] ||
        'Thành viên';

      const { error } = await supabase.from('store_reviews').insert({
        store_id: storeId,
        user_id: userId,
        author_name: authorName,
        rating,
        comment: cleanComment,
      });

      if (error) throw error;

      setComment('');
      setRating(5);
      Keyboard.dismiss();
      await loadDetail();
      showAlert('success', 'Đã gửi', 'Đánh giá và bình luận của bạn đã được lưu.');
    } catch (err: unknown) {
      const info = extractErrorInfo(err);
      showAlert(
        'error',
        'Gửi thất bại',
        getFriendlyErrorMessage(
          info.message,
          'Không gửi được đánh giá. Vui lòng thử lại sau.',
          info.name
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const bottomPad = Math.max(insets.bottom, 14);
  const isFav = store ? favoriteIds.has(store.id) : false;

  if (loading) {
    return (
      <View style={styles.flex}>
        <SakuraBackdrop>
          <SafeAreaView style={styles.safe} edges={['top']}>
            <View style={styles.topBar}>
              <TouchableOpacity style={styles.iconBtn} onPress={handleBack}>
                <Ionicons name="arrow-back" size={22} color={THEME.text} />
              </TouchableOpacity>
              <Text style={styles.topBarTitle}>Chi tiết quán</Text>
              <View style={{ width: 40 }} />
            </View>
            <View style={styles.center}>
              <ActivityIndicator size="large" color={THEME.primary} />
              <Text style={styles.muted}>Đang tải thông tin quán...</Text>
            </View>
          </SafeAreaView>
        </SakuraBackdrop>
      </View>
    );
  }

  if (errorMsg || !store) {
    return (
      <View style={styles.flex}>
        <SakuraBackdrop>
          <SafeAreaView style={styles.safe} edges={['top']}>
            <View style={styles.topBar}>
              <TouchableOpacity style={styles.iconBtn} onPress={handleBack}>
                <Ionicons name="arrow-back" size={22} color={THEME.text} />
              </TouchableOpacity>
              <Text style={styles.topBarTitle}>Chi tiết quán</Text>
              <View style={{ width: 40 }} />
            </View>
            <View style={styles.center}>
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name={isNetworkErr ? 'wifi-outline' : 'alert-circle-outline'}
                  size={30}
                  color={THEME.primary}
                />
              </View>
              <Text style={styles.errorTitle}>
                {isNetworkErr ? 'Mất kết nối mạng' : 'Không tải được quán'}
              </Text>
              <Text style={styles.muted}>{errorMsg || 'Không tìm thấy quán.'}</Text>
              <TouchableOpacity onPress={loadDetail} activeOpacity={0.85}>
                <LinearGradient
                  colors={[THEME.primaryStart, THEME.primaryEnd]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.retryBtn}
                >
                  <Text style={styles.retryText}>Thử lại</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </SakuraBackdrop>
      </View>
    );
  }

  const photos = getStorePhotos(store);
  const areaText = formatAreaText(store);
  const reviewCount = Math.max(Number(store.review_count || 0), reviews.length);
  const avgRating = Number(store.avg_rating || 0);
  const isClosed = store.status === 'closed';

  const subMap: Record<string, Subcategory> = {};
  subcategories.forEach((sc) => {
    subMap[sc.slug] = sc;
  });

  const rawSubs: string[] = Array.isArray(store.sub_types) ? store.sub_types : [];
  const seenNames = new Set<string>();
  if (store.category_name) seenNames.add(normalizeText(store.category_name));
  const uniqueSubs = Array.from(new Set(rawSubs)).filter((slug) => {
    const sc = subMap[slug];
    if (!sc) return false;
    const key = normalizeText(sc.name);
    if (!key || seenNames.has(key)) return false;
    seenNames.add(key);
    return true;
  });

  return (
    <View style={styles.flex}>
      <SakuraBackdrop>
        <SafeAreaView style={styles.safe} edges={['top']}>
          <View style={styles.topBar}>
            <TouchableOpacity style={styles.iconBtn} onPress={handleBack} activeOpacity={0.75}>
              <Ionicons name="arrow-back" size={22} color={THEME.text} />
            </TouchableOpacity>
            <Text style={styles.topBarTitle} numberOfLines={1}>
              {store.name}
            </Text>
            {!isClosed ? (
              <TouchableOpacity
                style={[styles.iconBtn, isFav && styles.iconBtnFav]}
                onPress={handleToggleFav}
                activeOpacity={0.75}
              >
                <Ionicons
                  name={isFav ? 'heart' : 'heart-outline'}
                  size={21}
                  color={isFav ? THEME.primary : THEME.text}
                />
              </TouchableOpacity>
            ) : (
              <View style={{ width: 40 }} />
            )}
          </View>

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior="padding"
            keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}
          >
            <ScrollView
              ref={scrollRef}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: keyboardOpen ? 44 : 28 }}
            >
              <View style={styles.galleryWrap}>
                {photos.length > 0 ? (
                  <>
                    <FlatList
                      data={photos}
                      keyExtractor={(uri, idx) => `${uri}-${idx}`}
                      horizontal
                      pagingEnabled
                      showsHorizontalScrollIndicator={false}
                      onMomentumScrollEnd={handleScrollEnd}
                      renderItem={({ item }) => (
                        <Image
                          source={{ uri: item }}
                          style={{ width: screenWidth, height: 260 }}
                          resizeMode="cover"
                        />
                      )}
                    />
                    {photos.length > 1 && (
                      <View style={styles.photoCounter}>
                        <Ionicons name="images-outline" size={12} color="#FFFFFF" />
                        <Text style={styles.photoCounterText}>
                          {photoIndex + 1}/{photos.length}
                        </Text>
                      </View>
                    )}
                  </>
                ) : (
                  <View style={styles.galleryPlaceholder}>
                    <View style={styles.placeholderCircle}>
                      <Text style={{ fontSize: 44 }}>{getStoreThumbEmoji(store)}</Text>
                    </View>
                    <Text style={styles.placeholderHint}>Chưa có ảnh thực tế</Text>
                  </View>
                )}
              </View>

              <View
                style={styles.body}
                onLayout={(e) => {
                  bodyOffsetY.current = e.nativeEvent.layout.y;
                }}
              >
                <View style={styles.mainCard}>
                  <View style={styles.badgesRow}>
                    {isClosed && (
                      <View style={[styles.badge, styles.badgeErr]}>
                        <Text style={styles.badgeErrText}>Đã đóng cửa</Text>
                      </View>
                    )}
                    {!!store.category_name && (
                      <View style={[styles.badge, styles.badgeCat]}>
                        <Text style={styles.badgeCatText}>{store.category_name}</Text>
                      </View>
                    )}
                    {uniqueSubs.map((slug) => {
                      const sc = subMap[slug];
                      return (
                        <View key={slug} style={[styles.badge, styles.badgeSub]}>
                          <Text style={styles.badgeSubText}>
                            {getCategoryEmoji(sc.icon)} {sc.name}
                          </Text>
                        </View>
                      );
                    })}
                  </View>

                  <Text style={styles.storeName}>{store.name}</Text>

                  {reviewCount > 0 && (
                    <View style={styles.ratingRow}>
                      <Ionicons name="star" size={16} color={THEME.accent} />
                      <Text style={styles.ratingValue}>{formatRating(avgRating)}</Text>
                      <Text style={styles.ratingCount}>({reviewCount} đánh giá)</Text>
                    </View>
                  )}

                  {!!store.price_range && (
                    <View style={styles.pricePill}>
                      <Ionicons name="pricetag-outline" size={14} color={THEME.primary} />
                      <Text style={styles.priceText}>{store.price_range}</Text>
                    </View>
                  )}
                </View>

                <View style={styles.infoCard}>
                  <Text style={styles.sectionTitle}>Thông tin địa điểm</Text>

                  {!!areaText && (
                    <View style={styles.infoRow}>
                      <View style={styles.infoIconWrap}>
                        <Ionicons name="map-outline" size={18} color={THEME.primary} />
                      </View>
                      <View style={styles.infoContent}>
                        <Text style={styles.infoLabel}>Khu vực</Text>
                        <Text style={styles.infoValue}>{areaText}</Text>
                      </View>
                    </View>
                  )}

                  <View style={styles.infoRow}>
                    <View style={styles.infoIconWrap}>
                      <Ionicons name="location-outline" size={18} color={THEME.primary} />
                    </View>
                    <View style={styles.infoContent}>
                      <Text style={styles.infoLabel}>Địa chỉ</Text>
                      <Text style={styles.infoValue}>{store.address_text}</Text>
                    </View>
                  </View>

                  {!!store.direction_note && (
                    <View style={styles.infoRow}>
                      <View style={[styles.infoIconWrap, { backgroundColor: THEME.accentSoft }]}>
                        <Ionicons name="compass-outline" size={18} color="#B45309" />
                      </View>
                      <View style={styles.infoContent}>
                        <Text style={styles.infoLabel}>Ghi chú tìm đường</Text>
                        <Text style={styles.infoValue}>{store.direction_note}</Text>
                      </View>
                    </View>
                  )}

                  {!!store.opening_hours && (
                    <View style={styles.infoRow}>
                      <View style={styles.infoIconWrap}>
                        <Ionicons name="time-outline" size={18} color={THEME.primary} />
                      </View>
                      <View style={styles.infoContent}>
                        <Text style={styles.infoLabel}>Giờ mở cửa</Text>
                        <Text style={styles.infoValue}>{store.opening_hours}</Text>
                      </View>
                    </View>
                  )}

                  {!!store.phone && (
                    <TouchableOpacity
                      style={styles.phoneRow}
                      activeOpacity={0.75}
                      onPress={() => handleCall(store.phone!)}
                    >
                      <View style={[styles.infoIconWrap, { backgroundColor: '#DCFCE7' }]}>
                        <Ionicons name="call-outline" size={18} color={THEME.success} />
                      </View>
                      <View style={styles.infoContent}>
                        <Text style={styles.infoLabel}>Số điện thoại</Text>
                        <Text style={[styles.infoValue, { color: THEME.success, fontWeight: '700' }]}>
                          {store.phone}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={THEME.textMuted} />
                    </TouchableOpacity>
                  )}
                </View>

                <View
                  style={styles.infoCard}
                  onLayout={(e) => {
                    reviewOffsetY.current = e.nativeEvent.layout.y;
                  }}
                >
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
                    style={styles.reviewInput}
                    placeholder="Chia sẻ trải nghiệm của bạn về quán..."
                    placeholderTextColor={THEME.textMuted}
                    value={comment}
                    onChangeText={setComment}
                    onFocus={handleFocusReviewInput}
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
                      style={styles.submitReviewBtn}
                    >
                      {submitting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.submitReviewText}>Gửi đánh giá</Text>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                </View>

                <View style={styles.infoCard}>
                  <Text style={styles.sectionTitle}>Bình luận ({reviews.length})</Text>
                  {reviews.length === 0 ? (
                    <Text style={styles.muted}>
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
              </View>
            </ScrollView>
          </KeyboardAvoidingView>

          {!keyboardOpen && (
            <View style={[styles.bottomBar, { paddingBottom: bottomPad }]}>
              {!!store.phone && (
                <TouchableOpacity
                  style={styles.callBtn}
                  activeOpacity={0.85}
                  onPress={() => handleCall(store.phone!)}
                >
                  <Ionicons name="call" size={18} color={THEME.primary} />
                  <Text style={styles.callBtnText}>Gọi</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.directionBtn}
                activeOpacity={0.85}
                onPress={handleOpenDirections}
              >
                <Ionicons name="navigate" size={18} color="#FFFFFF" />
                <Text style={styles.directionBtnText}>Chỉ đường Google Maps</Text>
              </TouchableOpacity>
            </View>
          )}
        </SafeAreaView>
      </SakuraBackdrop>

      <Modal
        visible={loginPromptVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setLoginPromptVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setLoginPromptVisible(false)}
          />
          <View style={styles.dialogCard}>
            <View style={styles.dialogIconCircle}>
              <Ionicons name="heart" size={28} color={THEME.primary} />
            </View>
            <Text style={styles.dialogTitle}>Chưa đăng nhập</Text>
            <Text style={styles.dialogMessage}>
              Đăng nhập ở tab Tài khoản để lưu quán yêu thích nhé.
            </Text>
            <View style={styles.dialogActions}>
              <TouchableOpacity
                style={styles.dialogCancelBtn}
                onPress={() => setLoginPromptVisible(false)}
              >
                <Text style={styles.dialogCancelText}>Để sau</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1 }}
                activeOpacity={0.85}
                onPress={() => {
                  setLoginPromptVisible(false);
                  router.push('/(tabs)/account');
                }}
              >
                <LinearGradient
                  colors={[THEME.primaryStart, THEME.primaryEnd]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.dialogConfirmBtn}
                >
                  <Text style={styles.dialogConfirmText}>Đăng nhập</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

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
  safe: { flex: 1, backgroundColor: 'transparent' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: THEME.surface,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '800',
    color: THEME.text,
    includeFontPadding: false,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: THEME.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnFav: { backgroundColor: THEME.primarySoft },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  errorTitle: { fontSize: 17, lineHeight: 23, fontWeight: '800', color: THEME.text, textAlign: 'center' },
  muted: { fontSize: 14, lineHeight: 20, color: THEME.textMuted, textAlign: 'center' },
  retryBtn: { paddingHorizontal: 26, paddingVertical: 12, borderRadius: SAKURA_UI.pillRadius, marginTop: 6 },
  retryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  galleryWrap: { position: 'relative', backgroundColor: THEME.accentSoft },
  photoCounter: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(31, 26, 23, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  photoCounterText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', includeFontPadding: false },
  galleryPlaceholder: {
    height: 210,
    backgroundColor: THEME.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
  },
  placeholderCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(255,255,255,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderHint: { fontSize: 13, fontWeight: '600', color: '#92400E' },
  body: { padding: 14, gap: 12 },
  mainCard: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: SAKURA_UI.cardRadius,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: '#FAE4EE',
  },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeCat: { backgroundColor: THEME.primarySoft },
  badgeCatText: { fontSize: 12, fontWeight: '700', color: THEME.primary, includeFontPadding: false },
  badgeSub: { backgroundColor: THEME.accentSoft },
  badgeSubText: { fontSize: 12, fontWeight: '600', color: '#92400E', includeFontPadding: false },
  badgeErr: { backgroundColor: THEME.dangerSoft },
  badgeErrText: { fontSize: 12, fontWeight: '700', color: THEME.danger, includeFontPadding: false },
  storeName: { fontSize: 21, lineHeight: 28, fontWeight: '800', color: THEME.text, includeFontPadding: false },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  ratingValue: { fontSize: 15, fontWeight: '800', color: THEME.text, includeFontPadding: false },
  ratingCount: { fontSize: 13, color: THEME.textMuted, includeFontPadding: false },
  pricePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  priceText: { fontSize: 13, fontWeight: '700', color: THEME.primary, includeFontPadding: false },
  infoCard: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: SAKURA_UI.cardRadius,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: '#FAE4EE',
  },
  sectionTitle: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: THEME.text, includeFontPadding: false },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoContent: { flex: 1, gap: 2 },
  infoLabel: { fontSize: 12, fontWeight: '600', color: THEME.textMuted, includeFontPadding: false },
  infoValue: { fontSize: 14, lineHeight: 20, color: THEME.text, fontWeight: '500' },
  starRow: { flexDirection: 'row', gap: 8 },
  reviewInput: {
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 16,
    padding: 12,
    minHeight: 80,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: THEME.border,
    color: THEME.text,
    fontSize: 14,
  },
  submitReviewBtn: { paddingVertical: 12, borderRadius: SAKURA_UI.pillRadius, alignItems: 'center' },
  submitReviewText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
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
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 12,
    backgroundColor: THEME.surface,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    elevation: 8,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -3 },
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F9A8D4',
    backgroundColor: THEME.primarySoft,
  },
  callBtnText: { color: THEME.primary, fontSize: 15, fontWeight: '700', includeFontPadding: false },
  directionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 14,
    backgroundColor: THEME.primary,
  },
  directionBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', includeFontPadding: false },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(38, 24, 32, 0.38)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFF9FC',
    borderRadius: SAKURA_UI.cardRadius,
    padding: 22,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#FAE4EE',
    elevation: 10,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  dialogIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  dialogTitle: { fontSize: 18, fontWeight: '800', color: THEME.text, textAlign: 'center' },
  dialogMessage: { fontSize: 14, lineHeight: 20, color: THEME.textMuted, textAlign: 'center' },
  dialogActions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, width: '100%' },
  dialogCancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: SAKURA_UI.pillRadius,
    backgroundColor: THEME.surfaceAlt,
  },
  dialogCancelText: { fontSize: 13.5, fontWeight: '700', color: THEME.textMuted },
  dialogConfirmBtn: { paddingVertical: 12, borderRadius: SAKURA_UI.pillRadius, alignItems: 'center' },
  dialogConfirmText: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },
});