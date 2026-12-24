import { THEME } from '@/constants/theme';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Dimensions, Image, StyleSheet, View, ViewStyle } from 'react-native';

const { width } = Dimensions.get('window');

interface SakuraBackdropProps {
  children?: React.ReactNode;
  style?: ViewStyle;
}

export function SakuraBackdrop({ children, style }: SakuraBackdropProps) {
  return (
    <View style={[styles.container, style]}>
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
          style={styles.petalOverlay}
          resizeMode="cover"
        />
      </View>

      {children}
    </View>
  );
}

export default SakuraBackdrop;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  headerImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    width,
    height: 220,
    opacity: 0.95,
  },
  petalOverlay: {
    position: 'absolute',
    top: 100,
    left: 0,
    right: 0,
    bottom: 0,
    width,
    opacity: 0.65,
  },
});