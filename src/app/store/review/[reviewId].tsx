import { SakuraBackdrop } from '@/components/SakuraBackdrop';
import { SAKURA_UI, THEME } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ReviewCardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    reviewId: string;
    storeName?: string;
    authorName?: string;
    rating?: string;
    comment?: string;
    createdAt?: string;
  }>();

  const [authorName, setAuthorName] = useState(params.authorName || 'Thành viên');
  const [storeName, setStoreName] = useState(params.storeName || 'Chi tiết bình luận');
  const [rating, setRating] = useState(Number(params.rating || 5));
  const [comment, setComment] = useState(params.comment || '');
  const [createdAt, setCreatedAt] = useState(params.createdAt || '');
  const [loading, setLoading] = useState(!params.comment);

  useEffect(() => {
    if (params.comment || !supabase || !params.reviewId) return;

    supabase
      .from('store_reviews')
      .select('author_name, rating, comment, created_at')
      .eq('id', params.reviewId)
      .single()
      .then(({ data }) => {
        if (data) {
          setAuthorName(data.author_name || 'Thành viên');
          setRating(Number(data.rating || 5));
          setComment(data.comment || '');
          setCreatedAt(data.created_at || '');
        }
        setLoading(false);
      });
  }, [params.comment, params.reviewId]);

  return (
    <View style={styles.flex}>
      <SakuraBackdrop>
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 28 },
          ]}
        >
          <View style={styles.topRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <Ionicons name="arrow-back" size={20} color={THEME.text} />
              <Text style={styles.backText}>Quay lại quán</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.reviewCard}>
            <Text style={styles.storeLabel}>{storeName}</Text>

            <View style={styles.authorRow}>
              <View style={styles.avatar}>
                <Ionicons name="person" size={20} color={THEME.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.authorName}>{authorName}</Text>
                {!!createdAt && (
                  <Text style={styles.dateText}>
                    {new Date(createdAt).toLocaleString('vi-VN')}
                  </Text>
                )}
              </View>
              <View style={styles.ratingBadge}>
                <Ionicons name="star" size={15} color={THEME.accent} />
                <Text style={styles.ratingText}>{rating}/5</Text>
              </View>
            </View>

            <View style={styles.divider} />

            {loading ? (
              <ActivityIndicator size="small" color={THEME.primary} />
            ) : (
              <Text style={styles.commentBody}>
                {comment || 'Không có nội dung bình luận.'}
              </Text>
            )}
          </View>
        </ScrollView>
      </SakuraBackdrop>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: THEME.bg },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    justifyContent: 'center',
    gap: 16,
  },
  topRow: { flexDirection: 'row' },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FAE4EE',
  },
  backText: { fontSize: 13.5, fontWeight: '700', color: THEME.text },
  reviewCard: {
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderRadius: SAKURA_UI.cardRadius,
    padding: 22,
    gap: 14,
    borderWidth: 1,
    borderColor: '#FAE4EE',
    elevation: 4,
  },
  storeLabel: { fontSize: 13, fontWeight: '700', color: THEME.primary },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorName: { fontSize: 16, fontWeight: '800', color: THEME.text },
  dateText: { fontSize: 12, color: THEME.textMuted, marginTop: 2 },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  ratingText: { fontSize: 13, fontWeight: '800', color: THEME.text },
  divider: { height: 1, backgroundColor: '#F6DCE8' },
  commentBody: { fontSize: 15, lineHeight: 23, color: THEME.text },
});