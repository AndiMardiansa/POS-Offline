import { Colors } from '@/constants/theme';
import { useEffect, useState, useRef } from 'react';
import { Modal, Pressable, StyleSheet, View, TextInput } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Card } from '@/components/ui/card';
import { IconSymbol } from '@/components/ui/icon-symbol';

interface PinModalProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  onVerify: (pin: string) => void;
  onCancel: () => void;
}

export function PinModal({
  visible,
  title = 'Masukkan PIN Owner',
  subtitle = 'PIN diperlukan untuk melanjutkan aksi ini',
  onVerify,
  onCancel,
}: PinModalProps) {
  const [pin, setPin] = useState('');
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      setPin('');
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [visible]);

  const handleNumPress = (num: string) => {
    if (pin.length < 6) {
      const newPin = pin + num;
      setPin(newPin);
    }
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
  };

  const handleConfirm = () => {
    if (pin.length < 4) return;
    onVerify(pin);
  };

  const numKeys = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['', '0', 'back'],
  ];

  return (
    <Modal visible={visible} transparent animationType="fade">
      <ThemedView style={styles.overlay}>
        <Card style={styles.container} padding={24}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <IconSymbol name="exclamationmark.triangle.fill" size={28} color="#FFF" />
            </View>
            <ThemedText type="subtitle" style={{ textAlign: 'center', marginTop: 12 }}>
              {title}
            </ThemedText>
            <ThemedText style={styles.subtitle}>{subtitle}</ThemedText>
          </View>

          {/* PIN dots */}
          <Pressable style={styles.dotsRow} onPress={() => inputRef.current?.focus()}>
            {Array.from({ length: 6 }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  i < pin.length && styles.dotFilled,
                ]}
              />
            ))}
          </Pressable>

          <TextInput
            ref={inputRef}
            style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
            value={pin}
            onChangeText={(text) => {
              const raw = text.replace(/[^0-9]/g, '').slice(0, 6);
              setPin(raw);
            }}
            keyboardType="numeric"
            autoFocus
            showSoftInputOnFocus={false}
            onSubmitEditing={handleConfirm}
          />



          {/* Numpad */}
          <View style={styles.numpad}>
            {numKeys.map((row, ri) => (
              <View key={ri} style={styles.numpadRow}>
                {row.map((key) => {
                  if (key === '') {
                    return <View key={`empty-${ri}`} style={styles.numpadKey} />;
                  }
                  if (key === 'back') {
                    return (
                      <Pressable
                        key={key}
                        style={({ pressed }) => [
                          styles.numpadKey,
                          pressed && styles.numpadKeyPressed,
                        ]}
                        onPress={handleBackspace}
                      >
                        <IconSymbol name="delete.left.fill" size={22} color={Colors.text} />
                      </Pressable>
                    );
                  }
                  return (
                    <Pressable
                      key={key}
                      style={({ pressed }) => [
                        styles.numpadKey,
                        pressed && styles.numpadKeyPressed,
                      ]}
                      onPress={() => handleNumPress(key)}
                    >
                      <ThemedText style={styles.numpadKeyText}>{key}</ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>

          {/* Actions */}
          <View style={styles.actions}>
            <Pressable style={styles.cancelBtn} onPress={onCancel}>
              <ThemedText style={{ color: Colors.muted, fontWeight: '600' }}>Batal</ThemedText>
            </Pressable>
            <Pressable
              style={[styles.confirmBtn, pin.length < 4 && styles.confirmBtnDisabled]}
              onPress={handleConfirm}
              disabled={pin.length < 4}
            >
              <ThemedText style={{ color: '#FFF', fontWeight: '700' }}>Verifikasi</ThemedText>
            </Pressable>
          </View>
        </Card>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  container: {
    width: '85%',
    maxWidth: 360,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FF9500',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    fontSize: 12,
    color: Colors.secondaryLabel,
    textAlign: 'center',
    marginTop: 4,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 20,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: Colors.border,
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: Colors.tint,
    borderColor: Colors.tint,
  },
  numpad: {
    gap: 6,
  },
  numpadRow: {
    flexDirection: 'row',
    gap: 6,
  },
  numpadKey: {
    flex: 1,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.systemGray5,
  },
  numpadKeyPressed: {
    backgroundColor: Colors.border,
  },
  numpadKeyText: {
    fontSize: 22,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  cancelBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
    backgroundColor: Colors.systemGray5,
  },
  confirmBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
    backgroundColor: Colors.tint,
  },
  confirmBtnDisabled: {
    opacity: 0.4,
  },
});
