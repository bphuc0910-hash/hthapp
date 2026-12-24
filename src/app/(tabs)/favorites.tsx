import { THEME } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  buildGoogleMapsDirectionUrl,
  formatAreaText,
  formatRating,
  getStorePhotos,
  getStoreThumbEmoji,
} from '@/lib/utils';
import type { Store } from '@/types/models';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function FavoritesScreen() {
  const router = useRouter();
  const { session, toggleFavorite } = useAuth();
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadFavorites = useCallback(async () => {
    if (!supabase || !session?.user?.id) {
      setStores([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from('favorites')
      .select(`
        store_id,
        stores (
          id, name, sub_types, province_name, ward_name, address_text, latitude, longitude,
          maps_url, direction_note, opening_hours, phone, price_range, photo_url, photo_urls,
          avg_rating, review_count, status,
          categories ( slug, name, icon )
        )
      `)
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      Alert.alert('Lỗi', 'Không tải được danh sách yêu thích.');
    } else {
      const mapped: Store[] = (data || [])
        .map((row: any) => row.stores)
        .filter(Boolean)
        .map((s: any) => ({
          ...s,
          category_slug: s.categories?.slug || '',
          category_name: s.categories?.name || '',
          category_icon: s.categories?.icon || '',
        }));
      setStores(mapped);
    }
    setLoading(false);
    setRefreshing(false);
  }, [session?.user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadFavorites();
    }, [loadFavorites])
  );

  const handleRemove = async (storeId: string) => {
    const res = await toggleFavorite(storeId);
    if (res === 'removed') {
      setStores((prev) => prev.filter((s) => s.id !== storeId));
    } else if (res === 'error') {
      Alert.alert('Lỗi', 'Không bỏ lưu được quán. Hãy thử lại.');
    }
  };

  if (!session) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.guestWrap}>
          <View style={styles.guestCard}>
            <View style={styles.iconCircle}>
              <Ionicons name="heart" size={34} color={THEME.primary} />
            </View>
            <Text style={styles.guestTitle}>Quán yêu thích</Text>
            <Text style={styles.guestSubtitle}>
              Đăng nhập để lưu lại những quán ăn ngon, tiệm cafe và shop váy xinh bạn thích nhé.
            </Text>
            <TouchableOpacity
              style={styles.guestBtn}
              activeOpacity={0.85}
              onPress={() => router.push('/(tabs)/account')}
            >
              <Ionicons name="log-in-outline" size={18} color="#FFFFFF" />
              <Text style={styles.guestBtnText}>Đăng nhập ngay</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.headerIconBadge}>
            <Ionicons name="heart" size={18} color={THEME.primary} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Quán yêu thích</Text>
            <Text style={styles.headerSub}>{stores.length} địa chỉ đã lưu</Text>
          </View>
        </View>
      </View>

      {loading && stores.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={THEME.primary} />
          <Text style={styles.muted}>Đang tải quán yêu thích...</Text>
        </View>
      ) : (
        <FlatList
          data={stores}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={THEME.primary}
              colors={[THEME.primary]}
              onRefresh={() => {
                setRefreshing(true);
                loadFavorites();
              }}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.iconCircle}>
                <Ionicons name="heart-outline" size={34} color={THEME.primary} />
              </View>
              <Text style={styles.guestTitle}>Chưa lưu quán nào</Text>
              <Text style={styles.muted}>
                Chạm biểu tượng trái tim trên thẻ quán ở mục Tìm quán để lưu nhanh nhé.
              </Text>
              <TouchableOpacity
                style={styles.guestBtn}
                activeOpacity={0.85}
                onPress={() => router.push('/(tabs)')}
              >
                <Text style={styles.guestBtnText}>Khám phá ngay</Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item }) => {
            const photos = getStorePhotos(item);
            const area = formatAreaText(item);
            const count = Number(item.review_count || 0);
            return (
              <Pressable
                style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                onPress={() =>
                  router.push({ pathname: '/store/[id]', params: { id: item.id } })
                }
              >
                <View style={styles.cardTop}>
                  <View style={styles.thumbWrap}>
                    {photos.length > 0 ? (
                      <Image source={{ uri: photos[0] }} style={styles.thumb} resizeMode="cover" />
                    ) : (
                      <View style={styles.thumbPlaceholder}>
                        <View style={styles.thumbInnerCircle}>
                          <Text style={{ fontSize: 26 }}>{getStoreThumbEmoji(item)}</Text>
                        </View>
                      </View>
                    )}
                    {count > 0 && (
                      <View style={styles.ratingOverlay}>
                        <Ionicons name="star" size={10} color={THEME.accent} />
                        <Text style={styles.ratingOverlayText}>
                          {formatRating(item.avg_rating)}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.cardInfo}>
                    <View style={styles.titleRow}>
                      <Text style={styles.name} numberOfLines={2}>
                        {item.name}
                      </Text>
                      <TouchableOpacity
                        style={styles.favCircle}
                        onPress={() => handleRemove(item.id)}
                        activeOpacity={0.75}
                        hitSlop={8}
                      >
                        <Ionicons name="heart" size={18} color={THEME.primary} />
                      </TouchableOpacity>
                    </View>

                    {!!area && (
                      <View style={styles.metaRow}>
                        <Ionicons name="location-sharp" size={13} color={THEME.primary} />
                        <Text style={styles.area} numberOfLines={1}>
                          {area}
                        </Text>
                      </View>
                    )}

                    <Text style={styles.addr} numberOfLines={2}>
                      {item.address_text}
                    </Text>

                    <View style={styles.badgesRow}>
                      {!!item.category_name && (
                        <View style={styles.catBadge}>
                          <Text style={styles.catText}>{item.category_name}</Text>
                        </View>
                      )}
                      {count > 0 && (
                        <Text style={styles.reviewText}>({count} đánh giá)</Text>
                      )}
                    </View>
                  </View>
                </View>

                <View style={styles.cardFooter}>
                  <View style={{ flex: 1 }}>
                    {item.price_range ? (
                      <View style={styles.pricePill}>
                        <Ionicons name="pricetag-outline" size={12} color={THEME.textMuted} />
                        <Text style={styles.priceText}>{item.price_range}</Text>
                      </View>
                    ) : null}
                  </View>
                  <TouchableOpacity
                    style={styles.dirBtn}
                    activeOpacity={0.85}
                    onPress={() =>
                      Linking.openURL(buildGoogleMapsDirectionUrl(item)).catch(() =>
                        Alert.alert('Lỗi', 'Không mở được ứng dụng Google Maps.')
                      )
                    }
                  >
                    <Ionicons name="navigate" size={14} color="#FFFFFF" />
                    <Text style={styles.dirBtnText}>Chỉ đường</Text>
                  </TouchableOpacity>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: THEME.bg },
  header: {
    backgroundColor: THEME.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '800',
    color: THEME.text,
    includeFontPadding: false,
  },
  headerSub: {
    fontSize: 12,
    lineHeight: 16,
    color: THEME.textMuted,
    marginTop: 1,
    includeFontPadding: false,
  },
  guestWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  guestCard: {
    width: '100%',
    backgroundColor: THEME.surface,
    borderRadius: 24,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
    elevation: 2,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  emptyCard: {
    marginTop: 32,
    backgroundColor: THEME.surface,
    borderRadius: 24,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  guestTitle: {
    fontSize: 20,
    lineHeight: 27,
    fontWeight: '800',
    color: THEME.text,
    textAlign: 'center',
    marginBottom: 6,
  },
  guestSubtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: THEME.textMuted,
    textAlign: 'center',
    marginBottom: 22,
  },
  guestBtn: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.primary,
    paddingVertical: 13,
    paddingHorizontal: 28,
    borderRadius: 999,
  },
  guestBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    includeFontPadding: false,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  muted: {
    fontSize: 14,
    lineHeight: 20,
    color: THEME.textMuted,
    textAlign: 'center',
  },
  list: {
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
  cardPressed: { opacity: 0.94, transform: [{ scale: 0.99 }] },
  cardTop: { flexDirection: 'row', gap: 12 },
  thumbWrap: { width: 84, height: 84, position: 'relative' },
  thumb: {
    width: 84,
    height: 84,
    borderRadius: 15,
    backgroundColor: THEME.surfaceAlt,
  },
  thumbPlaceholder: {
    width: 84,
    height: 84,
    borderRadius: 15,
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbInnerCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingOverlay: {
    position: 'absolute',
    left: 5,
    top: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,255,255,0.94)',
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
  name: {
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
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  area: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    color: THEME.primary,
    includeFontPadding: false,
  },
  addr: {
    fontSize: 12,
    lineHeight: 17,
    color: THEME.textMuted,
    includeFontPadding: false,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  catBadge: {
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  catText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    color: THEME.primary,
    includeFontPadding: false,
  },
  reviewText: {
    fontSize: 11,
    lineHeight: 14,
    color: THEME.textMuted,
    includeFontPadding: false,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#F4EFE7',
  },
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
  dirBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.primary,
    paddingVertical: 9,
    paddingHorizontal: 15,
    borderRadius: 999,
  },
  dirBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '700',
    includeFontPadding: false,
  },
});