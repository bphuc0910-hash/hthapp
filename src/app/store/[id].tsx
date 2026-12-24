import { COLORS } from '@/constants/config';
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

export default function StoreDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Chi tiết quán</Text>
      <Text style={styles.desc}>ID: {id} — Sẵn sàng hoàn thiện ở Gói 2 (Album ảnh, đánh giá sao &amp; báo sai).</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  desc: { fontSize: 14, color: COLORS.muted, textAlign: 'center' },
});