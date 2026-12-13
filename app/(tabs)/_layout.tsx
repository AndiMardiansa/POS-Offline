import { Tabs } from 'expo-router';
import React from 'react';
import { StyleSheet, Platform, View, Text } from 'react-native';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors } from '@/constants/theme';

const TabIcon = ({ name, color }: { name: any; color: string }) => (
  <IconSymbol size={24} name={name} color={color} />
);

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.tint,
        tabBarInactiveTintColor: Colors.icon,
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarShowLabel: true,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '500',
          marginTop: 2,
        },
        tabBarBackground: () => (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255, 255, 255, 0.96)' }]} />
        ),
        tabBarStyle: {
          backgroundColor: 'transparent',
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: Colors.borderLight,
          height: 66,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarItemStyle: {
          height: 64,
        }
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color }) => <TabIcon name="house.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Produk',
          tabBarIcon: ({ color }) => <TabIcon name="shippingbox.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Riwayat',
          tabBarIcon: ({ color }) => <TabIcon name="receipt.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Pengaturan',
          tabBarIcon: ({ color }) => <TabIcon name="gearshape.fill" color={color} />,
        }}
      />
      <Tabs.Screen name="reports" options={{ href: null }} />
      <Tabs.Screen name="printer" options={{ href: null }} />
      <Tabs.Screen name="store-settings" options={{ href: null }} />
      <Tabs.Screen name="data-management" options={{ href: null }} />
    </Tabs>
  );
}

