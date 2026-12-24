import { THEME } from '@/constants/theme';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Image, StyleSheet, View, type ViewStyle } from 'react-native';

interface SakuraBackdropProps {
  children?: React.ReactNode;
  style?: ViewStyle;
}

export function SakuraBackdrop({ children, style }: SakuraBackdropProps) {
  const layers = (
    <>
      <LinearGradient
        colors={[THEME.bgGradientStart, THEME.bgGradientMid, THEME.bgGradientEnd]}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image
          source={require('../../assets/images/sakura-header.png')}
          style={styles.headerImage}
          resizeMode="cover"
        />
        <Image
          source={require('../../assets/images/sakura-petal.png')}
          style={styles.petalTop}
          resizeMode="contain"
        />
        <Image
          source={require('../../assets/images/sakura-petal.png')}
          style={styles.petalBottom}
          resizeMode="contain"
        />
      </View>
    </>
  );

  if (React.Children.count(children) === 0) {
    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.absBg, style]}>
        {layers}
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      {layers}
      {children}
    </View>
  );
}

export default SakuraBackdrop;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.bg,
    overflow: 'hidden',
  },
  absBg: {
    overflow: 'hidden',
  },
  headerImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    width: '100%',
    aspectRatio: 1344 / 756,
    opacity: 0.92,
  },
  petalTop: {
    position: 'absolute',
    top: 165,
    left: 0,
    right: 0,
    width: '100%',
    aspectRatio: 1,
    opacity: 0.42,
  },
  petalBottom: {
    position: 'absolute',
    bottom: -20,
    left: 0,
    right: 0,
    width: '100%',
    aspectRatio: 1,
    opacity: 0.35,
    transform: [{ rotate: '180deg' }],
  },
});