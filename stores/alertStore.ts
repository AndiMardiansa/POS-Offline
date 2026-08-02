import { create } from 'zustand';

export type AlertButton = {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
};

export type AlertType = 'success' | 'error' | 'warning' | 'info';

interface AlertState {
  visible: boolean;
  title: string;
  message: string;
  type: AlertType;
  buttons: AlertButton[];
  showAlert: (title: string, message: string, buttons?: AlertButton[], type?: AlertType) => void;
  hideAlert: () => void;
}

export const useAlertStore = create<AlertState>((set) => ({
  visible: false,
  title: '',
  message: '',
  type: 'info',
  buttons: [],
  showAlert: (title, message, buttons, type) => {
    // Determine type automatically from title if not provided
    let inferredType: AlertType = type || 'info';
    if (!type) {
      const lowerTitle = title.toLowerCase();
      if (lowerTitle.includes('error') || lowerTitle.includes('gagal') || lowerTitle.includes('hapus')) {
        inferredType = 'error';
      } else if (lowerTitle.includes('sukses') || lowerTitle.includes('berhasil')) {
        inferredType = 'success';
      } else if (lowerTitle.includes('peringatan') || lowerTitle.includes('yakin')) {
        inferredType = 'warning';
      }
    }

    set({
      visible: true,
      title,
      message,
      buttons: buttons || [{ text: 'OK' }],
      type: inferredType,
    });
  },
  hideAlert: () => {
    set({ visible: false });
  },
}));
