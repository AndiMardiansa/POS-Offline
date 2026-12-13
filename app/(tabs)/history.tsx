import * as ScreenOrientation from 'expo-screen-orientation';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useLockOrientation } from '@/hooks/use-orientation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useTransactionStore, type PeriodFilter, type Transaction } from '@/stores/transactionStore';
import { usePrinterStore } from '@/stores/printerStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useAlertStore } from '@/stores/alertStore';
import { PinModal } from '@/components/ui/pin-modal';
import { printReceipt } from '@/services/print';
import { useRouter } from 'expo-router';
import { Colors, Shadows } from '@/constants/theme';

export default function HistoryScreen() {
  useLockOrientation(ScreenOrientation.OrientationLock.PORTRAIT_UP);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const db = useSQLiteContext();
  const { transactions, loading, hasMore, loadTransactions } = useTransactionStore();
  const { printerTarget } = usePrinterStore();
  const { storeName, businessType, ownerPin, verifyOwnerPin } = useSettingsStore();
  const [selected, setSelected] = useState<Transaction | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [page, setPage] = useState(1);
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [pendingDeleteTransaction, setPendingDeleteTransaction] = useState<Transaction | null>(null);

  useEffect(() => {
    setPage(1);
    loadTransactions(db, period, 1);
  }, [db, period, loadTransactions]);

  const selectTransaction = async (t: Transaction) => {
    setSelected(t);
    const rows = await db.getAllAsync<any>(
      'SELECT * FROM transaction_items WHERE transaction_id = ?',
      t.id
    );
    setItems(rows);
  };

  const handleLoadMore = () => {
    if (!loading && hasMore) {
      const nextPage = page + 1;
      setPage(nextPage);
      loadTransactions(db, period, nextPage);
    }
  };

  const formatDate = (date: string) => {
    const d = new Date(date);
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handlePrint = async (t: Transaction) => {
    if (!printerTarget) {
      useAlertStore.getState().showAlert('Printer belum terhubung', 'Hubungkan printer di tab Printer terlebih dahulu.', [
        { text: 'Batal', style: 'cancel' },
        { text: 'Buka Printer', onPress: () => router.push('/(tabs)/printer') },
      ]);
      return;
    }

    try {
      await printReceipt({
        transactionId: t.id,
        createdAt: t.created_at,
        items: items.map((i) => ({
          product_name: i.product_name,
          quantity: i.quantity,
          product_price: i.product_price,
          subtotal: i.subtotal,
        })),
        total: t.total,
        paymentMethod: t.payment_method,
        paymentAmount: t.payment_amount,
        change: t.change,
        storeName,
        storeAddress: businessType,
      });
      useAlertStore.getState().showAlert('Sukses', 'Struk berhasil dicetak');
    } catch {
      useAlertStore.getState().showAlert('Gagal', 'Cetak struk gagal. Periksa koneksi printer.');
    }
  };

  const handleDelete = (t: Transaction) => {
    if (!ownerPin) {
      // No PIN set yet — block deletion, guide owner to set PIN
      useAlertStore.getState().showAlert(
        'PIN Belum Diatur',
        'Hanya owner yang dapat menghapus transaksi. Silakan atur PIN owner terlebih dahulu di menu Pengaturan → Keamanan.',
        [{ text: 'OK' }],
        'warning'
      );
      return;
    }
    // PIN is set, require verification first
    setPendingDeleteTransaction(t);
    setPinModalVisible(true);
  };

  const confirmDelete = (t: Transaction) => {
    useAlertStore.getState().showAlert(
      'Hapus Transaksi',
      `Yakin ingin menghapus transaksi #${String(t.id).padStart(3, '0')}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await db.runAsync('DELETE FROM transaction_items WHERE transaction_id = ?', t.id);
              await db.runAsync('DELETE FROM transactions WHERE id = ?', t.id);
              loadTransactions(db, period, page);
              setSelected(null);
              useAlertStore.getState().showAlert('Berhasil', 'Transaksi berhasil dihapus');
            } catch (e: any) {
              console.error('Delete Transaction Error:', e);
              useAlertStore.getState().showAlert('Gagal', 'Gagal menghapus transaksi: ' + (e?.message || String(e)));
            }
          },
        },
      ]
    );
  };

  const handlePinVerify = (pin: string) => {
    if (verifyOwnerPin(pin)) {
      setPinModalVisible(false);
      if (pendingDeleteTransaction) {
        confirmDelete(pendingDeleteTransaction);
        setPendingDeleteTransaction(null);
      }
    } else {
      useAlertStore.getState().showAlert('PIN Salah', 'PIN yang Anda masukkan tidak sesuai. Hubungi owner untuk menghapus transaksi.');
      setPinModalVisible(false);
      setPendingDeleteTransaction(null);
    }
  };

  const periods: { key: PeriodFilter; label: string }[] = [
    { key: 'today', label: 'Hari Ini' },
    { key: 'week', label: '7 Hari' },
    { key: 'month', label: '30 Hari' },
    { key: 'all', label: 'Semua' },
  ];

  if (selected) {
    return (
      <ThemedView style={[styles.container, { paddingLeft: insets.left + 16, paddingRight: insets.right + 16, paddingBottom: 100 }]}>
        <Pressable onPress={() => setSelected(null)} style={styles.backRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <IconSymbol name="chevron.left" size={18} color={Colors.tint} />
            <ThemedText style={{ color: Colors.tint, fontWeight: '600', fontSize: 14 }}>Kembali</ThemedText>
          </View>
        </Pressable>

        <Card style={{ marginBottom: 16 }}>
          <ThemedText style={[styles.largeTitle, { marginBottom: 12 }]}>Detail Transaksi</ThemedText>
          <View style={styles.detailRow}>
            <ThemedText style={{ color: Colors.secondaryLabel }}>Tanggal</ThemedText>
            <ThemedText type="defaultSemiBold">{formatDate(selected.created_at)}</ThemedText>
          </View>
          <View style={styles.detailRow}>
            <ThemedText style={{ color: Colors.secondaryLabel }}>Pembayaran</ThemedText>
            <Badge
              label={selected.payment_method.toUpperCase()}
              variant={selected.payment_method === 'qris' ? 'info' : 'success'}
            />
          </View>
          <View style={styles.detailRow}>
            <ThemedText style={{ color: Colors.secondaryLabel }}>Bayar</ThemedText>
            <ThemedText type="defaultSemiBold">Rp {selected.payment_amount.toLocaleString()}</ThemedText>
          </View>
          <View style={styles.detailRow}>
            <ThemedText style={{ color: Colors.secondaryLabel }}>Kembalian</ThemedText>
            <ThemedText type="defaultSemiBold">Rp {selected.change.toLocaleString()}</ThemedText>
          </View>
        </Card>

        <ThemedText type="defaultSemiBold" style={{ marginBottom: 8 }}>Item</ThemedText>
        <FlatList
          data={items}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ gap: 6 }}
          renderItem={({ item }) => (
            <Card padding={12}>
              <View style={styles.detailRow}>
                <ThemedText style={{ flex: 2 }}>{item.product_name}</ThemedText>
                <ThemedText style={{ flex: 1, textAlign: 'center' }}>{item.quantity}x</ThemedText>
                <ThemedText style={{ flex: 1, textAlign: 'right', fontWeight: '600' }}>
                  Rp {item.subtotal.toLocaleString()}
                </ThemedText>
              </View>
            </Card>
          )}
        />

        <Card style={{ marginTop: 12 }}>
          <View style={styles.detailRow}>
            <ThemedText type="defaultSemiBold" style={{ fontSize: 16 }}>Total</ThemedText>
            <ThemedText type="defaultSemiBold" style={{ fontSize: 16 }}>
              Rp {selected.total.toLocaleString()}
            </ThemedText>
          </View>
        </Card>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <Button
            title="Cetak Ulang Struk"
            variant="outline"
            size="sm"
            style={{ flex: 1 }}
            onPress={() => handlePrint(selected)}
          />
          <Button
            title={ownerPin ? '🔒 Hapus' : 'Hapus'}
            size="sm"
            style={{ flex: 1, backgroundColor: Colors.danger }}
            onPress={() => handleDelete(selected)}
          />
        </View>

        <PinModal
          visible={pinModalVisible}
          title="Verifikasi PIN Owner"
          subtitle="Masukkan PIN owner untuk menghapus transaksi"
          onVerify={handlePinVerify}
          onCancel={() => {
            setPinModalVisible(false);
            setPendingDeleteTransaction(null);
          }}
        />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={[styles.container, { paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }]}>
      <ThemedText style={[styles.largeTitle, { marginBottom: 12 }]}>Riwayat Transaksi</ThemedText>

      <View style={styles.filterRow}>
        {periods.map((p) => (
          <Pressable
            key={p.key}
            style={[styles.filterBtn, period === p.key && styles.filterBtnActive]}
            onPress={() => setPeriod(p.key)}
          >
            <ThemedText
              style={[styles.filterBtnText, period === p.key && styles.filterBtnTextActive]}
            >
              {p.label}
            </ThemedText>
          </Pressable>
        ))}
      </View>

      <FlatList
        data={transactions}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 100 }}
        renderItem={({ item }) => (
          <Pressable onPress={() => selectTransaction(item)}>
            <Card style={styles.transactionCard}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ThemedText type="defaultSemiBold">#{item.id}</ThemedText>
                  <Badge
                    label={item.payment_method.toUpperCase()}
                    variant={item.payment_method === 'qris' ? 'info' : 'success'}
                  />
                </View>
                <ThemedText style={{ color: Colors.secondaryLabel, fontSize: 12 }}>
                  {formatDate(item.created_at)}
                </ThemedText>
                <ThemedText type="defaultSemiBold">
                  Rp {item.total.toLocaleString()}
                </ThemedText>
              </View>
              <IconSymbol name="chevron.right" size={20} color={Colors.muted} />
            </Card>
          </Pressable>
        )}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        ListFooterComponent={
          loading ? (
            <ActivityIndicator size="small" color={Colors.tint} style={{ paddingVertical: 16 }} />
          ) : !hasMore && transactions.length > 0 ? (
            <ThemedText style={{ textAlign: 'center', color: Colors.muted, paddingVertical: 12, fontSize: 12 }}>
              Semua transaksi telah dimuat
            </ThemedText>
          ) : null
        }
        ListEmptyComponent={
          !loading ? (
            <EmptyState
              icon="list.bullet.clipboard"
              title="Belum ada transaksi"
              subtitle="Transaksi akan muncul di sini"
            />
          ) : null
        }
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  largeTitle: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  backRow: { marginBottom: 16 },
  filterRow: {
    flexDirection: 'row',
    gap: 20,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  filterBtn: {
    paddingVertical: 10,
    paddingHorizontal: 2,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
    marginBottom: -1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtnActive: {
    borderBottomColor: Colors.brand,
  },
  filterBtnText: {
    fontSize: 14,
    color: Colors.secondaryLabel,
    fontWeight: '500',
  },
  filterBtnTextActive: {
    color: Colors.brand,
    fontWeight: '700',
  },
  transactionCard: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
});
