import { THEME } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const TAB_INACTIVE_COLOR = '#8E737D';

function TabIndicator({ focused }: { focused: boolean }) {
  if (!focused) return null;
  return <View style={styles.activeIndicator} />;
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 12);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarAllowFontScaling: false,
        tabBarActiveTintColor: THEME.primary,
        tabBarInactiveTintColor: TAB_INACTIVE_COLOR,
        tabBarItemStyle: {
          justifyContent: 'center',
          alignItems: 'center',
          paddingVertical: 2,
        },
        tabBarIconStyle: {
          height: 32,
          justifyContent: 'center',
          alignItems: 'center',
        },
        tabBarLabelStyle: {
          fontSize: 11,
          lineHeight: 15,
          fontWeight: '700',
          marginTop: 2,
          marginBottom: 2,
          includeFontPadding: false,
        },
        tabBarStyle: {
          backgroundColor: '#FFF8FA',
          borderTopWidth: 1,
          borderTopColor: THEME.border,
          height: 72 + bottomPad,
          paddingTop: 8,
          paddingBottom: bottomPad,
          paddingHorizontal: 6,
          elevation: 12,
          shadowColor: THEME.shadow,
          shadowOpacity: 0.1,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: -4 },
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Tìm quán',
          tabBarIcon: ({ focused }) => (
            <View style={styles.iconSlot}>
              <Ionicons
                name={focused ? 'compass' : 'compass-outline'}
                size={23}
                color={focused ? THEME.primary : TAB_INACTIVE_COLOR}
              />
              <TabIndicator focused={focused} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="favorites"
        options={{
          title: 'Yêu thích',
          tabBarIcon: ({ focused }) => (
            <View style={styles.iconSlot}>
              <Ionicons
                name={focused ? 'heart' : 'heart-outline'}
                size={23}
                color={focused ? THEME.primary : TAB_INACTIVE_COLOR}
              />
              <TabIndicator focused={focused} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="add"
        options={{
          title: 'Thêm quán',
          tabBarIcon: ({ focused }) => (
            <View style={styles.iconSlot}>
              <View style={[styles.addBtn, focused && styles.addBtnActive]}>
                <Ionicons name="add" size={20} color="#FFFFFF" />
              </View>
              <TabIndicator focused={focused} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Tài khoản',
          tabBarIcon: ({ focused }) => (
            <View style={styles.iconSlot}>
              <Ionicons
                name={focused ? 'person' : 'person-outline'}
                size={22}
                color={focused ? THEME.primary : TAB_INACTIVE_COLOR}
              />
              <TabIndicator focused={focused} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    width: 48,
    height: 32,
  },
  activeIndicator: {
    position: 'absolute',
    bottom: -18,
    width: 34,
    height: 3,
    borderRadius: 999,
    backgroundColor: THEME.primary,
  },
  addBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnActive: {
    backgroundColor: '#A81E47',
  },
});