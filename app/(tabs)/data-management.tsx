import DateTimePicker from '@react-native-community/datetimepicker';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAlertStore } from '@/stores/alertStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { PinModal } from '@/components/ui/pin-modal';
import { Colors } from '@/constants/theme';
import { useLockOrientation } from '@/hooks/use-orientation';
import {
  deleteTransactions,
  exportTransactionsToCSV,
  shareFile,
  backupDatabaseToJson,
  pickAndRestoreDatabase
} from '@/services/export';
import { useRouter } from 'expo-router';

export default function DataManagementScreen() {
  useLockOrientation(ScreenOrientation.OrientationLock.PORTRAIT_UP);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const db = useSQLiteContext();
  const { ownerPin, verifyOwnerPin } = useSettingsStore();

  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [pendingDeleteAction, setPendingDeleteAction] = useState<'all' | 'period' | 'restore' | null>(null);

  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(new Date());

  const formatDateInput = (d: Date) => {
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${yyyy}-${mm}-${dd}`;
  };

  const formatDateLabel = (d: Date) => {
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const handleExport = async (all: boolean) => {
    setExporting(true);
    try {
      const start = all ? undefined : formatDateInput(startDate);
      const end = all ? undefined : formatDateInput(endDate);
      const fileUri = await exportTransactionsToCSV(db, start, end);
      if (!fileUri) {
        useAlertStore.getState().showAlert('Tidak ada data', 'Tidak ada transaksi untuk diexport');
        return;
      }
      await shareFile(fileUri);
    } catch (e: any) {
      useAlertStore.getState().showAlert('Gagal', e?.message ?? 'Export gagal');
    } finally {
      setExporting(false);
    }
  };

  const handleBackup = async () => {
    setBackingUp(true);
    try {
      const fileUri = await backupDatabaseToJson(db);
      await shareFile(fileUri, 'application/json');
    } catch (e: any) {
      useAlertStore.getState().showAlert('Gagal', e?.message ?? 'Backup gagal');
    } finally {
      setBackingUp(false);
    }
  };

  const handleRestore = () => {
    if (ownerPin) {
      setPendingDeleteAction('restore');
      setPinModalVisible(true);
    } else {
      confirmRestore();
    }
  };

  const confirmRestore = () => {
    useAlertStore.getState().showAlert(
      'Restore Database',
      'Yakin ingin me-restore database? Tindakan ini akan MENGHAPUS semua data saat ini dan menggantinya dengan data dari file backup.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Restore',
          style: 'destructive',
          onPress: async () => {
            setRestoring(true);
            try {
              const success = await pickAndRestoreDatabase(db);
              if (success) {
                useAlertStore.getState().showAlert(
                  'Berhasil', 
                  'Database berhasil direstore! Muat ulang (reload) aplikasi untuk melihat perubahan.'
                );
              }
            } catch (e: any) {
              useAlertStore.getState().showAlert('Gagal', e?.message ?? 'Gagal me-restore database');
            } finally {
              setRestoring(false);
            }
          },
        },
      ]
    );
  };

  const handleDeleteAll = () => {
    if (ownerPin) {
      setPendingDeleteAction('all');
      setPinModalVisible(true);
    } else {
      confirmDeleteAll();
    }
  };

  const confirmDeleteAll = () => {
    useAlertStore.getState().showAlert(
      'Hapus Semua Transaksi',
      'Yakin ingin menghapus SEMUA riwayat transaksi?\nData yang dihapus tidak dapat dikembalikan.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus Semua',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              const count = await deleteTransactions(db);
              useAlertStore.getState().showAlert('Berhasil', `${count} transaksi berhasil dihapus`);
            } catch (e: any) {
              console.error('Delete All Error:', e);
              useAlertStore.getState().showAlert('Gagal', 'Gagal menghapus transaksi: ' + (e?.message || String(e)));
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  const handleDeleteByPeriod = () => {
    if (ownerPin) {
      setPendingDeleteAction('period');
      setPinModalVisible(true);
    } else {
      confirmDeleteByPeriod();
    }
  };

  const confirmDeleteByPeriod = () => {
    useAlertStore.getState().showAlert(
      'Hapus Transaksi per Periode',
      `Hapus semua transaksi dari ${formatDateLabel(startDate)} hingga ${formatDateLabel(endDate)}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              const count = await deleteTransactions(
                db,
                formatDateInput(startDate),
                formatDateInput(endDate)
              );
              useAlertStore.getState().showAlert('Berhasil', `${count} transaksi berhasil dihapus`);
            } catch (e: any) {
              console.error('Delete Period Error:', e);
              useAlertStore.getState().showAlert('Gagal', 'Gagal menghapus transaksi: ' + (e?.message || String(e)));
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  const handlePinVerify = (pin: string) => {
    if (verifyOwnerPin(pin)) {
      setPinModalVisible(false);
      if (pendingDeleteAction === 'all') {
        confirmDeleteAll();
      } else if (pendingDeleteAction === 'period') {
        confirmDeleteByPeriod();
      } else if (pendingDeleteAction === 'restore') {
        confirmRestore();
      }
      setPendingDeleteAction(null);
    } else {
      useAlertStore.getState().showAlert('PIN Salah', 'PIN yang Anda masukkan tidak sesuai. Hubungi owner.');
      setPinModalVisible(false);
      setPendingDeleteAction(null);
    }
  };

  return (
    <ThemedView style={[styles.container, { paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }]}>
      <Pressable onPress={() => router.back()} style={styles.backRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <IconSymbol name="chevron.left" size={18} color={Colors.tint} />
          <ThemedText style={{ color: Colors.tint, fontWeight: '600' }}>Kembali</ThemedText>
        </View>
      </Pressable>

      <ThemedText style={[styles.largeTitle, { marginBottom: 20 }]}>Manajemen Data</ThemedText>

      {/* Export section */}
      <Card padding={16} style={{ marginBottom: 16, gap: 12 }}>
        <View style={styles.sectionHeader}>
          <IconSymbol name="square.and.arrow.up.fill" size={24} color="#34C759" />
          <ThemedText type="defaultSemiBold" style={{ fontSize: 16 }}>Export Data Penjualan</ThemedText>
        </View>

        <View style={styles.dateRow}>
          <View style={{ flex: 1 }}>
            <ThemedText style={styles.dateLabel}>Tanggal Mulai</ThemedText>
            <Pressable onPress={() => setShowStartPicker(true)} style={styles.dateInput}>
              <ThemedText>{formatDateLabel(startDate)}</ThemedText>
            </Pressable>
          </View>
          <ThemedText style={{ marginTop: 24 }}>{'\u2013'}</ThemedText>
          <View style={{ flex: 1 }}>
            <ThemedText style={styles.dateLabel}>Tanggal Selesai</ThemedText>
            <Pressable onPress={() => setShowEndPicker(true)} style={styles.dateInput}>
              <ThemedText>{formatDateLabel(endDate)}</ThemedText>
            </Pressable>
          </View>
        </View>

        {showStartPicker && (
          <DateTimePicker
            value={startDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            maximumDate={new Date()}
            onChange={(_, date) => {
              setShowStartPicker(false);
              if (date) setStartDate(date);
            }}
          />
        )}
        {showEndPicker && (
          <DateTimePicker
            value={endDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            maximumDate={new Date()}
            onChange={(_, date) => {
              setShowEndPicker(false);
              if (date) setEndDate(date);
            }}
          />
        )}

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            title="Export Periode"
            size="sm"
            style={{ flex: 1 }}
            onPress={() => handleExport(false)}
            disabled={exporting}
          />
          <Button
            title="Export Semua"
            variant="outline"
            size="sm"
            style={{ flex: 1 }}
            onPress={() => handleExport(true)}
            disabled={exporting}
          />
        </View>
        {exporting && <ActivityIndicator size="small" color={Colors.tint} />}
      </Card>

      {/* Backup & Restore section */}
      <Card padding={16} style={{ marginBottom: 16, gap: 12 }}>
        <View style={styles.sectionHeader}>
          <IconSymbol name="archivebox.fill" size={24} color={Colors.tint} />
          <ThemedText type="defaultSemiBold" style={{ fontSize: 16 }}>Backup & Restore Database</ThemedText>
        </View>

        <ThemedText style={{ fontSize: 13, color: Colors.secondaryLabel, marginBottom: 8 }}>
          Backup seluruh data (produk, pengaturan, dan transaksi) ke dalam file JSON, atau restore data dari file backup.
        </ThemedText>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            title="Backup Database"
            size="sm"
            style={{ flex: 1 }}
            onPress={handleBackup}
            disabled={backingUp || restoring}
          />
          <Button
            title="Restore Database"
            variant="outline"
            size="sm"
            style={{ flex: 1, borderColor: Colors.danger }}
            textStyle={{ color: Colors.danger }}
            onPress={handleRestore}
            disabled={backingUp || restoring}
          />
        </View>
        {(backingUp || restoring) && <ActivityIndicator size="small" color={Colors.tint} />}
      </Card>

      {/* Delete section */}
      <Card padding={16} style={{ gap: 12 }}>
        <View style={styles.sectionHeader}>
          <IconSymbol name="exclamationmark.triangle.fill" size={24} color={Colors.danger} />
          <ThemedText type="defaultSemiBold" style={{ fontSize: 16, color: Colors.danger }}>
            Hapus Data Transaksi
          </ThemedText>
        </View>

        <View style={styles.dateRow}>
          <View style={{ flex: 1 }}>
            <ThemedText style={styles.dateLabel}>Tanggal Mulai</ThemedText>
            <Pressable onPress={() => setShowStartPicker(true)} style={styles.dateInput}>
              <ThemedText>{formatDateLabel(startDate)}</ThemedText>
            </Pressable>
          </View>
          <ThemedText style={{ marginTop: 24 }}>{'\u2013'}</ThemedText>
          <View style={{ flex: 1 }}>
            <ThemedText style={styles.dateLabel}>Tanggal Selesai</ThemedText>
            <Pressable onPress={() => setShowEndPicker(true)} style={styles.dateInput}>
              <ThemedText>{formatDateLabel(endDate)}</ThemedText>
            </Pressable>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            title="Hapus Periode"
            variant="outline"
            size="sm"
            style={{ flex: 1, borderColor: Colors.danger }}
            textStyle={{ color: Colors.danger }}
            onPress={handleDeleteByPeriod}
            disabled={deleting}
          />
          <Button
            title="Hapus Semua"
            size="sm"
            style={{ flex: 1, backgroundColor: Colors.danger }}
            onPress={handleDeleteAll}
            disabled={deleting}
          />
        </View>
        {deleting && <ActivityIndicator size="small" color={Colors.danger} />}
      </Card>

      <PinModal
        visible={pinModalVisible}
        title="Verifikasi PIN Owner"
        subtitle="Masukkan PIN owner untuk menghapus data transaksi"
        onVerify={handlePinVerify}
        onCancel={() => {
          setPinModalVisible(false);
          setPendingDeleteAction(null);
        }}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  largeTitle: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  backRow: { marginBottom: 12 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateLabel: {
    fontSize: 11,
    color: Colors.secondaryLabel,
    marginBottom: 4,
  },
  dateInput: {
    borderWidth: 0,
    borderRadius: 12,
    padding: 12,
    backgroundColor: Colors.systemGray6,
  },
});