import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { Platform } from 'react-native';
import type { SQLiteDatabase } from '@/services/database';

interface ExportRow {
  tanggal: string;
  invoice: string;
  produk: string;
  qty: number;
  harga_satuan: number;
  subtotal: number;
  total: number;
  metode_bayar: string;
  dibayar: number;
  kembalian: number;
}

function escapeCSV(val: string | number): string {
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatDate(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function formatInvoice(id: number): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `INV-${dd}${mm}${yy}-${String(id).padStart(3, '0')}`;
}

export async function exportTransactionsToCSV(
  db: SQLiteDatabase,
  startDate?: string,
  endDate?: string
): Promise<string> {
  let whereClause = '';
  const params: any[] = [];

  if (startDate && endDate) {
    whereClause = 'WHERE date(t.created_at) BETWEEN ? AND ?';
    params.push(startDate, endDate);
  }

  const rows = await db.getAllAsync<any>(
    `SELECT t.id, t.total, t.payment_method, t.payment_amount, t.change, t.created_at,
            ti.product_name, ti.product_price, ti.quantity, ti.subtotal
     FROM transactions t
     JOIN transaction_items ti ON ti.transaction_id = t.id
     ${whereClause}
     ORDER BY t.created_at DESC`,
    ...params
  );

  if (rows.length === 0) return '';

  const headers = [
    'Tanggal', 'Invoice', 'Produk', 'Qty',
    'Harga Satuan', 'Subtotal', 'Total Transaksi',
    'Metode Bayar', 'Dibayar', 'Kembalian',
  ];

  const csvLines: string[] = [headers.join(',')];
  let currentTransactionId = 0;
  let rowTotal = 0;
  let rowPayMethod = '';
  let rowPayAmount = 0;
  let rowChange = 0;
  let rowDate = '';

  for (const r of rows) {
    if (r.id !== currentTransactionId) {
      currentTransactionId = r.id;
      rowTotal = r.total;
      rowPayMethod = r.payment_method === 'tunai' ? 'Tunai' : 'QRIS';
      rowPayAmount = r.payment_amount;
      rowChange = r.change;
      rowDate = formatDate(new Date(r.created_at));
    }

    const line = [
      escapeCSV(rowDate),
      escapeCSV(formatInvoice(r.id)),
      escapeCSV(r.product_name),
      escapeCSV(r.quantity),
      escapeCSV(r.product_price),
      escapeCSV(r.subtotal),
      escapeCSV(rowTotal),
      escapeCSV(rowPayMethod),
      escapeCSV(rowPayAmount),
      escapeCSV(rowChange),
    ];
    csvLines.push(line.join(','));
  }

  const csv = csvLines.join('\n');
  const filename = `penjualan_${startDate ?? 'semua'}_${endDate ?? ''}.csv`.replace(/[<>:"/\\|?*]/g, '_');

  if (Platform.OS === 'web') {
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return '';
  }

  const file = new File(Paths.cache, filename);
  file.write(csv);
  return file.uri;
}

export async function shareFile(fileUri: string, mimeType: string = 'text/csv'): Promise<void> {
  if (!fileUri) return; // Jika kosong (misal di web sudah otomatis diunduh), abaikan
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Sharing tidak tersedia di perangkat ini');
  }
  await Sharing.shareAsync(fileUri, { mimeType });
}

export async function deleteTransactions(
  db: SQLiteDatabase,
  startDate?: string,
  endDate?: string
): Promise<number> {
  let whereClause = '';
  const params: any[] = [];

  if (startDate && endDate) {
    whereClause = 'WHERE date(created_at) BETWEEN ? AND ?';
    params.push(startDate, endDate);
  }

  const countResult = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) as count FROM transactions ${whereClause}`,
    ...params
  );

  const count = countResult?.count ?? 0;
  if (count === 0) return 0;

  if (startDate && endDate) {
    const txnRows = await db.getAllAsync<{ id: number }>(
      `SELECT id FROM transactions ${whereClause}`,
      ...params
    );
    for (const t of txnRows) {
      await db.runAsync('DELETE FROM transaction_items WHERE transaction_id = ?', t.id);
      await db.runAsync('DELETE FROM transactions WHERE id = ?', t.id);
    }
  } else {
    await db.runAsync('DELETE FROM transaction_items');
    await db.runAsync('DELETE FROM transactions');
  }

  return count;
}

export async function backupDatabaseToJson(db: SQLiteDatabase): Promise<string> {
  const settings = await db.getAllAsync('SELECT * FROM settings');
  const categories = await db.getAllAsync('SELECT * FROM categories');
  const products = await db.getAllAsync('SELECT * FROM products');
  const transactions = await db.getAllAsync('SELECT * FROM transactions');
  const transaction_items = await db.getAllAsync('SELECT * FROM transaction_items');

  const data = {
    version: 1,
    timestamp: new Date().toISOString(),
    settings,
    categories,
    products,
    transactions,
    transaction_items
  };

  const jsonString = JSON.stringify(data, null, 2);
  const filename = `backup_pos_${Date.now()}.json`;

  if (Platform.OS === 'web') {
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return '';
  }

  const file = new File(Paths.cache, filename);
  file.write(jsonString);
  return file.uri;
}

export async function pickAndRestoreDatabase(db: SQLiteDatabase): Promise<boolean> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain', '*/*'],
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return false;
    }

    const asset = result.assets[0];
    let jsonString = '';

    if (Platform.OS === 'web' && asset.file) {
      jsonString = await asset.file.text();
    } else {
      // Untuk platform native, gunakan fetch untuk membaca URI lokal
      const response = await fetch(asset.uri);
      jsonString = await response.text();
    }

    const data = JSON.parse(jsonString);
    if (!data.version || (!data.products && !data.transactions)) {
      throw new Error('Format file backup tidak valid');
    }

    // Eksekusi pemulihan data (tanpa withExclusiveTransactionAsync untuk dukungan web)
    await db.runAsync('DELETE FROM transaction_items');
    await db.runAsync('DELETE FROM transactions');
    await db.runAsync('DELETE FROM products');
    await db.runAsync('DELETE FROM categories');
    await db.runAsync('DELETE FROM settings');

    // 2. Restore settings
    if (data.settings && data.settings.length > 0) {
      const stmtSettings = await db.prepareAsync('INSERT INTO settings (key, value) VALUES (?, ?)');
      for (const s of data.settings) await stmtSettings.executeAsync([s.key, s.value]);
      await stmtSettings.finalizeAsync();
    }

    // 3. Restore categories
    if (data.categories && data.categories.length > 0) {
      const stmtCat = await db.prepareAsync('INSERT INTO categories (id, name, created_at) VALUES (?, ?, ?)');
      for (const c of data.categories) await stmtCat.executeAsync([c.id, c.name, c.created_at]);
      await stmtCat.finalizeAsync();
    }

    // 4. Restore products
    if (data.products && data.products.length > 0) {
      const stmtProd = await db.prepareAsync(
        'INSERT INTO products (id, name, price, stock, category_id, sku, image_path, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      for (const p of data.products) {
        await stmtProd.executeAsync([
          p.id, p.name, p.price, p.stock, p.category_id, p.sku, p.image_path, p.created_at, p.updated_at
        ]);
      }
      await stmtProd.finalizeAsync();
    }

    // 5. Restore transactions
    if (data.transactions && data.transactions.length > 0) {
      const stmtTx = await db.prepareAsync(
        'INSERT INTO transactions (id, total, payment_method, payment_amount, change, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      );
      for (const t of data.transactions) {
        await stmtTx.executeAsync([
          t.id, t.total, t.payment_method, t.payment_amount, t.change, t.created_at
        ]);
      }
      await stmtTx.finalizeAsync();
    }

    // 6. Restore transaction_items
    if (data.transaction_items && data.transaction_items.length > 0) {
      const stmtTxItem = await db.prepareAsync(
        'INSERT INTO transaction_items (id, transaction_id, product_id, product_name, product_price, quantity, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)'
      );
      for (const ti of data.transaction_items) {
        await stmtTxItem.executeAsync([
          ti.id, ti.transaction_id, ti.product_id, ti.product_name, ti.product_price, ti.quantity, ti.subtotal
        ]);
      }
      await stmtTxItem.finalizeAsync();
    }

    return true;
  } catch (error) {
    console.error('Restore error:', error);
    throw error;
  }
}