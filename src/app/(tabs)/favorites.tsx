import { SakuraBackdrop } from '@/components/SakuraBackdrop';
import { THEME } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import {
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
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function FavoritesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();

  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(false);

  const loadFavorites = useCallback(async () => {
    if (!supabase || !session?.user?.id) {
      setStores([]);
      return;
    }

    try {
      setLoading(true);
      const { data: favRows, error: favError } = await supabase
        .from('favorites')
        .select('store_id')
        .eq('user_id', session.user.id);

      if (favError) throw favError;

      const storeIds = (favRows ?? [])
        .map((row) => row.store_id)
        .filter(Boolean);

      if (storeIds.length === 0) {
        setStores([]);
        return;
      }

      const { data: storeRows, error: storeError } = await supabase
        .from('stores')
        .select('*')
        .in('id', storeIds);

      if (storeError) throw storeError;
      setStores((storeRows as Store[]) ?? []);
    } finally {
      setLoading(false);
    }
  }, [session?.user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadFavorites();
    }, [loadFavorites])
  );

  if (!session) {
    return (
      <View
        style={[
          styles.centerContainer,
          { paddingTop: insets.top + 16, paddingBottom: 24 },
        ]}
      >
        <SakuraBackdrop />
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons name="heart" size={34} color={THEME.primary} />
          </View>
          <Text style={styles.title}>Quán yêu thích</Text>
          <Text style={styles.subtitle}>
            Đăng nhập để lưu lại những quán ăn ngon, tiệm cafe và shop váy xinh
            bạn thích nhé.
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
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <SakuraBackdrop />
      <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
        <Text style={styles.headerTitle}>Quán yêu thích</Text>
        <Text style={styles.headerCount}>{stores.length} địa chỉ</Text>
      </View>

      {loading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color={THEME.primary} />
        </View>
      ) : (
        <FlatList
          data={stores}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: insets.bottom + 36,
            gap: 12,
          }}
          ListEmptyComponent={
            <View style={styles.card}>
              <Text style={styles.title}>Chưa có quán yêu thích</Text>
              <Text style={styles.subtitle}>
                Bấm biểu tượng trái tim ở trang Tìm quán để lưu địa điểm bạn muốn
                ghé.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const photos = getStorePhotos(item);
            const area = formatAreaText(item);
            return (
              <Pressable
                style={styles.storeCard}
                onPress={() => router.push(`/store/${item.id}`)}
              >
                {photos[0] ? (
                  <Image source={{ uri: photos[0] }} style={styles.thumb} />
                ) : (
                  <View style={styles.thumbFallback}>
                    <Text style={styles.thumbEmoji}>
                      {getStoreThumbEmoji(item)}
                    </Text>
                  </View>
                )}
                <View style={styles.storeInfo}>
                  <Text style={styles.storeName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.storeMeta} numberOfLines={1}>
                    {area || item.address_text || 'Đang cập nhật địa chỉ'}
                  </Text>
                  <View style={styles.ratingPill}>
                    <Ionicons name="star" size={13} color={THEME.accent} />
                    <Text style={styles.ratingText}>
                      {formatRating(item.avg_rating)}
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  centerContainer: {
    flex: 1,
    backgroundColor: THEME.bg,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  header: {
    paddingHorizontal: 18,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: THEME.text },
  headerCount: { fontSize: 13, fontWeight: '700', color: THEME.primary },
  loaderWrap: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 20, fontWeight: '800', color: THEME.text, marginBottom: 8 },
  subtitle: {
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
  storeCard: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 22,
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  thumb: { width: 84, height: 84, borderRadius: 16 },
  thumbFallback: {
    width: 84,
    height: 84,
    borderRadius: 16,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbEmoji: { fontSize: 32 },
  storeInfo: { flex: 1, justifyContent: 'center', gap: 4 },
  storeName: { fontSize: 16, fontWeight: '800', color: THEME.text },
  storeMeta: { fontSize: 13, color: THEME.textMuted },
  ratingPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 2,
  },
  ratingText: { fontSize: 12, fontWeight: '700', color: THEME.text },
});