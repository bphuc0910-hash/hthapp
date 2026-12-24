import { THEME } from '@/constants/theme';
import { StyleSheet, Text, View } from 'react-native';

interface SakuraBackdropProps {
  showCornerBlossoms?: boolean;
}

export function SakuraBackdrop({
  showCornerBlossoms = true,
}: SakuraBackdropProps) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={styles.topWash} />
      <View style={styles.bottomWash} />

      {showCornerBlossoms && (
        <>
          <View style={[styles.cluster, styles.topLeft]}>
            <Text style={styles.blossomLg}>🌸</Text>
            <Text style={[styles.petal, { top: 44, left: 32 }]}>🩷</Text>
          </View>
          <View style={[styles.cluster, styles.topRight]}>
            <Text style={styles.blossomLg}>🌸</Text>
            <Text style={[styles.petal, { top: 42, right: 34 }]}>🪷</Text>
          </View>
          <View style={[styles.cluster, styles.bottomLeft]}>
            <Text style={styles.blossomLg}>🌸</Text>
          </View>
          <View style={[styles.cluster, styles.bottomRight]}>
            <Text style={styles.blossomLg}>🌸</Text>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  topWash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 260,
    backgroundColor: THEME.bgGradientStart,
    opacity: 0.9,
  },
  bottomWash: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 240,
    backgroundColor: THEME.bgGradientEnd,
    opacity: 0.75,
  },
  cluster: {
    position: 'absolute',
    width: 96,
    height: 96,
  },
  topLeft: {
    top: -12,
    left: -14,
    transform: [{ rotate: '-18deg' }],
  },
  topRight: {
    top: -10,
    right: -14,
    transform: [{ rotate: '22deg' }],
  },
  bottomLeft: {
    bottom: 72,
    left: -16,
    transform: [{ rotate: '15deg' }],
  },
  bottomRight: {
    bottom: 72,
    right: -16,
    transform: [{ rotate: '-20deg' }],
  },
  blossomLg: {
    fontSize: 54,
    opacity: 0.22,
  },
  petal: {
    position: 'absolute',
    fontSize: 13,
    opacity: 0.25,
  },
});