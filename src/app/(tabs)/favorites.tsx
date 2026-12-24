import { COLORS } from '@/constants/config';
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
    }
  };

  if (!session) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <Text style={styles.emptyIcon}>🤍</Text>
          <Text style={styles.title}>Quán yêu thích</Text>
          <Text style={styles.muted}>Hãy đăng nhập để xem và lưu danh sách quán bạn thích.</Text>
          <TouchableOpacity
            style={styles.btnPrimary}
            onPress={() => router.push('/(tabs)/account')}
          >
            <Text style={styles.btnPrimaryText}>Đăng nhập ngay</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>❤️ Quán yêu thích</Text>
        <Text style={styles.headerSub}>{stores.length} địa chỉ đã lưu</Text>
      </View>

      {loading && stores.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={stores}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={COLORS.primary}
              onRefresh={() => {
                setRefreshing(true);
                loadFavorites();
              }}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyIcon}>📍</Text>
              <Text style={styles.muted}>
                Bạn chưa lưu quán nào. Chạm biểu tượng 🤍 trên thẻ quán để lưu nhanh.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const photos = getStorePhotos(item);
            const area = formatAreaText(item);
            const count = Number(item.review_count || 0);
            return (
              <Pressable
                style={styles.card}
                onPress={() =>
                  router.push({ pathname: '/store/[id]', params: { id: item.id } })
                }
              >
                <View style={styles.cardTop}>
                  {photos.length > 0 ? (
                    <Image source={{ uri: photos[0] }} style={styles.thumb} />
                  ) : (
                    <View style={styles.thumbPlaceholder}>
                      <Text style={{ fontSize: 28 }}>{getStoreThumbEmoji(item)}</Text>
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={styles.name} numberOfLines={2}>{item.name}</Text>
                    {!!area && <Text style={styles.area}>📍 {area}</Text>}
                    <Text style={styles.addr} numberOfLines={2}>{item.address_text}</Text>
                    <View style={styles.row}>
                      {count > 0 && (
                        <Text style={styles.rating}>
                          ⭐ {formatRating(item.avg_rating)} ({count})
                        </Text>
                      )}
                      {!!item.category_name && (
                        <Text style={styles.cat}>{item.category_name}</Text>
                      )}
                    </View>
                  </View>
                </View>
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={styles.btnPrimary}
                    onPress={() => Linking.openURL(buildGoogleMapsDirectionUrl(item))}
                  >
                    <Text style={styles.btnPrimaryText}>Chỉ đường</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.btnHeart}
                    onPress={() => handleRemove(item.id)}
                  >
                    <Text style={{ fontSize: 18 }}>❤️</Text>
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
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  headerSub: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  emptyIcon: { fontSize: 40 },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  muted: { fontSize: 14, color: COLORS.muted, textAlign: 'center', lineHeight: 20 },
  list: { padding: 14, gap: 12 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  cardTop: { flexDirection: 'row', gap: 12 },
  thumb: { width: 76, height: 76, borderRadius: 12, backgroundColor: COLORS.cream },
  thumbPlaceholder: {
    width: 76,
    height: 76,
    borderRadius: 12,
    backgroundColor: COLORS.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  area: { fontSize: 12, fontWeight: '600', color: COLORS.primaryDark },
  addr: { fontSize: 13, color: COLORS.textSecondary },
  row: { flexDirection: 'row', gap: 8, marginTop: 2 },
  rating: { fontSize: 12, fontWeight: '700', color: COLORS.warnText },
  cat: { fontSize: 12, color: COLORS.primaryDark, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8 },
  btnPrimary: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnPrimaryText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  btnHeart: {
    width: 44,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});