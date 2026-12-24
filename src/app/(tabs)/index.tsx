import { SakuraBackdrop } from '@/components/SakuraBackdrop';
import { PAGE_SIZE } from '@/constants/config';
import { SAKURA_UI, THEME } from '@/constants/theme';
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
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Modal,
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

  const [filterVisible, setFilterVisible] = useState(false);
  const [draftSortBy, setDraftSortBy] = useState<SortMode>('default');
  const [draftCategorySlug, setDraftCategorySlug] = useState('');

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

  const handleSortDistance = () => {
    if (!gpsCoords) {
      handleUseGps();
      return;
    }
    setSortBy('distance');
  };

  const handleOpenFilter = () => {
    setDraftSortBy(sortBy);
    setDraftCategorySlug(categorySlug);
    setFilterVisible(true);
  };

  const handleApplyFilters = async () => {
    const nextCategory = draftCategorySlug;
    const nextSort = draftSortBy;

    setFilterVisible(false);

    if (nextCategory !== categorySlug) {
      setCategorySlug(nextCategory);
      setSubTypes([]);
    }

    if (nextSort === 'distance' && !gpsCoords) {
      setLocLoading(true);
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(
            'Chưa có quyền vị trí',
            'Hãy cho phép quyền vị trí trong Cài đặt để tìm quán gần bạn.'
          );
          setSortBy('default');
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
        setSortBy('default');
      } finally {
        setLocLoading(false);
      }
      return;
    }

    setSortBy(nextSort);
  };

  const handleResetFilters = () => {
    setKeyword('');
    setCategorySlug('');
    setSubTypes([]);
    setSortBy('default');
    setDraftCategorySlug('');
    setDraftSortBy('default');
    setFilterVisible(false);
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
        {/* Chùm hoa trang trí góc dưới trái nằm dưới chữ */}
        <Image
          source={require('../../../assets/images/sakura-cluster.png')}
          style={styles.cornerFlowerLeft}
          resizeMode="contain"
          pointerEvents="none"
        />

        <View style={styles.cardInner}>
          <View style={styles.cardTop}>
            <View style={styles.thumbWrap}>
              {photos.length > 0 ? (
                <Image
                  source={{ uri: photos[0] }}
                  style={styles.thumbImg}
                  resizeMode="cover"
                />
              ) : (
                <LinearGradient
                  colors={['#FDEBF2', '#FFF4D8']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.thumbPlaceholder}
                >
                  <View style={styles.thumbInnerCircle}>
                    <Text style={styles.thumbEmoji}>{getStoreThumbEmoji(item)}</Text>
                  </View>
                </LinearGradient>
              )}
              {photos.length > 1 && (
                <View style={styles.photoCountBadge}>
                  <Ionicons name="images-outline" size={11} color="#FFFFFF" />
                  <Text style={styles.photoCountText}>{photos.length}</Text>
                </View>
              )}
              {reviewCount > 0 && (
                <View style={styles.ratingOverlay}>
                  <Ionicons name="star" size={11} color={THEME.accent} />
                  <Text style={styles.ratingOverlayText}>
                    {String(formatRating(avgRating)).replace(',', '.')}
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
                      color={isFav ? THEME.primary : '#9F3C66'}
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
                    <Ionicons name="walk-outline" size={11} color={THEME.mintText} />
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
              <Ionicons name="checkmark-circle" size={15} color={THEME.accent} />
              <Text style={styles.directionNote} numberOfLines={2}>
                {item.direction_note}
              </Text>
            </View>
          )}

          <View style={styles.cardFooter}>
            <View style={styles.priceWrap}>
              {item.price_range ? (
                <View style={styles.pricePill}>
                  <Ionicons name="pricetag-outline" size={13} color={THEME.primary} />
                  <Text style={styles.priceText}>{item.price_range}</Text>
                </View>
              ) : (
                <Text style={styles.detailHint}>Chạm xem chi tiết</Text>
              )}
            </View>

            <TouchableOpacity
              onPress={() => handleOpenDirections(item)}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={[THEME.primaryStart, THEME.primaryEnd]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.btnDirection}
              >
                <Ionicons name="navigate" size={14} color="#FFFFFF" />
                <Text style={styles.btnDirectionText}>Chỉ đường</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <SakuraBackdrop>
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

            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={19} color="#634B57" />
              <TextInput
                style={styles.searchInput}
                placeholder="Tìm tên quán, món ăn, đường, phường..."
                placeholderTextColor="#9D8390"
                value={keyword}
                onChangeText={setKeyword}
                returnKeyType="search"
              />
              {keyword.length > 0 && (
                <TouchableOpacity onPress={() => setKeyword('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color="#B593A3" />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.filterBtn}
                onPress={handleOpenFilter}
                activeOpacity={0.8}
                hitSlop={6}
              >
                <Ionicons name="options-outline" size={17} color={THEME.primary} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}
          >
            <TouchableOpacity
              onPress={() => {
                setCategorySlug('');
                setSubTypes([]);
              }}
              activeOpacity={0.85}
            >
              {categorySlug === '' ? (
                <LinearGradient
                  colors={[THEME.primaryStart, THEME.primaryEnd]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.chip, styles.chipActive]}
                >
                  <Ionicons name="grid" size={15} color="#FFFFFF" />
                  <Text style={styles.chipTextActive}>Tất cả</Text>
                </LinearGradient>
              ) : (
                <View style={styles.chip}>
                  <Ionicons name="grid-outline" size={15} color={THEME.primary} />
                  <Text style={styles.chipText}>Tất cả</Text>
                </View>
              )}
            </TouchableOpacity>

            {categories.map((cat) => {
              const active = categorySlug === cat.slug;
              return (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => {
                    setCategorySlug(cat.slug);
                    setSubTypes([]);
                  }}
                  activeOpacity={0.85}
                >
                  {active ? (
                    <LinearGradient
                      colors={[THEME.primaryStart, THEME.primaryEnd]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={[styles.chip, styles.chipActive]}
                    >
                      <Text style={styles.chipEmoji}>{getCategoryEmoji(cat.icon)}</Text>
                      <Text style={styles.chipTextActive}>{cat.name}</Text>
                    </LinearGradient>
                  ) : (
                    <View style={styles.chip}>
                      <Text style={styles.chipEmoji}>{getCategoryEmoji(cat.icon)}</Text>
                      <Text style={styles.chipText}>{cat.name}</Text>
                    </View>
                  )}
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
                    <Text
                      style={[styles.chipSubText, active && styles.chipSubTextActive]}
                    >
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
            <View style={styles.countWrap}>
              <Ionicons name="location-sharp" size={14} color={THEME.primary} />
              <Text style={styles.countText}>
                {loading ? 'Đang tải...' : `${totalCount} địa chỉ`}
              </Text>
            </View>
            <View style={styles.sortBtns}>
              <TouchableOpacity
                style={[
                  styles.sortPill,
                  sortBy === 'default' && styles.sortPillActive,
                ]}
                onPress={() => setSortBy('default')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="star"
                  size={12}
                  color={sortBy === 'default' ? THEME.primary : '#B399A6'}
                />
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
                disabled={locLoading}
                activeOpacity={0.8}
              >
                {locLoading ? (
                  <ActivityIndicator
                    size="small"
                    color={THEME.primary}
                    style={styles.sortSpinner}
                  />
                ) : (
                  <Ionicons
                    name="time-outline"
                    size={12}
                    color={
                      sortBy === 'distance' && gpsCoords ? THEME.primary : '#8F7783'
                    }
                  />
                )}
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
                style={[
                  styles.sortPill,
                  sortBy === 'rating' && styles.sortPillActive,
                ]}
                onPress={() => setSortBy('rating')}
                activeOpacity={0.8}
              >
                <Ionicons name="star" size={12} color={THEME.accent} />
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
              onPress={() => fetchStores(0, false)}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={[THEME.primaryStart, THEME.primaryEnd]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.centerBtn}
              >
                <Text style={styles.centerBtnText}>Thử lại</Text>
              </LinearGradient>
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
            contentContainerStyle={[
              styles.listContent,
              stores.length === 0 && styles.listContentEmpty,
            ]}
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
                  onPress={() => router.push('/(tabs)/add')}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={[THEME.primaryStart, THEME.primaryEnd]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.centerBtn}
                  >
                    <Text style={styles.centerBtnText}>Đề xuất quán mới</Text>
                  </LinearGradient>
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

        {/* Modal lọc nhanh ở chính giữa màn hình - chỉ áp dụng khi bấm Áp dụng */}
        <Modal
          visible={filterVisible}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setFilterVisible(false)}
        >
          <View style={styles.modalBackdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setFilterVisible(false)}
            />
            <View style={styles.modalSheet}>
              <ScrollView
                showsVerticalScrollIndicator={false}
                bounces={false}
                contentContainerStyle={styles.modalScrollContent}
              >
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Bộ lọc nhanh</Text>
                  <TouchableOpacity
                    onPress={() => setFilterVisible(false)}
                    hitSlop={8}
                  >
                    <Ionicons name="close" size={22} color={THEME.textMuted} />
                  </TouchableOpacity>
                </View>

                <Text style={styles.modalLabel}>Sắp xếp theo</Text>
                <View style={styles.modalRowWrap}>
                  <TouchableOpacity
                    style={[
                      styles.modalChip,
                      draftSortBy === 'default' && styles.modalChipActive,
                    ]}
                    onPress={() => setDraftSortBy('default')}
                  >
                    <Text
                      style={[
                        styles.modalChipText,
                        draftSortBy === 'default' && styles.modalChipTextActive,
                      ]}
                    >
                      Mặc định
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.modalChip,
                      draftSortBy === 'distance' && styles.modalChipActive,
                    ]}
                    onPress={() => setDraftSortBy('distance')}
                  >
                    <Text
                      style={[
                        styles.modalChipText,
                        draftSortBy === 'distance' && styles.modalChipTextActive,
                      ]}
                    >
                      Gần nhất
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.modalChip,
                      draftSortBy === 'rating' && styles.modalChipActive,
                    ]}
                    onPress={() => setDraftSortBy('rating')}
                  >
                    <Text
                      style={[
                        styles.modalChipText,
                        draftSortBy === 'rating' && styles.modalChipTextActive,
                      ]}
                    >
                      Đánh giá cao
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.modalLabel}>Danh mục</Text>
                <View style={styles.modalRowWrap}>
                  <TouchableOpacity
                    style={[
                      styles.modalChip,
                      draftCategorySlug === '' && styles.modalChipActive,
                    ]}
                    onPress={() => setDraftCategorySlug('')}
                  >
                    <Text
                      style={[
                        styles.modalChipText,
                        draftCategorySlug === '' && styles.modalChipTextActive,
                      ]}
                    >
                      Tất cả
                    </Text>
                  </TouchableOpacity>
                  {categories.map((cat) => {
                    const active = draftCategorySlug === cat.slug;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[styles.modalChip, active && styles.modalChipActive]}
                        onPress={() => setDraftCategorySlug(cat.slug)}
                      >
                        <Text
                          style={[
                            styles.modalChipText,
                            active && styles.modalChipTextActive,
                          ]}
                        >
                          {getCategoryEmoji(cat.icon)} {cat.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.modalResetBtn}
                    onPress={handleResetFilters}
                  >
                    <Text style={styles.modalResetText}>Xóa bộ lọc</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ flex: 1 }}
                    onPress={handleApplyFilters}
                    activeOpacity={0.85}
                  >
                    <LinearGradient
                      colors={[THEME.primaryStart, THEME.primaryEnd]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.modalApplyBtn}
                    >
                      <Text style={styles.modalApplyText}>Áp dụng</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </SakuraBackdrop>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: 'transparent' },
  header: {
    backgroundColor: 'transparent',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
    gap: 10,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoFrame: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FFFBEF',
    borderWidth: 1.5,
    borderColor: THEME.logoBorder,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  logo: { width: '100%', height: '100%' },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(244, 207, 224, 0.85)',
    borderRadius: SAKURA_UI.inputRadius,
    paddingLeft: 12,
    paddingRight: 6,
    height: 48,
    elevation: 3,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: THEME.text,
    includeFontPadding: false,
    paddingVertical: 0,
  },
  filterBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsScroll: { gap: 8, paddingVertical: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: SAKURA_UI.pillRadius,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(244, 207, 224, 0.7)',
    elevation: 2,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  chipActive: {
    borderWidth: 0,
    elevation: 4,
    shadowColor: THEME.primary,
    shadowOpacity: 0.25,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
  },
  chipEmoji: { fontSize: 14 },
  chipText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    color: THEME.text,
    includeFontPadding: false,
  },
  chipTextActive: {
    fontSize: 13,
    lineHeight: 17,
    color: '#FFFFFF',
    fontWeight: '700',
    includeFontPadding: false,
  },
  chipsScrollSub: { gap: 6, paddingBottom: 2 },
  chipSub: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: SAKURA_UI.pillRadius,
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
    paddingTop: 2,
  },
  countWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  countText: {
    fontSize: 13,
    lineHeight: 17,
    color: THEME.text,
    fontWeight: '700',
    includeFontPadding: false,
  },
  sortBtns: { flexDirection: 'row', gap: 6 },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: SAKURA_UI.pillRadius,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(244, 207, 224, 0.75)',
    elevation: 1,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  sortPillActive: {
    backgroundColor: '#FFF0F6',
    borderColor: '#EF8DB7',
  },
  sortSpinner: {
    width: 12,
    height: 12,
    transform: [{ scale: 0.65 }],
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
    paddingTop: 10,
    paddingBottom: 36,
    gap: 14,
  },
  listContentEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: SAKURA_UI.cardRadius,
    padding: 13,
    borderWidth: 1,
    borderColor: '#FAE4EE',
    elevation: 4,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  cardClosed: { opacity: 0.75 },
  cardPressed: { opacity: 0.95, transform: [{ scale: 0.99 }] },
  cornerFlowerLeft: {
    position: 'absolute',
    bottom: -14,
    left: -14,
    width: 72,
    height: 72,
    opacity: 0.55,
  },
  cardInner: { gap: 10 },
  cardTop: { flexDirection: 'row', gap: 12 },
  thumbWrap: { width: 110, height: 110, position: 'relative' },
  thumbImg: {
    width: 110,
    height: 110,
    borderRadius: 18,
    backgroundColor: THEME.surfaceAlt,
  },
  thumbPlaceholder: {
    width: 110,
    height: 110,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#F9D9E7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbInnerCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbEmoji: { fontSize: 32 },
  photoCountBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(28, 20, 26, 0.72)',
    paddingHorizontal: 7,
    paddingVertical: 3,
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
    left: 6,
    top: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    elevation: 1,
  },
  ratingOverlayText: {
    fontSize: 10.5,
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
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '800',
    color: THEME.text,
    includeFontPadding: false,
  },
  favCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: THEME.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favCircleActive: {
    backgroundColor: '#FAD6E6',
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
    color: '#A16207',
    includeFontPadding: false,
  },
  badgeDist: { backgroundColor: THEME.mintSoft },
  badgeDistText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    color: THEME.mintText,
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
    alignItems: 'center',
    gap: 7,
    backgroundColor: THEME.noteBg,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  directionNote: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: '#5E4752',
    includeFontPadding: false,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 2,
  },
  priceWrap: { flex: 1 },
  pricePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.priceBg,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: SAKURA_UI.pillRadius,
  },
  priceText: {
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '700',
    color: THEME.text,
    includeFontPadding: false,
  },
  detailHint: {
    fontSize: 12,
    lineHeight: 16,
    color: '#9D8390',
    includeFontPadding: false,
  },
  btnDirection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: SAKURA_UI.pillRadius,
    elevation: 3,
    shadowColor: THEME.primary,
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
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
    paddingVertical: 12,
    paddingHorizontal: 26,
    borderRadius: SAKURA_UI.pillRadius,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(38, 24, 32, 0.38)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  modalSheet: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    backgroundColor: '#FFF9FC',
    borderRadius: SAKURA_UI.cardRadius,
    borderWidth: 1,
    borderColor: THEME.border,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  modalScrollContent: {
    padding: 20,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: THEME.text,
  },
  modalLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.textMuted,
    marginTop: 4,
  },
  modalRowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  modalChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: SAKURA_UI.pillRadius,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  modalChipActive: {
    backgroundColor: THEME.primarySoft,
    borderColor: THEME.primary,
  },
  modalChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.text,
  },
  modalChipTextActive: {
    color: THEME.primary,
    fontWeight: '700',
  },
  modalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  modalResetBtn: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: SAKURA_UI.pillRadius,
    backgroundColor: THEME.surfaceAlt,
  },
  modalResetText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: THEME.textMuted,
  },
  modalApplyBtn: {
    paddingVertical: 12,
    borderRadius: SAKURA_UI.pillRadius,
    alignItems: 'center',
  },
  modalApplyText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});