import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors, Shadows } from '@/constants/theme';
import { useLockOrientation } from '@/hooks/use-orientation';
import { useRouter } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Pressable, StyleSheet, View, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const menuItems = [
  { label: 'Laporan', icon: 'chart.bar.fill' as const, bgColor: '#7C3AED', route: '/(tabs)/reports' as const },
  { label: 'Printer', icon: 'printer.fill' as const, bgColor: '#3B82F6', route: '/(tabs)/printer' as const },
  { label: 'Manajemen Data', icon: 'folder.fill' as const, bgColor: '#34C759', route: '/(tabs)/data-management' as const },
  { label: 'Atur Toko', icon: 'storefront.fill' as const, bgColor: '#FF9500', route: '/(tabs)/store-settings' as const },
];

export default function SettingsScreen() {
  useLockOrientation(ScreenOrientation.OrientationLock.PORTRAIT_UP);
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <ThemedView style={[styles.container, { paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }]}>
      <ThemedText style={[styles.largeTitle, { marginBottom: 20 }]}>Pengaturan</ThemedText>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.menuGroup}>
        {menuItems.map((item, index) => {
          const isLast = index === menuItems.length - 1;
          return (
            <Pressable 
              key={item.label} 
              onPress={() => router.push(item.route)}
              style={({ pressed }) => [
                styles.menuItemWrapper,
                pressed && { backgroundColor: Colors.systemGray5 }
              ]}
            >
              <View style={styles.menuItem}>
                <View style={[styles.iconContainer, { backgroundColor: item.bgColor }]}>
                  <IconSymbol name={item.icon} size={18} color="#FFF" />
                </View>
                
                <View style={[styles.menuItemContent, !isLast && styles.menuItemBorder]}>
                  <ThemedText type="defaultSemiBold" style={{ fontSize: 16, flex: 1 }}>{item.label}</ThemedText>
                  <IconSymbol name="chevron.right" size={20} color={Colors.muted} />
                </View>
              </View>
            </Pressable>
          );
        })}
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: Colors.background },
  largeTitle: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  menuGroup: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  menuItemWrapper: {
    backgroundColor: Colors.card,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuItemContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingRight: 16,
  },
  menuItemBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
});
