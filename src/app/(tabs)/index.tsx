import { PAGE_SIZE } from '@/constants/config';
import { THEME } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  buildGoogleMapsDirectionUrl,
  formatAreaText,
  formatDistance,
  formatRating,
  getCategoryEmoji,
  getStorePhotos,
  getStoreThumbEmoji,
} from '@/lib/utils';
import type { Category, SortMode, Store, Subcategory } from '@/types/models';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const normalizeText = (value?: string | null) =>
  (value ?? '').trim().toLowerCase();

export default function HomeScreen() {
  const router = useRouter();
  const { favoriteIds, toggleFavorite } = useAuth();

  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [totalCount, setTotalCount] = useState(0);

  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [categorySlug, setCategorySlug] = useState('');
  const [subTypes, setSubTypes] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<SortMode>('default');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [locLoading, setLocLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const subTypesKey = subTypes.join(',');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedKeyword(keyword.trim()), 300);
    return () => clearTimeout(timer);
  }, [keyword]);

  useEffect(() => {
    if (!supabase) return;
    Promise.all([
      supabase
        .from('categories')
        .select('id, slug, name, icon')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
      supabase
        .from('subcategories')
        .select('id, category_id, slug, name, icon')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
    ]).then(([catRes, subRes]) => {
      if (catRes.data) setCategories(catRes.data);
      if (subRes.data) setSubcategories(subRes.data);
    });
  }, []);

  const fetchStores = useCallback(
    async (offset: number, append: boolean) => {
      if (!supabase) {
        setErrorMsg('Chưa cấu hình Supabase.');
        setLoading(false);
        return;
      }

      if (append) setLoadingMore(true);
      else setLoading(true);
      setErrorMsg(null);

      const effectiveSort: SortMode =
        sortBy === 'distance' && !gpsCoords ? 'default' : sortBy;

      const { data, error } = await supabase.rpc('search_stores', {
        p_keyword: debouncedKeyword || null,
        p_category_slug: categorySlug || null,
        p_sub_types: subTypesKey ? subTypesKey.split(',').filter(Boolean) : null,
        p_province_name: null,
        p_ward_name: null,
        p_user_lat: gpsCoords?.lat ?? null,
        p_user_lng: gpsCoords?.lng ?? null,
        p_max_distance_km: null,
        p_sort_by: effectiveSort,
        p_include_closed: true,
        p_limit: PAGE_SIZE,
        p_offset: offset,
      });

      if (error) {
        setErrorMsg(error.message || 'Không tải được dữ liệu quán.');
      } else {
        const rows = (data || []) as Store[];
        setStores((prev) => (append ? [...prev, ...rows] : rows));
        setTotalCount(
          rows.length > 0 ? Number(rows[0].total_count || rows.length) : append ? offset : 0
        );
      }

      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    },
    [debouncedKeyword, categorySlug, subTypesKey, sortBy, gpsCoords]
  );

  useEffect(() => {
    fetchStores(0, false);
  }, [fetchStores]);

  const handleUseGps = async () => {
    setLocLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Chưa có quyền vị trí',
          'Hãy cho phép quyền vị trí trong Cài đặt để tìm quán gần bạn.'
        );
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setGpsCoords({
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
      });
      setSortBy('distance');
    } catch {
      Alert.alert('Lỗi GPS', 'Không lấy được vị trí hiện tại. Hãy thử lại sau.');
    } finally {
      setLocLoading(false);
    }
  };

  const handleClearGps = () => {
    setGpsCoords(null);
    if (sortBy === 'distance') setSortBy('default');
  };

  const handleSortDistance = () => {
    if (!gpsCoords) {
      handleUseGps();
      return;
    }
    setSortBy('distance');
  };

  const handleToggleFav = async (storeId: string) => {
    const res = await toggleFavorite(storeId);
    if (res === 'unauthenticated') {
      Alert.alert(
        'Chưa đăng nhập',
        'Đăng nhập ở tab Tài khoản để lưu quán yêu thích nhé.',
        [
          { text: 'Để sau', style: 'cancel' },
          { text: 'Đăng nhập', onPress: () => router.push('/(tabs)/account') },
        ]
      );
    } else if (res === 'error') {
      Alert.alert('Lỗi', 'Không cập nhật được yêu thích.');
    }
  };

  const handleOpenDirections = (store: Store) => {
    const url = buildGoogleMapsDirectionUrl(store);
    Linking.openURL(url).catch(() =>
      Alert.alert('Lỗi', 'Không mở được ứng dụng Google Maps.')
    );
  };

  const activeCategory = categories.find((c) => c.slug === categorySlug);
  const currentSubs = activeCategory
    ? subcategories.filter((sc) => sc.category_id === activeCategory.id)
    : [];

  const subMap: Record<string, Subcategory> = {};
  subcategories.forEach((sc) => {
    subMap[sc.slug] = sc;
  });

  const renderStoreItem = ({ item }: { item: Store }) => {
    const isClosed = item.status === 'closed';
    const isFav = favoriteIds.has(item.id);
    const photos = getStorePhotos(item);
    const areaText = formatAreaText(item);
    const distText = formatDistance(item.distance_km);
    const reviewCount = Number(item.review_count || 0);
    const avgRating = Number(item.avg_rating || 0);

    // Lọc bỏ tag trùng lặp (ví dụ "Váy xinh" vừa là danh mục chính vừa là tag phụ)
    const rawSubs: string[] = Array.isArray(item.sub_types) ? item.sub_types : [];
    const seenNames = new Set<string>();
    if (item.category_name) seenNames.add(normalizeText(item.category_name));
    const uniqueSubs = Array.from(new Set(rawSubs)).filter((slug) => {
      const sc = subMap[slug];
      if (!sc) return false;
      const key = normalizeText(sc.name);
      if (!key || seenNames.has(key)) return false;
      seenNames.add(key);
      return true;
    });

    return (
      <Pressable
        style={({ pressed }) => [
          styles.card,
          isClosed && styles.cardClosed,
          pressed && styles.cardPressed,
        ]}
        onPress={() =>
          router.push({ pathname: '/store/[id]', params: { id: item.id } })
        }
      >
        <View style={styles.cardTop}>
          <View style={styles.thumbWrap}>
            {photos.length > 0 ? (
              <Image source={{ uri: photos[0] }} style={styles.thumbImg} resizeMode="cover" />
            ) : (
              <View style={styles.thumbPlaceholder}>
                <View style={styles.thumbInnerCircle}>
                  <Text style={styles.thumbEmoji}>{getStoreThumbEmoji(item)}</Text>
                </View>
              </View>
            )}
            {photos.length > 1 && (
              <View style={styles.photoCountBadge}>
                <Ionicons name="images-outline" size={11} color="#FFFFFF" />
                <Text style={styles.photoCountText}>{photos.length}</Text>
              </View>
            )}
            {reviewCount > 0 && (
              <View style={styles.ratingOverlay}>
                <Ionicons name="star" size={10} color={THEME.accent} />
                <Text style={styles.ratingOverlayText}>
                  {formatRating(avgRating)}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.cardInfo}>
            <View style={styles.titleRow}>
              <Text style={styles.storeName} numberOfLines={2}>
                {item.name}
              </Text>
              {!isClosed && (
                <TouchableOpacity
                  style={[styles.favCircle, isFav && styles.favCircleActive]}
                  onPress={() => handleToggleFav(item.id)}
                  activeOpacity={0.75}
                  hitSlop={8}
                >
                  <Ionicons
                    name={isFav ? 'heart' : 'heart-outline'}
                    size={18}
                    color={isFav ? THEME.primary : THEME.textMuted}
                  />
                </TouchableOpacity>
              )}
            </View>

            {!!areaText && (
              <View style={styles.metaRow}>
                <Ionicons name="location-sharp" size={13} color={THEME.primary} />
                <Text style={styles.storeArea} numberOfLines={1}>
                  {areaText}
                </Text>
              </View>
            )}

            <Text style={styles.storeAddress} numberOfLines={2}>
              {item.address_text}
            </Text>

            <View style={styles.badgesRow}>
              {isClosed && (
                <View style={[styles.badge, styles.badgeErr]}>
                  <Text style={styles.badgeErrText}>Đã đóng cửa</Text>
                </View>
              )}
              {!!item.category_name && (
                <View style={[styles.badge, styles.badgeCat]}>
                  <Text style={styles.badgeCatText}>{item.category_name}</Text>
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
              {!!distText && (
                <View style={[styles.badge, styles.badgeDist]}>
                  <Ionicons name="walk-outline" size={11} color="#0F766E" />
                  <Text style={styles.badgeDistText}>{distText}</Text>
                </View>
              )}
              {reviewCount > 0 && (
                <Text style={styles.reviewCountText}>({reviewCount} đánh giá)</Text>
              )}
            </View>
          </View>
        </View>

        {!!item.direction_note && (
          <View style={styles.directionNoteBox}>
            <Ionicons name="compass-outline" size={14} color={THEME.accent} />
            <Text style={styles.directionNote} numberOfLines={2}>
              {item.direction_note}
            </Text>
          </View>
        )}

        <View style={styles.cardFooter}>
          <View style={styles.priceWrap}>
            {item.price_range ? (
              <View style={styles.pricePill}>
                <Ionicons name="pricetag-outline" size={12} color={THEME.textMuted} />
                <Text style={styles.priceText}>{item.price_range}</Text>
              </View>
            ) : (
              <Text style={styles.detailHint}>Chạm xem chi tiết</Text>
            )}
          </View>

          <TouchableOpacity
            style={styles.btnDirection}
            onPress={() => handleOpenDirections(item)}
            activeOpacity={0.85}
          >
            <Ionicons name="navigate" size={14} color="#FFFFFF" />
            <Text style={styles.btnDirectionText}>Chỉ đường</Text>
          </TouchableOpacity>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logoFrame}>
            <Image
              source={require('../../../assets/images/icon.png')}
              style={styles.logo}
              resizeMode="cover"
            />
          </View>
          <View style={styles.brandTextWrap}>
            <Text style={styles.brandTitle}>HTH</Text>
            <Text style={styles.brandSubtitle} numberOfLines={1}>
              {gpsCoords
                ? 'Đang gợi ý quanh vị trí của bạn'
                : 'Ăn vặt, đồ cá nhân & thuê váy'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.gpsBtn, gpsCoords && styles.gpsBtnActive]}
            onPress={gpsCoords ? handleClearGps : handleUseGps}
            disabled={locLoading}
            activeOpacity={0.8}
          >
            {locLoading ? (
              <ActivityIndicator size="small" color={THEME.primary} />
            ) : (
              <>
                <Ionicons
                  name={gpsCoords ? 'close-circle' : 'locate'}
                  size={15}
                  color={gpsCoords ? THEME.primary : '#92400E'}
                />
                <Text style={[styles.gpsBtnText, gpsCoords && styles.gpsBtnTextActive]}>
                  {gpsCoords ? 'Tắt GPS' : 'Gần tôi'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={18} color={THEME.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm tên quán, món ăn, đường, phường..."
            placeholderTextColor="#9A9086"
            value={keyword}
            onChangeText={setKeyword}
            returnKeyType="search"
          />
          {keyword.length > 0 && (
            <TouchableOpacity onPress={() => setKeyword('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color="#9A9086" />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          <TouchableOpacity
            style={[styles.chip, categorySlug === '' && styles.chipActive]}
            onPress={() => {
              setCategorySlug('');
              setSubTypes([]);
            }}
            activeOpacity={0.8}
          >
            <Text style={[styles.chipText, categorySlug === '' && styles.chipTextActive]}>
              Tất cả
            </Text>
          </TouchableOpacity>
          {categories.map((cat) => {
            const active = categorySlug === cat.slug;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => {
                  setCategorySlug(cat.slug);
                  setSubTypes([]);
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {getCategoryEmoji(cat.icon)} {cat.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {currentSubs.length > 0 && activeCategory && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScrollSub}
          >
            <TouchableOpacity
              style={[styles.chipSub, subTypes.length === 0 && styles.chipSubActive]}
              onPress={() => setSubTypes([])}
            >
              <Text
                style={[
                  styles.chipSubText,
                  subTypes.length === 0 && styles.chipSubTextActive,
                ]}
              >
                Tất cả {activeCategory.name}
              </Text>
            </TouchableOpacity>
            {currentSubs.map((sc) => {
              const active = subTypes.length === 1 && subTypes[0] === sc.slug;
              return (
                <TouchableOpacity
                  key={sc.id}
                  style={[styles.chipSub, active && styles.chipSubActive]}
                  onPress={() => setSubTypes([sc.slug])}
                >
                  <Text style={[styles.chipSubText, active && styles.chipSubTextActive]}>
                    {getCategoryEmoji(sc.icon)} {sc.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
            {categorySlug === 'do-an' && (
              <TouchableOpacity
                style={[
                  styles.chipSub,
                  subTypes.includes('do-nuong') &&
                    subTypes.includes('lau') &&
                    styles.chipSubActive,
                ]}
                onPress={() => setSubTypes(['do-nuong', 'lau'])}
              >
                <Text
                  style={[
                    styles.chipSubText,
                    subTypes.includes('do-nuong') &&
                      subTypes.includes('lau') &&
                      styles.chipSubTextActive,
                  ]}
                >
                  🔥 Nướng &amp; Lẩu
                </Text>
              </TouchableOpacity>
            )}
            {categorySlug === 'vay-xinh' && (
              <TouchableOpacity
                style={[
                  styles.chipSub,
                  subTypes.includes('vay-xinh') &&
                    subTypes.includes('ao-dai') &&
                    styles.chipSubActive,
                ]}
                onPress={() => setSubTypes(['vay-xinh', 'ao-dai'])}
              >
                <Text
                  style={[
                    styles.chipSubText,
                    subTypes.includes('vay-xinh') &&
                      subTypes.includes('ao-dai') &&
                      styles.chipSubTextActive,
                  ]}
                >
                  👗 Váy &amp; Áo dài
                </Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        )}

        <View style={styles.sortRow}>
          <Text style={styles.countText}>
            {loading ? 'Đang tải...' : `${totalCount} địa chỉ`}
          </Text>
          <View style={styles.sortBtns}>
            <TouchableOpacity
              style={[styles.sortPill, sortBy === 'default' && styles.sortPillActive]}
              onPress={() => setSortBy('default')}
            >
              <Text
                style={[
                  styles.sortPillText,
                  sortBy === 'default' && styles.sortPillTextActive,
                ]}
              >
                Mặc định
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.sortPill,
                sortBy === 'distance' && gpsCoords && styles.sortPillActive,
              ]}
              onPress={handleSortDistance}
            >
              <Text
                style={[
                  styles.sortPillText,
                  sortBy === 'distance' && gpsCoords && styles.sortPillTextActive,
                ]}
              >
                Gần nhất
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sortPill, sortBy === 'rating' && styles.sortPillActive]}
              onPress={() => setSortBy('rating')}
            >
              <Text
                style={[
                  styles.sortPillText,
                  sortBy === 'rating' && styles.sortPillTextActive,
                ]}
              >
                Đánh giá cao
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {errorMsg ? (
        <View style={styles.centerBox}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="cloud-offline-outline" size={32} color={THEME.danger} />
          </View>
          <Text style={styles.errorText}>{errorMsg}</Text>
          <TouchableOpacity
            style={styles.centerBtn}
            onPress={() => fetchStores(0, false)}
            activeOpacity={0.85}
          >
            <Text style={styles.centerBtnText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : loading && stores.length === 0 ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={THEME.primary} />
          <Text style={styles.mutedText}>Đang tải danh sách quán...</Text>
        </View>
      ) : (
        <FlatList
          data={stores}
          keyExtractor={(item) => item.id}
          renderItem={renderStoreItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={THEME.primary}
              colors={[THEME.primary]}
              onRefresh={() => {
                setRefreshing(true);
                fetchStores(0, false);
              }}
            />
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (!loading && !loadingMore && stores.length < totalCount) {
              fetchStores(stores.length, true);
            }
          }}
          ListEmptyComponent={
            <View style={styles.centerBox}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="search-outline" size={30} color={THEME.primary} />
              </View>
              <Text style={styles.emptyTitle}>Không tìm thấy quán phù hợp</Text>
              <Text style={styles.mutedText}>
                Thử đổi từ khóa khác hoặc bỏ bớt bộ lọc danh mục nhé.
              </Text>
              <TouchableOpacity
                style={styles.centerBtn}
                onPress={() => router.push('/(tabs)/add')}
                activeOpacity={0.85}
              >
                <Text style={styles.centerBtnText}>Đề xuất quán mới</Text>
              </TouchableOpacity>
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={THEME.primary} />
              </View>
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: THEME.bg },
  header: {
    backgroundColor: THEME.surface,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    gap: 10,
    elevation: 2,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoFrame: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: '#FDE68A',
    overflow: 'hidden',
  },
  logo: { width: '100%', height: '100%' },
  brandTextWrap: { flex: 1 },
  brandTitle: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '900',
    color: THEME.text,
    letterSpacing: 0.3,
    includeFontPadding: false,
  },
  brandSubtitle: {
    fontSize: 12,
    lineHeight: 16,
    color: THEME.textMuted,
    marginTop: 1,
    includeFontPadding: false,
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FCD34D',
    backgroundColor: THEME.accentSoft,
  },
  gpsBtnActive: {
    backgroundColor: THEME.primarySoft,
    borderColor: '#F9A8D4',
  },
  gpsBtnText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    color: '#92400E',
    includeFontPadding: false,
  },
  gpsBtnTextActive: { color: THEME.primary },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.surfaceAlt,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 14,
    paddingHorizontal: 13,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: THEME.text,
    includeFontPadding: false,
    paddingVertical: 0,
  },
  chipsScroll: { gap: 8, paddingVertical: 1 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: THEME.surfaceAlt,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  chipActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  chipText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: THEME.text,
    includeFontPadding: false,
  },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  chipsScrollSub: { gap: 6, paddingBottom: 2 },
  chipSub: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  chipSubActive: {
    backgroundColor: '#D97706',
    borderColor: '#D97706',
  },
  chipSubText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: '#92400E',
    includeFontPadding: false,
  },
  chipSubTextActive: { color: '#FFFFFF' },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  countText: {
    fontSize: 12,
    lineHeight: 17,
    color: THEME.textMuted,
    fontWeight: '700',
    includeFontPadding: false,
  },
  sortBtns: { flexDirection: 'row', gap: 6 },
  sortPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: THEME.surfaceAlt,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  sortPillActive: {
    backgroundColor: THEME.primarySoft,
    borderColor: THEME.primary,
  },
  sortPillText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    color: THEME.textMuted,
    includeFontPadding: false,
  },
  sortPillTextActive: { color: THEME.primary, fontWeight: '700' },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 36,
    gap: 12,
  },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 20,
    padding: 13,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 10,
    elevation: 2,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  cardClosed: { opacity: 0.72 },
  cardPressed: { opacity: 0.94, transform: [{ scale: 0.99 }] },
  cardTop: { flexDirection: 'row', gap: 12 },
  thumbWrap: { width: 88, height: 88, position: 'relative' },
  thumbImg: {
    width: 88,
    height: 88,
    borderRadius: 15,
    backgroundColor: THEME.surfaceAlt,
  },
  thumbPlaceholder: {
    width: 88,
    height: 88,
    borderRadius: 15,
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbInnerCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbEmoji: { fontSize: 28 },
  photoCountBadge: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(31, 26, 23, 0.78)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  photoCountText: {
    fontSize: 10,
    lineHeight: 13,
    color: '#FFFFFF',
    fontWeight: '700',
    includeFontPadding: false,
  },
  ratingOverlay: {
    position: 'absolute',
    left: 5,
    top: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  ratingOverlayText: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '800',
    color: THEME.text,
    includeFontPadding: false,
  },
  cardInfo: { flex: 1, gap: 4 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  storeName: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '800',
    color: THEME.text,
    includeFontPadding: false,
  },
  favCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: THEME.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favCircleActive: {
    backgroundColor: THEME.primarySoft,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  storeArea: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    color: THEME.primary,
    includeFontPadding: false,
  },
  storeAddress: {
    fontSize: 12,
    lineHeight: 17,
    color: THEME.textMuted,
    includeFontPadding: false,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  badgeCat: { backgroundColor: THEME.primarySoft },
  badgeCatText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    color: THEME.primary,
    includeFontPadding: false,
  },
  badgeSub: { backgroundColor: THEME.accentSoft },
  badgeSubText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    color: '#92400E',
    includeFontPadding: false,
  },
  badgeDist: { backgroundColor: '#CCFBF1' },
  badgeDistText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    color: '#0F766E',
    includeFontPadding: false,
  },
  badgeErr: { backgroundColor: THEME.dangerSoft },
  badgeErrText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    color: THEME.danger,
    includeFontPadding: false,
  },
  reviewCountText: {
    fontSize: 11,
    lineHeight: 14,
    color: THEME.textMuted,
    includeFontPadding: false,
  },
  directionNoteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: THEME.bg,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  directionNote: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: THEME.textMuted,
    includeFontPadding: false,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 2,
    borderTopWidth: 1,
    borderTopColor: '#F4EFE7',
  },
  priceWrap: { flex: 1 },
  pricePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.surfaceAlt,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  priceText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    color: THEME.text,
    includeFontPadding: false,
  },
  detailHint: {
    fontSize: 12,
    lineHeight: 16,
    color: '#9A9086',
    includeFontPadding: false,
  },
  btnDirection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.primary,
    paddingVertical: 9,
    paddingHorizontal: 15,
    borderRadius: 999,
  },
  btnDirectionText: {
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '700',
    includeFontPadding: false,
  },
  centerBox: {
    flex: 1,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '800',
    color: THEME.text,
    textAlign: 'center',
  },
  centerBtn: {
    alignSelf: 'center',
    backgroundColor: THEME.primary,
    paddingVertical: 12,
    paddingHorizontal: 26,
    borderRadius: 999,
    marginTop: 6,
  },
  centerBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    includeFontPadding: false,
  },
  mutedText: { fontSize: 14, lineHeight: 20, color: THEME.textMuted, textAlign: 'center' },
  errorText: { fontSize: 14, lineHeight: 20, color: THEME.danger, textAlign: 'center' },
  footerLoader: { paddingVertical: 18, alignItems: 'center' },
});