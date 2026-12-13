import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from '@/components/themed-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ThemedView } from '@/components/themed-view';
import { Card } from '@/components/ui/card';
import { GradientButton } from '@/components/ui/gradient-button';
import { GradientView } from '@/components/ui/gradient-view';
import { useLockOrientation } from '@/hooks/use-orientation';
import { useSettingsStore } from '@/stores/settingsStore';
import { Colors, Shadows } from '@/constants/theme';

const DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const HARI_INI = 'Hari Ini';

function formatRupiah(n: number) {
  return 'Rp ' + n.toLocaleString('id-ID');
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const db = useSQLiteContext();

  useLockOrientation(ScreenOrientation.OrientationLock.PORTRAIT_UP);

  const { storeName, businessType, loadSettings } = useSettingsStore();
  const [summary, setSummary] = useState({
    today: 0,
    todayCount: 0,
    yesterday: 0,
    week: 0,
    month: 0,
    productCount: 0,
    avgPerTransaction: 0,
    itemsSoldToday: 0,
    weekTrend: [] as { label: string; total: number }[],
  });
  const [loading, setLoading] = useState(true);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    await loadSettings(db);

    const today = await db.getFirstAsync<{ total: number; count: number }>(
      "SELECT COALESCE(SUM(total),0) as total, COUNT(*) as count FROM transactions WHERE date(created_at) = date('now','localtime')"
    );
    const yesterday = await db.getFirstAsync<{ total: number }>(
      "SELECT COALESCE(SUM(total),0) as total FROM transactions WHERE date(created_at) = date('now','localtime','-1 day')"
    );
    const week = await db.getFirstAsync<{ total: number }>(
      "SELECT COALESCE(SUM(total),0) as total FROM transactions WHERE created_at >= datetime('now','localtime','-7 days')"
    );
    const month = await db.getFirstAsync<{ total: number }>(
      "SELECT COALESCE(SUM(total),0) as total FROM transactions WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now','localtime')"
    );
    const productCount = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM products'
    );

    const avgResult = await db.getFirstAsync<{ avg: number }>(
      "SELECT COALESCE(ROUND(AVG(total)),0) as avg FROM transactions WHERE date(created_at) = date('now','localtime')"
    );

    const itemsSold = await db.getFirstAsync<{ total: number }>(
      `SELECT COALESCE(SUM(ti.quantity),0) as total FROM transaction_items ti
       JOIN transactions t ON t.id = ti.transaction_id
       WHERE date(t.created_at) = date('now','localtime')`
    );

    const weekTrend = await db.getAllAsync<{ day: string; total: number }>(
      `SELECT date(created_at) as day, COALESCE(SUM(total),0) as total
       FROM transactions
       WHERE created_at >= datetime('now','localtime','-6 days')
       GROUP BY date(created_at)
       ORDER BY day ASC`
    );

    const todayStr = new Date().toISOString().slice(0, 10);
    const fullWeek: { label: string; total: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toISOString().slice(0, 10);
      const dayIdx = d.getDay();
      const found = weekTrend.find((r) => r.day === dateKey);
      fullWeek.push({
        label: dateKey === todayStr ? HARI_INI : DAY_LABELS[dayIdx],
        total: found?.total ?? 0,
      });
    }

    setSummary({
      today: today?.total ?? 0,
      todayCount: today?.count ?? 0,
      yesterday: yesterday?.total ?? 0,
      week: week?.total ?? 0,
      month: month?.total ?? 0,
      productCount: productCount?.count ?? 0,
      avgPerTransaction: avgResult?.avg ?? 0,
      itemsSoldToday: itemsSold?.total ?? 0,
      weekTrend: fullWeek,
    });
    setLoading(false);
  }, [db, loadSettings]);

  useFocusEffect(
    useCallback(() => {
      loadSummary();
    }, [loadSummary])
  );

  const maxTrend = Math.max(...summary.weekTrend.map((d) => d.total), 1);
  const percentChange = summary.yesterday > 0
    ? ((summary.today - summary.yesterday) / summary.yesterday) * 100
    : summary.today > 0 ? 100 : 0;
  const isUp = percentChange >= 0;

  return (
    <ThemedView style={[styles.container, { paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }]}>
      <View style={styles.brand}>
        <IconSymbol name="storefront.fill" size={36} color={Colors.tint} />
        <View>
          <ThemedText style={styles.largeTitle}>{storeName}</ThemedText>
          <ThemedText style={styles.brandSub}>{businessType}</ThemedText>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={Colors.tint} style={{ marginTop: 60 }} />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100, paddingTop: 16, gap: 16 }}>
          {/* Stat cards row */}
          <View style={styles.cardsRow}>
            <Card style={styles.statCard} padding={12}>
              <View style={[styles.iconTile, { backgroundColor: '#FF95001A' }]}>
                <IconSymbol name="shippingbox.fill" size={22} color="#FF9500" />
              </View>
              <ThemedText style={[styles.statNumber, { marginTop: 4 }]}>{summary.productCount}</ThemedText>
              <ThemedText style={styles.statLabel}>Produk</ThemedText>
            </Card>
            <Card style={styles.statCard} padding={12}>
              <View style={[styles.iconTile, { backgroundColor: '#34C7591A' }]}>
                <IconSymbol name="receipt.fill" size={22} color="#34C759" />
              </View>
              <ThemedText style={[styles.statNumber, { marginTop: 4 }]}>{summary.todayCount}</ThemedText>
              <ThemedText style={styles.statLabel}>Transaksi</ThemedText>
            </Card>
            <Card style={styles.statCard} padding={12}>
              <View style={[styles.iconTile, { backgroundColor: '#AF52DE1A' }]}>
                <IconSymbol name="chart.bar.fill" size={22} color="#AF52DE" />
              </View>
              <ThemedText style={[styles.statNumber, { marginTop: 4 }]}>{summary.itemsSoldToday}</ThemedText>
              <ThemedText style={styles.statLabel}>Item Terjual</ThemedText>
            </Card>
          </View>

          {/* Kartu Omset Hari Ini — gradasi ungu Snapsale */}
          <GradientView style={styles.revenueCard}>
            <View style={styles.revenueDeco1} />
            <View style={styles.revenueDeco2} />
            <View style={styles.compHeader}>
              <View>
                <ThemedText style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)' }}>Penjualan Hari Ini</ThemedText>
                <ThemedText style={{ fontSize: 28, fontWeight: '700', marginTop: 4, color: '#fff' }}>
                  {formatRupiah(summary.today)}
                </ThemedText>
              </View>
              <View style={[styles.badge, { backgroundColor: 'rgba(255,255,255,0.25)' }]}>
                <ThemedText style={{ fontSize: 13, color: '#fff', fontWeight: '700' }}>
                  {isUp ? '\u25B2' : '\u25BC'} {Math.abs(percentChange).toFixed(1)}%
                </ThemedText>
              </View>
            </View>
            <View style={styles.compSub}>
              <ThemedText style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)' }}>
                Kemarin: {formatRupiah(summary.yesterday)}
              </ThemedText>
              <ThemedText style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)' }}>
                Rata-rata: {formatRupiah(summary.avgPerTransaction)}/trx
              </ThemedText>
            </View>
          </GradientView>

          {/* Grafik 7 Hari */}
          <Card padding={16}>
            <ThemedText style={styles.sectionTitle}>Tren 7 Hari</ThemedText>
            <View style={styles.chartRow}>
              {summary.weekTrend.map((d, i) => (
                <View key={i} style={styles.chartCol}>
                  <View style={styles.barWrapper}>
                    <View style={[styles.bar, { height: `${(d.total / maxTrend) * 100}%`, backgroundColor: d.label === HARI_INI ? Colors.tint : Colors.disabled }]} />
                  </View>
                  <ThemedText style={styles.barLabel}>{d.label === HARI_INI ? 'Sekarang' : d.label}</ThemedText>
                </View>
              ))}
            </View>
          </Card>

          {/* Quick Actions Grid */}
          <View style={styles.quickGrid}>
            <GradientButton onPress={() => router.push('/transaksi')}>
              <IconSymbol name="cart.fill" size={24} color="#FFF" />
              <ThemedText style={styles.quickLabel}>Mulai Menjual</ThemedText>
            </GradientButton>
          </View>
        </ScrollView>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 24, gap: 16 },
  largeTitle: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  brandIcon: { fontSize: 36, lineHeight: 40 },
  brandSub: { fontSize: 13, color: Colors.secondaryLabel },
  cardsRow: { flexDirection: 'row', gap: 12, marginBottom: 4 },
  statCard: { flex: 1, alignItems: 'center', gap: 2 },
  iconTile: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  statIcon: { fontSize: 24, lineHeight: 28 },
  statNumber: { fontSize: 20, fontWeight: 'bold', lineHeight: 24 },
  statLabel: { fontSize: 11, color: Colors.secondaryLabel, textAlign: 'center' },
  compHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  revenueCard: {
    borderRadius: 20,
    padding: 16,
    overflow: 'hidden',
    ...Shadows.md,
  },
  revenueDeco1: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: Colors.brandLight,
    opacity: 0.45,
    top: -90,
    right: -40,
  },
  revenueDeco2: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: '#C4B5FD',
    opacity: 0.35,
    bottom: -75,
    left: 90,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  compSub: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.secondaryLabel,
    marginBottom: 10,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: 64,
  },
  chartCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  barWrapper: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  bar: {
    width: '80%',
    borderRadius: 6,
    minHeight: 4,
  },
  barLabel: {
    fontSize: 10,
    color: Colors.secondaryLabel,
    textAlign: 'center',
  },
  quickGrid: {
    marginTop: 4,
  },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 18,
    borderRadius: 16,
    backgroundColor: Colors.tint,
    ...Shadows.sm,
  },
  quickLabel: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
});