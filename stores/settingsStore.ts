import { create } from 'zustand';
import type { SQLiteDatabase } from '@/services/database';

interface SettingsState {
  storeName: string;
  businessType: string;
  ownerPin: string;
  loading: boolean;
  loadSettings: (db: SQLiteDatabase) => Promise<void>;
  saveSettings: (db: SQLiteDatabase, storeName: string, businessType: string) => Promise<void>;
  saveOwnerPin: (db: SQLiteDatabase, pin: string) => Promise<void>;
  verifyOwnerPin: (pin: string) => boolean;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  storeName: 'POS Offline',
  businessType: 'Toko',
  ownerPin: '',
  loading: false,

  loadSettings: async (db) => {
    set({ loading: true });
    try {
      const rows = await db.getAllAsync<{ key: string; value: string }>(
        'SELECT key, value FROM settings'
      );
      const map: Record<string, string> = {};
      for (const row of rows) {
        map[row.key] = row.value;
      }
      set({
        storeName: map.store_name ?? 'POS Offline',
        businessType: map.business_type ?? 'Toko',
        ownerPin: map.owner_pin ?? '',
        loading: false,
      });
    } catch (e) {
      try {
        await db.execAsync(`
          CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
          );
          INSERT OR IGNORE INTO settings (key, value) VALUES ('store_name', 'POS Offline');
          INSERT OR IGNORE INTO settings (key, value) VALUES ('business_type', 'Toko');
        `);
        const rows = await db.getAllAsync<{ key: string; value: string }>(
          'SELECT key, value FROM settings'
        );
        const map: Record<string, string> = {};
        for (const row of rows) {
          map[row.key] = row.value;
        }
        set({
          storeName: map.store_name ?? 'POS Offline',
          businessType: map.business_type ?? 'Toko',
          ownerPin: map.owner_pin ?? '',
          loading: false,
        });
      } catch (e2) {
        console.error('loadSettings retry error:', e2);
        set({ loading: false });
      }
    }
  },

  saveSettings: async (db, storeName, businessType) => {
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.runAsync(
        'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
        'store_name',
        storeName
      );
      await txn.runAsync(
        'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
        'business_type',
        businessType
      );
    });
    set({ storeName, businessType });
  },

  saveOwnerPin: async (db, pin) => {
    await db.runAsync(
      'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
      'owner_pin',
      pin
    );
    set({ ownerPin: pin });
  },

  verifyOwnerPin: (pin) => {
    const { ownerPin } = get();
    if (!ownerPin) return true; // No PIN set, allow action
    return pin === ownerPin;
  },
}));

