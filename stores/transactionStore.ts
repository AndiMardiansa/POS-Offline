import { create } from 'zustand';
import type { SQLiteDatabase } from '@/services/database';

export interface CartItem {
  product_id: number;
  product_name: string;
  product_price: number;
  product_stock: number;
  quantity: number;
  subtotal: number;
}

export interface Transaction {
  id: number;
  total: number;
  payment_method: string;
  payment_amount: number;
  change: number;
  created_at: string;
}

export interface TransactionItem {
  id: number;
  transaction_id: number;
  product_id: number;
  product_name: string;
  product_price: number;
  quantity: number;
  subtotal: number;
}

export type PeriodFilter = 'today' | 'week' | 'month' | 'all';

interface TransactionState {
  cart: CartItem[];
  transactions: Transaction[];
  loading: boolean;
  hasMore: boolean;
  addToCart: (product: { id: number; name: string; price: number; stock: number }) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  removeFromCart: (productId: number) => void;
  clearCart: () => void;
  checkout: (db: SQLiteDatabase, paymentMethod: string, paymentAmount: number) => Promise<number>;
  loadTransactions: (db: SQLiteDatabase, period?: PeriodFilter, page?: number, pageSize?: number) => Promise<void>;
}

export const useTransactionStore = create<TransactionState>((set, get) => ({
  cart: [],
  transactions: [],
  loading: false,
  hasMore: true,

  addToCart: (product) => {
    const { cart } = get();
    const existing = cart.find((item) => item.product_id === product.id);

    if (existing) {
      if (existing.quantity >= product.stock) return;
      set({
        cart: cart.map((item) =>
          item.product_id === product.id
            ? {
                ...item,
                quantity: item.quantity + 1,
                subtotal: (item.quantity + 1) * item.product_price,
              }
            : item
        ),
      });
    } else {
      if (product.stock <= 0) return;
      set({
        cart: [
          ...cart,
          {
            product_id: product.id,
            product_name: product.name,
            product_price: product.price,
            product_stock: product.stock,
            quantity: 1,
            subtotal: product.price,
          },
        ],
      });
    }
  },

  updateQuantity: (productId, quantity) => {
    if (quantity <= 0) {
      get().removeFromCart(productId);
      return;
    }
    const { cart } = get();
    const existing = cart.find(i => i.product_id === productId);
    if (!existing) return;
    
    const maxQty = existing.product_stock;
    const finalQty = quantity > maxQty ? maxQty : quantity;
    
    set({
      cart: cart.map((item) =>
        item.product_id === productId
          ? { ...item, quantity: finalQty, subtotal: finalQty * item.product_price }
          : item
      ),
    });
  },

  removeFromCart: (productId) => {
    set({ cart: get().cart.filter((item) => item.product_id !== productId) });
  },

  clearCart: () => set({ cart: [] }),

  checkout: async (db, paymentMethod, paymentAmount) => {
    const { cart } = get();
    if (cart.length === 0) return 0;

    const total = cart.reduce((sum, item) => sum + item.subtotal, 0);
    const change = paymentAmount - total;

    let transactionId = 0;
    await db.withExclusiveTransactionAsync(async (txn) => {
      const result = await txn.runAsync(
        'INSERT INTO transactions (total, payment_method, payment_amount, change) VALUES (?, ?, ?, ?)',
        total,
        paymentMethod,
        paymentAmount,
        change >= 0 ? change : 0
      );
      transactionId = result.lastInsertRowId as number;

      for (const item of cart) {
        await txn.runAsync(
          'INSERT INTO transaction_items (transaction_id, product_id, product_name, product_price, quantity, subtotal) VALUES (?, ?, ?, ?, ?, ?)',
          transactionId,
          item.product_id,
          item.product_name,
          item.product_price,
          item.quantity,
          item.subtotal
        );
        await txn.runAsync(
          'UPDATE products SET stock = stock - ? WHERE id = ?',
          item.quantity,
          item.product_id
        );
      }
    });

    set({ cart: [] });
    await get().loadTransactions(db);
    
    const { useProductStore } = require('./productStore');
    await useProductStore.getState().loadProducts(db);

    const countResult = await db.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) as count FROM transactions WHERE date(created_at) = date('now','localtime')"
    );
    return countResult?.count ?? 0;
  },

  loadTransactions: async (db, period = 'all', page = 1, pageSize = 50) => {
    set({ loading: true });

    let whereClause = '';
    switch (period) {
      case 'today':
        whereClause = "WHERE date(created_at) = date('now','localtime')";
        break;
      case 'week':
        whereClause = "WHERE created_at >= datetime('now','localtime','-7 days')";
        break;
      case 'month':
        whereClause = "WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now','localtime')";
        break;
    }

    const offset = (page - 1) * pageSize;
    const transactions = await db.getAllAsync<Transaction>(
      `SELECT * FROM transactions ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      pageSize,
      offset
    );

    const countResult = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) as count FROM transactions ${whereClause}`
    );
    const totalCount = countResult?.count ?? 0;
    const hasMore = offset + pageSize < totalCount;

    set((state) => ({
      transactions: page === 1 ? transactions : [...state.transactions, ...transactions],
      loading: false,
      hasMore,
    }));
  },
}));
