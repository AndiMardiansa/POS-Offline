import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { PinModal } from '@/components/ui/pin-modal';
import { Colors } from '@/constants/theme';
import { useLockOrientation } from '@/hooks/use-orientation';
import { useSettingsStore } from '@/stores/settingsStore';
import { useRouter } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAlertStore } from '@/stores/alertStore';

export default function StoreSettingsScreen() {
  useLockOrientation(ScreenOrientation.OrientationLock.PORTRAIT_UP);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const db = useSQLiteContext();
  const { storeName, businessType, ownerPin, loadSettings, saveSettings, saveOwnerPin, verifyOwnerPin } = useSettingsStore();

  const [name, setName] = useState(storeName);
  const [type, setType] = useState(businessType);
  const [saving, setSaving] = useState(false);

  // PIN management states
  const [pinAction, setPinAction] = useState<'set' | 'change' | 'remove' | null>(null);
  const [pinStep, setPinStep] = useState<'verify' | 'new' | 'confirm'>('verify');
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [newPinTemp, setNewPinTemp] = useState('');

  useEffect(() => {
    loadSettings(db);
  }, [db, loadSettings]);

  useEffect(() => {
    setName(storeName);
    setType(businessType);
  }, [storeName, businessType]);

  const handleSave = async () => {
    if (!name.trim()) {
      useAlertStore.getState().showAlert('Error', 'Nama toko tidak boleh kosong');
      return;
    }
    if (!type.trim()) {
      useAlertStore.getState().showAlert('Error', 'Jenis usaha tidak boleh kosong');
      return;
    }

    setSaving(true);
    try {
      await saveSettings(db, name.trim(), type.trim());
      useAlertStore.getState().showAlert('Berhasil', 'Pengaturan toko disimpan');
      router.back();
    } catch {
      useAlertStore.getState().showAlert('Error', 'Gagal menyimpan pengaturan');
    } finally {
      setSaving(false);
    }
  };

  // PIN management
  const handleSetPin = () => {
    setPinAction('set');
    setPinStep('new');
    setNewPinTemp('');
    setPinModalVisible(true);
  };

  const handleChangePin = () => {
    setPinAction('change');
    setPinStep('verify');
    setNewPinTemp('');
    setPinModalVisible(true);
  };

  const handleRemovePin = () => {
    setPinAction('remove');
    setPinStep('verify');
    setNewPinTemp('');
    setPinModalVisible(true);
  };

  const handlePinVerify = async (pin: string) => {
    if (pinAction === 'set') {
      if (pinStep === 'new') {
        // First entry of new PIN
        setNewPinTemp(pin);
        setPinStep('confirm');
        // Keep modal open but reset it
        setPinModalVisible(false);
        setTimeout(() => setPinModalVisible(true), 200);
        return;
      }
      if (pinStep === 'confirm') {
        if (pin === newPinTemp) {
          await saveOwnerPin(db, pin);
          setPinModalVisible(false);
          resetPinState();
          useAlertStore.getState().showAlert('Berhasil', 'PIN Owner berhasil diatur! PIN ini akan diperlukan untuk menghapus transaksi.');
        } else {
          setPinModalVisible(false);
          resetPinState();
          useAlertStore.getState().showAlert('Gagal', 'PIN konfirmasi tidak cocok. Silakan coba lagi.');
        }
        return;
      }
    }

    if (pinAction === 'change') {
      if (pinStep === 'verify') {
        if (verifyOwnerPin(pin)) {
          setPinStep('new');
          setPinModalVisible(false);
          setTimeout(() => setPinModalVisible(true), 200);
        } else {
          setPinModalVisible(false);
          resetPinState();
          useAlertStore.getState().showAlert('PIN Salah', 'PIN lama yang Anda masukkan tidak sesuai.');
        }
        return;
      }
      if (pinStep === 'new') {
        setNewPinTemp(pin);
        setPinStep('confirm');
        setPinModalVisible(false);
        setTimeout(() => setPinModalVisible(true), 200);
        return;
      }
      if (pinStep === 'confirm') {
        if (pin === newPinTemp) {
          await saveOwnerPin(db, pin);
          setPinModalVisible(false);
          resetPinState();
          useAlertStore.getState().showAlert('Berhasil', 'PIN Owner berhasil diubah!');
        } else {
          setPinModalVisible(false);
          resetPinState();
          useAlertStore.getState().showAlert('Gagal', 'PIN konfirmasi tidak cocok. Silakan coba lagi.');
        }
        return;
      }
    }

    if (pinAction === 'remove') {
      if (verifyOwnerPin(pin)) {
        await saveOwnerPin(db, '');
        setPinModalVisible(false);
        resetPinState();
        useAlertStore.getState().showAlert('Berhasil', 'PIN Owner berhasil dihapus. Siapa saja bisa menghapus transaksi.');
      } else {
        setPinModalVisible(false);
        resetPinState();
        useAlertStore.getState().showAlert('PIN Salah', 'PIN yang Anda masukkan tidak sesuai.');
      }
    }
  };

  const resetPinState = () => {
    setPinAction(null);
    setPinStep('verify');
    setNewPinTemp('');
  };

  const getPinModalTitle = () => {
    if (pinAction === 'remove') return 'Masukkan PIN Lama';
    if (pinStep === 'verify') return 'Masukkan PIN Lama';
    if (pinStep === 'new') return 'Buat PIN Baru';
    if (pinStep === 'confirm') return 'Konfirmasi PIN Baru';
    return 'Masukkan PIN';
  };

  const getPinModalSubtitle = () => {
    if (pinAction === 'remove') return 'Verifikasi PIN untuk menghapus proteksi';
    if (pinStep === 'verify') return 'Masukkan PIN lama untuk melanjutkan';
    if (pinStep === 'new') return 'Masukkan PIN baru (4-6 digit)';
    if (pinStep === 'confirm') return 'Masukkan ulang PIN baru untuk konfirmasi';
    return '';
  };

  return (
    <ThemedView style={[styles.container, { paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }]}>
      <Pressable onPress={() => router.back()} style={styles.backRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <IconSymbol name="chevron.left" size={18} color={Colors.tint} />
          <ThemedText style={{ color: Colors.tint, fontWeight: '600' }}>Kembali</ThemedText>
        </View>
      </Pressable>

      <ThemedText style={[styles.largeTitle, { marginBottom: 20 }]}>Atur Toko</ThemedText>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100, gap: 16 }}>
        {/* Store info card */}
        <Card padding={16} style={{ gap: 16 }}>
          <View style={{ gap: 6 }}>
            <ThemedText type="defaultSemiBold" style={{ fontSize: 13, color: Colors.secondaryLabel }}>
              Nama Toko
            </ThemedText>
            <TextInput
              style={styles.input}
              placeholder="Contoh: Toko Sembako Berkah"
              placeholderTextColor={Colors.muted}
              value={name}
              onChangeText={setName}
            />
          </View>

          <View style={{ gap: 6 }}>
            <ThemedText type="defaultSemiBold" style={{ fontSize: 13, color: Colors.secondaryLabel }}>
              Jenis Usaha
            </ThemedText>
            <TextInput
              style={styles.input}
              placeholder="Contoh: Toko Sembako, Rumah Makan, Kafe"
              placeholderTextColor={Colors.muted}
              value={type}
              onChangeText={setType}
            />
          </View>

          <Button
            title={saving ? 'Menyimpan...' : 'Simpan'}
            onPress={handleSave}
            disabled={saving}
          />
        </Card>

        {/* PIN Owner card */}
        <Card padding={16} style={{ gap: 12 }}>
          <View style={styles.pinHeader}>
            <View style={styles.pinIconCircle}>
              <IconSymbol name="exclamationmark.triangle.fill" size={20} color="#FFF" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold" style={{ fontSize: 15 }}>PIN Owner</ThemedText>
              <ThemedText style={{ fontSize: 12, color: Colors.secondaryLabel }}>
                Proteksi hapus transaksi dari pegawai kasir
              </ThemedText>
            </View>
          </View>

          <View style={styles.pinStatus}>
            <ThemedText style={{ fontSize: 13, color: Colors.secondaryLabel }}>Status</ThemedText>
            <View style={[styles.pinBadge, { backgroundColor: ownerPin ? Colors.successBg : Colors.warningBg }]}>
              <ThemedText style={{ fontSize: 12, fontWeight: '600', color: ownerPin ? Colors.success : Colors.warning }}>
                {ownerPin ? 'Aktif' : 'Belum Diatur'}
              </ThemedText>
            </View>
          </View>

          {!ownerPin ? (
            <Button
              title="Atur PIN Owner"
              onPress={handleSetPin}
            />
          ) : (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title="Ubah PIN"
                variant="outline"
                size="sm"
                style={{ flex: 1 }}
                onPress={handleChangePin}
              />
              <Button
                title="Hapus PIN"
                size="sm"
                style={{ flex: 1, backgroundColor: Colors.danger }}
                onPress={handleRemovePin}
              />
            </View>
          )}

          <ThemedText style={{ fontSize: 11, color: Colors.secondaryLabel, lineHeight: 16 }}>
            {ownerPin
              ? '🔒 PIN aktif. Pegawai kasir harus memasukkan PIN owner untuk menghapus transaksi.'
              : '⚠️ PIN belum diatur. Siapa saja bisa menghapus transaksi. Atur PIN untuk keamanan.'}
          </ThemedText>
        </Card>
      </ScrollView>

      <PinModal
        visible={pinModalVisible}
        title={getPinModalTitle()}
        subtitle={getPinModalSubtitle()}
        onVerify={handlePinVerify}
        onCancel={() => {
          setPinModalVisible(false);
          resetPinState();
        }}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  largeTitle: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  backRow: { marginBottom: 12 },
  input: {
    borderWidth: 0,
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    backgroundColor: Colors.systemGray6,
  },
  pinHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pinIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FF9500',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinStatus: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  pinBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
});

