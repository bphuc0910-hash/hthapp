import { COLORS } from '@/constants/config';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function AddStoreScreen() {
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.box}>
        <Text style={styles.title}>➕ Thêm quán mới</Text>
        <Text style={styles.desc}>Sẵn sàng hoàn thiện ở Gói 2 (GPS, ảnh &amp; kiểm tra trùng).</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  desc: { fontSize: 14, color: COLORS.muted, textAlign: 'center' },
});