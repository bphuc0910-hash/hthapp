import { THEME } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

function TabPillIcon({
  focused,
  activeIcon,
  inactiveIcon,
}: {
  focused: boolean;
  activeIcon: IoniconName;
  inactiveIcon: IoniconName;
}) {
  if (focused) {
    return (
      <LinearGradient
        colors={[THEME.primaryStart, THEME.primaryEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.iconPill}
      >
        <Ionicons name={activeIcon} size={20} color="#FFFFFF" />
      </LinearGradient>
    );
  }

  return (
    <View style={styles.iconPill}>
      <Ionicons name={inactiveIcon} size={21} color="#8F7783" />
    </View>
  );
}

function TabLabelText({
  focused,
  label,
}: {
  focused: boolean;
  label: string;
}) {
  return (
    <Text
      numberOfLines={1}
      style={[styles.tabLabel, focused && styles.tabLabelActive]}
    >
      {label}
    </Text>
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 10);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: [
          styles.tabBar,
          {
            height: 68 + bottomPadding,
            paddingBottom: bottomPadding,
          },
        ],
        tabBarItemStyle: styles.tabItem,
        tabBarIconStyle: styles.tabIconWrap,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Tìm quán',
          tabBarIcon: ({ focused }) => (
            <TabPillIcon
              focused={focused}
              activeIcon="compass"
              inactiveIcon="compass-outline"
            />
          ),
          tabBarLabel: ({ focused }) => (
            <TabLabelText focused={focused} label="Tìm quán" />
          ),
        }}
      />
      <Tabs.Screen
        name="favorites"
        options={{
          title: 'Yêu thích',
          tabBarIcon: ({ focused }) => (
            <TabPillIcon
              focused={focused}
              activeIcon="heart"
              inactiveIcon="heart-outline"
            />
          ),
          tabBarLabel: ({ focused }) => (
            <TabLabelText focused={focused} label="Yêu thích" />
          ),
        }}
      />
      <Tabs.Screen
        name="add"
        options={{
          title: 'Thêm quán',
          tabBarIcon: ({ focused }) => (
            <TabPillIcon
              focused={focused}
              activeIcon="add-circle"
              inactiveIcon="add-circle-outline"
            />
          ),
          tabBarLabel: ({ focused }) => (
            <TabLabelText focused={focused} label="Thêm quán" />
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Tài khoản',
          tabBarIcon: ({ focused }) => (
            <TabPillIcon
              focused={focused}
              activeIcon="person"
              inactiveIcon="person-outline"
            />
          ),
          tabBarLabel: ({ focused }) => (
            <TabLabelText focused={focused} label="Tài khoản" />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#FAE4EE',
    paddingTop: 8,
    paddingHorizontal: 8,
    elevation: 8,
    shadowColor: THEME.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -3 },
  },
  tabItem: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 2,
  },
  tabIconWrap: {
    width: 52,
    height: 32,
    marginBottom: 4,
  },
  iconPill: {
    width: 52,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
    color: '#7A6570',
    includeFontPadding: false,
  },
  tabLabelActive: {
    color: THEME.primary,
    fontWeight: '700',
  },
});