import { Tabs } from 'expo-router';
import React from 'react';
import { StyleSheet, Platform, View, Text } from 'react-native';
import { BlurView } from 'expo-blur';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors } from '@/constants/theme';

const TabIcon = ({ name, color, focused }: { name: any; color: string; focused: boolean }) => (
  <View style={focused ? styles.activeTabIcon : styles.inactiveTabIcon}>
    <IconSymbol size={focused ? 24 : 26} name={name} color={focused ? '#FFF' : color} />
  </View>
);

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        animation: 'shift',
        tabBarActiveTintColor: Colors.tint,
        tabBarInactiveTintColor: Colors.icon,
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarShowLabel: true,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
          marginTop: 4,
        },
        tabBarBackground: () =>
          Platform.OS === 'ios' ? (
            <View style={{ flex: 1, borderRadius: 24, overflow: 'hidden' }}>
              <BlurView intensity={80} style={StyleSheet.absoluteFill} tint="light" />
            </View>
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255, 255, 255, 0.95)', borderRadius: 24 }]} />
          ),
        tabBarStyle: {
          position: 'absolute',
          bottom: 12,
          left: 16,
          right: 16,
          borderTopWidth: 0,
          elevation: 8,
          backgroundColor: 'transparent',
          height: 64,
          paddingBottom: 8,
          paddingTop: 8,
          borderRadius: 24,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.15,
          shadowRadius: 12,
        },
        tabBarItemStyle: {
          height: 64,
        }
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, focused }) => <TabIcon name="house.fill" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Produk',
          tabBarIcon: ({ color, focused }) => <TabIcon name="shippingbox.fill" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Riwayat',
          tabBarIcon: ({ color, focused }) => <TabIcon name="receipt.fill" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Pengaturan',
          tabBarIcon: ({ color, focused }) => <TabIcon name="gearshape.fill" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen name="reports" options={{ href: null }} />
      <Tabs.Screen name="printer" options={{ href: null }} />
      <Tabs.Screen name="store-settings" options={{ href: null }} />
      <Tabs.Screen name="data-management" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  activeTabIcon: {
    backgroundColor: Colors.tint,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ translateY: -16 }],
    shadowColor: Colors.tint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 6,
  },
  inactiveTabIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
