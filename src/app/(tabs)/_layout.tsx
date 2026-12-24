import { THEME } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

function TabIcon({
  focused,
  activeName,
  inactiveName,
}: {
  focused: boolean;
  activeName: IoniconName;
  inactiveName: IoniconName;
}) {
  if (focused) {
    return (
      <View style={styles.iconBox}>
        <LinearGradient
          colors={[THEME.primaryStart, THEME.primaryEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.activeIconCircle}
        >
          <Ionicons name={activeName} size={17} color="#FFFFFF" />
        </LinearGradient>
      </View>
    );
  }

  return (
    <View style={styles.iconBox}>
      <Ionicons name={inactiveName} size={22} color={THEME.textMuted} />
    </View>
  );
}

function TabLabel({ focused, label }: { focused: boolean; label: string }) {
  return (
    <View style={styles.labelBox}>
      <Text
        style={[styles.tabLabel, focused && styles.tabLabelActive]}
        numberOfLines={1}
      >
        {label}
      </Text>
      <View style={[styles.activeLine, !focused && styles.hiddenLine]} />
    </View>
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarStyle: [
          styles.tabBar,
          {
            height: 64 + bottomPadding,
            paddingBottom: bottomPadding,
          },
        ],
        tabBarItemStyle: styles.tabItem,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Tìm quán',
          tabBarIcon: ({ focused }) => (
            <TabIcon
              focused={focused}
              activeName="compass"
              inactiveName="compass-outline"
            />
          ),
          tabBarLabel: ({ focused }) => (
            <TabLabel focused={focused} label="Tìm quán" />
          ),
        }}
      />
      <Tabs.Screen
        name="favorites"
        options={{
          title: 'Yêu thích',
          tabBarIcon: ({ focused }) => (
            <TabIcon
              focused={focused}
              activeName="heart"
              inactiveName="heart-outline"
            />
          ),
          tabBarLabel: ({ focused }) => (
            <TabLabel focused={focused} label="Yêu thích" />
          ),
        }}
      />
      <Tabs.Screen
        name="add"
        options={{
          title: 'Thêm quán',
          tabBarButton: (props) => (
            <TouchableOpacity
              onPress={props.onPress}
              activeOpacity={0.85}
              style={styles.addTabSlot}
            >
              <View style={styles.addIconBox}>
                <LinearGradient
                  colors={[THEME.primaryStart, THEME.primaryEnd]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.addCircle}
                >
                  <Ionicons name="add" size={24} color="#FFFFFF" />
                </LinearGradient>
              </View>
              <View style={styles.labelBox}>
                <Text style={styles.tabLabel} numberOfLines={1}>
                  Thêm quán
                </Text>
                <View style={[styles.activeLine, styles.hiddenLine]} />
              </View>
            </TouchableOpacity>
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Tài khoản',
          tabBarIcon: ({ focused }) => (
            <TabIcon
              focused={focused}
              activeName="person"
              inactiveName="person-outline"
            />
          ),
          tabBarLabel: ({ focused }) => (
            <TabLabel focused={focused} label="Tài khoản" />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#FFF8FB',
    borderTopWidth: 1,
    borderTopColor: '#F6D9E6',
    paddingTop: 6,
    shadowColor: THEME.shadow,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 8,
  },
  tabItem: {
    paddingVertical: 0,
  },
  iconBox: {
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: THEME.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  labelBox: {
    alignItems: 'center',
    marginTop: 2,
  },
  tabLabel: {
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: '600',
    color: THEME.textMuted,
  },
  tabLabelActive: {
    fontWeight: '700',
    color: THEME.primary,
  },
  activeLine: {
    width: 24,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: THEME.primary,
    marginTop: 3,
  },
  hiddenLine: {
    backgroundColor: 'transparent',
  },
  addTabSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addIconBox: {
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginTop: -6,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: THEME.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 5,
    elevation: 4,
  },
});