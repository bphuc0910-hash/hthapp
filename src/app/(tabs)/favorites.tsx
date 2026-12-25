import { SakuraBackdrop } from '@/components/SakuraBackdrop';
import { SAKURA_UI, THEME } from '@/constants/theme';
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
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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

function extractErrorInfo(err: unknown): { message?: string; name?: string } {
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
}

function isNetworkErrorMessage(raw?: string | null, errorName?: string | null): boolean {
  const combined = `${errorName ?? ''} ${raw ?? ''}`.toLowerCase();
  return NETWORK_ERROR_KEYWORDS.some((kw) => combined.includes(kw));
}

function getFriendlyErrorMessage(
  raw?: string | null,
  fallback = 'Không tải được danh sách quán yêu thích. Vui lòng thử lại sau.',
  errorName?: string | null
): string {
  if (isNetworkErrorMessage(raw, errorName)) {
    return 'Không có kết nối mạng. Vui lòng kiểm tra Wi-Fi hoặc 4G rồi thử lại nhé.';
  }
  if (!raw) return fallback;
  return raw;
}

export default function FavoritesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();

  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isNetworkErr, setIsNetworkErr] = useState(false);

  const loadFavorites = useCallback(async () => {
    if (!supabase || !session?.user?.id) {
      setStores([]);
      setErrorMsg(null);
      setIsNetworkErr(false);
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      setIsNetworkErr(false);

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
    } catch (err: unknown) {
      const info = extractErrorInfo(err);
      setIsNetworkErr(isNetworkErrorMessage(info.message, info.name));
      setErrorMsg(getFriendlyErrorMessage(info.message, undefined, info.name));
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
      <View style={styles.flex}>
        <SakuraBackdrop>
          <ScrollView
            style={styles.flexTransparent}
            contentContainerStyle={[
              styles.centerScrollContent,
              { paddingTop: insets.top + 16, paddingBottom: 20 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.card}>
              <View style={styles.iconCircle}>
                <Ionicons name="heart" size={34} color={THEME.primary} />
              </View>
              <Text style={styles.title}>Quán yêu thích</Text>
              <Text style={styles.subtitle}>
                Đăng nhập để lưu lại những quán ăn ngon, tiệm cafe và shop váy
                xinh bạn thích nhé.
              </Text>
              <Pressable
                style={({ pressed }) => [
                  pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
                ]}
                onPress={() => router.push('/(tabs)/account')}
              >
                <LinearGradient
                  colors={[THEME.primaryStart, THEME.primaryEnd]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.primaryBtn}
                >
                  <Ionicons name="log-in-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Đăng nhập ngay</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </ScrollView>
        </SakuraBackdrop>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <SakuraBackdrop>
        <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
          <Text style={styles.headerTitle}>Quán yêu thích</Text>
          <Text style={styles.headerCount}>
            {loading
              ? 'Đang tải...'
              : errorMsg
                ? 'Chưa thể tải'
                : `${stores.length} địa chỉ`}
          </Text>
        </View>

        {loading ? (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="large" color={THEME.primary} />
          </View>
        ) : errorMsg ? (
          <View style={styles.errorWrap}>
            <View style={styles.card}>
              <View style={styles.iconCircle}>
                <Ionicons
                  name={isNetworkErr ? 'wifi-outline' : 'cloud-offline-outline'}
                  size={34}
                  color={THEME.primary}
                />
              </View>
              <Text style={styles.title}>
                {isNetworkErr ? 'Mất kết nối mạng' : 'Không tải được dữ liệu'}
              </Text>
              <Text style={styles.subtitle}>{errorMsg}</Text>
              <Pressable
                style={({ pressed }) => [
                  pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
                ]}
                onPress={loadFavorites}
              >
                <LinearGradient
                  colors={[THEME.primaryStart, THEME.primaryEnd]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.primaryBtn}
                >
                  <Ionicons name="refresh-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Thử lại</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        ) : (
          <FlatList
            data={stores}
            keyExtractor={(item) => String(item.id)}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.listContent,
              stores.length === 0 && styles.listContentEmpty,
            ]}
            ListEmptyComponent={
              <View style={styles.card}>
                <View style={styles.iconCircle}>
                  <Ionicons
                    name="heart-outline"
                    size={34}
                    color={THEME.primary}
                  />
                </View>
                <Text style={styles.title}>Chưa có quán yêu thích</Text>
                <Text style={[styles.subtitle, styles.subtitleLast]}>
                  Bấm biểu tượng trái tim ở trang Tìm quán để lưu địa điểm bạn
                  muốn ghé.
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const photos = getStorePhotos(item);
              const area = formatAreaText(item);
              return (
                <Pressable
                  style={({ pressed }) => [
                    styles.storeCard,
                    pressed && styles.storeCardPressed,
                  ]}
                  onPress={() => router.push(`/store/${item.id}`)}
                >
                  <Image
                    source={require('../../../assets/images/sakura-cluster.png')}
                    style={styles.cornerFlowerLeft}
                    resizeMode="contain"
                    pointerEvents="none"
                  />
                  {photos[0] ? (
                    <Image
                      source={{ uri: photos[0] }}
                      style={styles.thumb}
                      resizeMode="cover"
                    />
                  ) : (
                    <LinearGradient
                      colors={['#FDEBF2', '#FFF4D8']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.thumbFallback}
                    >
                      <View style={styles.thumbInnerCircle}>
                        <Text style={styles.thumbEmoji}>
                          {getStoreThumbEmoji(item)}
                        </Text>
                      </View>
                    </LinearGradient>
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
      </SakuraBackdrop>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: THEME.bg },
  flexTransparent: { flex: 1 },
  centerScrollContent: {
    flexGrow: 1,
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
  errorWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 24,
    gap: 12,
  },
  listContentEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: SAKURA_UI.cardRadius,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FAE4EE',
    shadowColor: THEME.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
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
  subtitleLast: { marginBottom: 0 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 26,
    paddingVertical: 13,
    borderRadius: SAKURA_UI.pillRadius,
    elevation: 3,
    shadowColor: THEME.primary,
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  storeCard: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: SAKURA_UI.cardRadius,
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: '#FAE4EE',
    shadowColor: THEME.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  storeCardPressed: { opacity: 0.95, transform: [{ scale: 0.99 }] },
  cornerFlowerLeft: {
    position: 'absolute',
    bottom: -14,
    left: -14,
    width: 64,
    height: 64,
    opacity: 0.45,
  },
  thumb: { width: 84, height: 84, borderRadius: 16 },
  thumbFallback: {
    width: 84,
    height: 84,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F9D9E7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbInnerCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbEmoji: { fontSize: 28 },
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