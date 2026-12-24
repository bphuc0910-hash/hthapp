import { COLORS, PAGE_SIZE } from '@/constants/config';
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
    const subs: string[] = Array.isArray(item.sub_types) ? item.sub_types : [];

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
                <Text style={styles.thumbEmoji}>{getStoreThumbEmoji(item)}</Text>
              </View>
            )}
            {photos.length > 1 && (
              <View style={styles.photoCountBadge}>
                <Text style={styles.photoCountText}>📷 {photos.length}</Text>
              </View>
            )}
          </View>

          <View style={styles.cardInfo}>
            <Text style={styles.storeName} numberOfLines={2}>
              {item.name}
            </Text>
            {!!areaText && (
              <Text style={styles.storeArea} numberOfLines={1}>
                📍 {areaText}
              </Text>
            )}
            <Text style={styles.storeAddress} numberOfLines={2}>
              {item.address_text}
            </Text>
            <View style={styles.badgesRow}>
              {reviewCount > 0 && (
                <View style={[styles.badge, styles.badgeRating]}>
                  <Text style={styles.badgeRatingText}>
                    ⭐ {formatRating(avgRating)} ({reviewCount})
                  </Text>
                </View>
              )}
              {!!distText && (
                <View style={[styles.badge, styles.badgeInfo]}>
                  <Text style={styles.badgeInfoText}>📏 {distText}</Text>
                </View>
              )}
              {!!item.category_name && (
                <View style={[styles.badge, styles.badgeCat]}>
                  <Text style={styles.badgeCatText}>{item.category_name}</Text>
                </View>
              )}
              {subs.map((slug) => {
                const sc = subMap[slug];
                if (!sc) return null;
                return (
                  <View key={slug} style={[styles.badge, styles.badgeSub]}>
                    <Text style={styles.badgeSubText}>
                      {getCategoryEmoji(sc.icon)} {sc.name}
                    </Text>
                  </View>
                );
              })}
              {isClosed && (
                <View style={[styles.badge, styles.badgeErr]}>
                  <Text style={styles.badgeErrText}>Đã đóng cửa</Text>
                </View>
              )}
              {!!item.price_range && (
                <View style={[styles.badge, styles.badgeNeutral]}>
                  <Text style={styles.badgeNeutralText}>{item.price_range}</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {!!item.direction_note && (
          <Text style={styles.directionNote} numberOfLines={2}>
            🧭 {item.direction_note}
          </Text>
        )}

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.btnPrimary}
            onPress={() => handleOpenDirections(item)}
            activeOpacity={0.85}
          >
            <Text style={styles.btnPrimaryText}>Chỉ đường</Text>
          </TouchableOpacity>
          {!isClosed && (
            <TouchableOpacity
              style={styles.btnFav}
              onPress={() => handleToggleFav(item.id)}
              activeOpacity={0.8}
            >
              <Text style={styles.btnFavText}>{isFav ? '❤️' : '🤍'}</Text>
            </TouchableOpacity>
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Image
            source={require('../../../assets/images/icon.png')}
            style={styles.logo}
            resizeMode="cover"
          />
          <View style={styles.brandTextWrap}>
            <Text style={styles.brandTitle}>HTH</Text>
            <Text style={styles.brandSubtitle}>
              {gpsCoords ? 'Đang gợi ý xung quanh vị trí của bạn' : 'Ăn vặt, đồ cá nhân & thuê váy'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.gpsBtn, gpsCoords && styles.gpsBtnActive]}
            onPress={gpsCoords ? handleClearGps : handleUseGps}
            disabled={locLoading}
          >
            {locLoading ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <Text style={[styles.gpsBtnText, gpsCoords && styles.gpsBtnTextActive]}>
                {gpsCoords ? '✕ GPS' : '🧭 Gần tôi'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.searchWrap}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm tên quán, món ăn, đường, phường..."
            placeholderTextColor={COLORS.muted}
            value={keyword}
            onChangeText={setKeyword}
            returnKeyType="search"
          />
          {keyword.length > 0 && (
            <TouchableOpacity onPress={() => setKeyword('')} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>✕</Text>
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
                style={[styles.chipSubText, subTypes.length === 0 && styles.chipSubTextActive]}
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
                  🔥🍲 Nướng &amp; Lẩu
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
                  👗🌸 Váy &amp; Áo dài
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
                style={[styles.sortPillText, sortBy === 'default' && styles.sortPillTextActive]}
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
                style={[styles.sortPillText, sortBy === 'rating' && styles.sortPillTextActive]}
              >
                Đánh giá cao
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {errorMsg ? (
        <View style={styles.centerBox}>
          <Text style={styles.errorText}>{errorMsg}</Text>
          <TouchableOpacity style={styles.btnPrimary} onPress={() => fetchStores(0, false)}>
            <Text style={styles.btnPrimaryText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : loading && stores.length === 0 ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.mutedText}>Đang tải danh sách quán...</Text>
        </View>
      ) : (
        <FlatList
          data={stores}
          keyExtractor={(item) => item.id}
          renderItem={renderStoreItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={COLORS.primary}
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
              <Text style={styles.mutedText}>Không tìm thấy quán phù hợp.</Text>
              <TouchableOpacity
                style={styles.btnPrimary}
                onPress={() => router.push('/(tabs)/add')}
              >
                <Text style={styles.btnPrimaryText}>Thêm quán này ngay</Text>
              </TouchableOpacity>
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={COLORS.primary} />
              </View>
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 8,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 38, height: 38, borderRadius: 10, backgroundColor: COLORS.cream },
  brandTextWrap: { flex: 1 },
  brandTitle: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  brandSubtitle: { fontSize: 12, color: COLORS.muted, marginTop: 1 },
  gpsBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  gpsBtnActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  gpsBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  gpsBtnTextActive: { color: COLORS.primary },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: { fontSize: 15, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 15, color: COLORS.text },
  clearBtn: { padding: 4 },
  clearBtnText: { fontSize: 14, color: COLORS.muted, fontWeight: '700' },
  chipsScroll: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.white },
  chipsScrollSub: { gap: 6, paddingBottom: 2 },
  chipSub: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: '#fed7aa',
  },
  chipSubActive: { backgroundColor: COLORS.amberDark, borderColor: COLORS.amberDark },
  chipSubText: { fontSize: 12, fontWeight: '600', color: '#9a3412' },
  chipSubTextActive: { color: COLORS.white },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  countText: { fontSize: 12, color: COLORS.muted, fontWeight: '600' },
  sortBtns: { flexDirection: 'row', gap: 6 },
  sortPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sortPillActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  sortPillText: { fontSize: 11, fontWeight: '600', color: COLORS.muted },
  sortPillTextActive: { color: COLORS.primary },
  listContent: { padding: 14, gap: 12, paddingBottom: 24 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  cardClosed: { opacity: 0.72 },
  cardPressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  cardTop: { flexDirection: 'row', gap: 12 },
  thumbWrap: { width: 82, height: 82, position: 'relative' },
  thumbImg: { width: 82, height: 82, borderRadius: 12, backgroundColor: COLORS.cream },
  thumbPlaceholder: {
    width: 82,
    height: 82,
    borderRadius: 12,
    backgroundColor: COLORS.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbEmoji: { fontSize: 32 },
  photoCountBadge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    backgroundColor: 'rgba(15,23,42,0.72)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
  },
  photoCountText: { fontSize: 10, color: COLORS.white, fontWeight: '700' },
  cardInfo: { flex: 1, gap: 3 },
  storeName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  storeArea: { fontSize: 12, fontWeight: '600', color: COLORS.primaryDark },
  storeAddress: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18 },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 3 },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  badgeRating: { backgroundColor: COLORS.warnBg },
  badgeRatingText: { fontSize: 11, fontWeight: '700', color: COLORS.warnText },
  badgeInfo: { backgroundColor: COLORS.infoBg },
  badgeInfoText: { fontSize: 11, fontWeight: '600', color: COLORS.infoText },
  badgeCat: { backgroundColor: COLORS.primarySoft },
  badgeCatText: { fontSize: 11, fontWeight: '600', color: COLORS.primaryDark },
  badgeSub: { backgroundColor: COLORS.cream },
  badgeSubText: { fontSize: 11, fontWeight: '600', color: '#9a3412' },
  badgeErr: { backgroundColor: COLORS.errBg },
  badgeErrText: { fontSize: 11, fontWeight: '700', color: COLORS.errText },
  badgeNeutral: { backgroundColor: COLORS.bg, borderWidth: 1, borderColor: COLORS.border },
  badgeNeutralText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  directionNote: {
    fontSize: 12,
    color: COLORS.textSecondary,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btnPrimary: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnPrimaryText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  btnFav: {
    width: 44,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnFavText: { fontSize: 18 },
  centerBox: {
    flex: 1,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  mutedText: { fontSize: 14, color: COLORS.muted, textAlign: 'center' },
  errorText: { fontSize: 14, color: COLORS.errText, textAlign: 'center' },
  footerLoader: { paddingVertical: 16, alignItems: 'center' },
});