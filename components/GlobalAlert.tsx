import React, { useEffect } from 'react';
import { Modal, StyleSheet, View, Platform } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors } from '@/constants/theme';
import { useAlertStore } from '@/stores/alertStore';

export function GlobalAlert() {
  const { visible, title, message, type, buttons, hideAlert } = useAlertStore();

  useEffect(() => {
    if (visible && Platform.OS === 'web') {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const primaryBtn = buttons.length > 1 ? buttons.find(b => b.style !== 'cancel') || buttons[buttons.length - 1] : buttons[0];
          if (primaryBtn) {
            hideAlert();
            if (primaryBtn.onPress) {
              setTimeout(primaryBtn.onPress, 100);
            }
          }
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [visible, buttons, hideAlert]);

  if (!visible) return null;

  const getIconName = () => {
    switch (type) {
      case 'success': return 'checkmark.circle.fill';
      case 'error': return 'xmark.octagon.fill';
      case 'warning': return 'exclamationmark.triangle.fill';
      default: return 'info.circle.fill';
    }
  };

  const getIconColor = () => {
    switch (type) {
      case 'success': return Colors.success;
      case 'error': return Colors.danger;
      case 'warning': return '#FF9500';
      default: return Colors.tint;
    }
  };

  const getIconBgColor = () => {
    switch (type) {
      case 'success': return Colors.successBg;
      case 'error': return '#fce4ec';
      case 'warning': return '#fff3e0';
      default: return '#e3f2fd';
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <ThemedView style={styles.modalOverlay}>
        <Card padding={24} style={[styles.modalContent, { alignItems: 'center' }]}>
          <View style={[styles.iconContainer, { backgroundColor: getIconBgColor() }]}>
            <IconSymbol name={getIconName()} size={32} color={getIconColor()} />
          </View>
          <ThemedText type="title" style={{ marginBottom: 8, textAlign: 'center' }}>{title}</ThemedText>
          <ThemedText style={{ textAlign: 'center', color: Colors.placeholder, marginBottom: 24 }}>
            {message}
          </ThemedText>
          <View style={styles.buttonRow}>
            {buttons.map((btn, index) => {
              const isDestructive = btn.style === 'destructive';
              const isCancel = btn.style === 'cancel';
              
              let dynamicBgColor = undefined;
              if (isDestructive) {
                dynamicBgColor = Colors.danger;
              } else if (!isCancel) {
                switch (type) {
                  case 'success': dynamicBgColor = Colors.success; break;
                  case 'error': dynamicBgColor = Colors.danger; break;
                  case 'warning': dynamicBgColor = '#FF9500'; break;
                  default: dynamicBgColor = Colors.tint; break;
                }
              }

              return (
                <Button
                  key={index}
                  title={btn.text}
                  variant={isCancel ? 'outline' : 'primary'}
                  style={[
                    styles.button,
                    dynamicBgColor ? { backgroundColor: dynamicBgColor, borderColor: dynamicBgColor } : null,
                  ]}
                  onPress={() => {
                    hideAlert();
                    if (btn.onPress) {
                      // Slight delay to allow modal to close before executing action
                      setTimeout(btn.onPress, 100);
                    }
                  }}
                />
              );
            })}
          </View>
        </Card>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 24,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  button: {
    flex: 1,
  },
});
