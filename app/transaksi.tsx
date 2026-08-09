import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors, Shadows } from '@/constants/theme';
import { useLockOrientation } from '@/hooks/use-orientation';
import { useProductStore, type Product } from '@/stores/productStore';
import { useTransactionStore, type CartItem } from '@/stores/transactionStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { usePrinterStore } from '@/stores/printerStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useAlertStore } from '@/stores/alertStore';
import { printReceipt } from '@/services/print';
import { useRouter } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function TransactionScreen() {
  const router = useRouter();
  useLockOrientation(ScreenOrientation.OrientationLock.LANDSCAPE);

  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const { products, loadProducts } = useProductStore();
  const { categories, loadCategories } = useCategoryStore();
  const { cart, addToCart, updateQuantity, removeFromCart, checkout } =
    useTransactionStore();
  const { loadSettings } = useSettingsStore();

  const [step, setStep] = useState<1 | 2>(1);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'tunai' | 'qris'>('tunai');
  const [paymentAmount, setPaymentAmount] = useState('');

  useEffect(() => {
    loadProducts(db);
    loadCategories(db);
    loadSettings(db);
  }, [db, loadProducts, loadCategories, loadSettings]);

  const filteredProducts = selectedCategoryId
    ? products.filter((p) => p.category_id === selectedCategoryId)
    : products;

  const total = cart.reduce((sum, item) => sum + item.subtotal, 0);
  const parsedAmount = parseInt(paymentAmount.replace(/\./g, ''), 10) || 0;
  const change = Math.max(0, parsedAmount - total);

  const handleNumpadPress = (value: string) => {
    if (value === 'backspace') {
      setPaymentAmount((prev) => prev.slice(0, -1));
    } else if (value === 'clear') {
      setPaymentAmount('');
    } else {
      setPaymentAmount((prev) => prev + value);
    }
  };

  const { storeName, businessType } = useSettingsStore();
  const { printerTarget } = usePrinterStore();

  const handleCheckout = async () => {
    try {
      if (cart.length === 0) return;
      if (paymentMethod === 'tunai' && parsedAmount < total) return;
      
      const dailySeq = await checkout(db, paymentMethod, parsedAmount || total);
      setPaymentAmount('');

    const currentCart = [...cart];
    const currentMethod = paymentMethod;
    const currentAmount = parsedAmount || total;
    const currentChange = change;

    useAlertStore.getState().showAlert(
      'Pembayaran Berhasil!',
      `Total Pembayaran: Rp ${total.toLocaleString('id-ID')}\nKembalian: Rp ${currentChange.toLocaleString('id-ID')}`,
      [
        { text: 'Selesai', style: 'cancel', onPress: () => setStep(1) },
        { 
          text: 'Cetak Struk', 
          onPress: async () => {
            if (!printerTarget) {
              useAlertStore.getState().showAlert('Printer belum terhubung', 'Hubungkan printer di tab Pengaturan terlebih dahulu.');
              setStep(1);
              return;
            }
            try {
              await printReceipt({
                transactionId: dailySeq,
                createdAt: new Date().toISOString(),
                items: currentCart,
                total,
                paymentMethod: currentMethod,
                paymentAmount: currentAmount,
                change: currentChange,
                storeName,
                storeAddress: businessType,
              });
              setStep(1);
            } catch {
              useAlertStore.getState().showAlert('Gagal', 'Cetak struk gagal. Periksa koneksi printer.');
              setStep(1);
            }
          }
        }
      ],
      );
    } catch (e: any) {
      console.error('Checkout error:', e);
      useAlertStore.getState().showAlert('Gagal', e?.message || 'Terjadi kesalahan saat memproses pembayaran', [], 'error');
    }
  };

  const handleSelesaiMenjual = () => {
    router.back();
  };



  return (
    <ThemedView style={[styles.container, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      {step === 1 ? (
        <Step1View
          products={products}
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          onChangeCategory={setSelectedCategoryId}
          filteredProducts={filteredProducts}
          cart={cart}
          total={total}
          onAddToCart={(p) => addToCart(p)}
          onUpdateQty={(id, qty) => updateQuantity(id, qty)}
          onRemove={(id) => removeFromCart(id)}
          onNext={() => setStep(2)}
          onDone={handleSelesaiMenjual}
        />
      ) : (
        <Step2View
          cart={cart}
          total={total}
          paymentMethod={paymentMethod}
          paymentAmount={paymentAmount}
          parsedAmount={parsedAmount}
          change={change}
          onChangeMethod={setPaymentMethod}
          onNumpadPress={handleNumpadPress}
          onSetAmount={(v) => setPaymentAmount(v)}
          onBack={() => setStep(1)}
          onConfirm={handleCheckout}
        />
      )}
    </ThemedView>
  );
}

function Step1View({
  products,
  categories,
  selectedCategoryId,
  onChangeCategory,
  filteredProducts,
  cart,
  total,
  onAddToCart,
  onUpdateQty,
  onRemove,
  onNext,
  onDone,
}: {
  products: Product[];
  categories: { id: number; name: string }[];
  selectedCategoryId: number | null;
  onChangeCategory: (id: number | null) => void;
  filteredProducts: Product[];
  cart: CartItem[];
  total: number;
  onAddToCart: (p: { id: number; name: string; price: number; stock: number }) => void;
  onUpdateQty: (id: number, qty: number) => void;
  onRemove: (id: number) => void;
  onNext: () => void;
  onDone: () => void;
}) {
  const [scannerInput, setScannerInput] = useState('');

  const handleScanSubmit = () => {
    const sku = scannerInput.trim();
    if (!sku) return;

    const product = products.find(p => p.sku === sku);
    if (product) {
      if (product.stock > 0) {
        onAddToCart(product);
      } else {
        useAlertStore.getState().showAlert('Stok Habis', `Produk ${product.name} kehabisan stok.`, [], 'error');
      }
    } else {
      useAlertStore.getState().showAlert('Tidak Ditemukan', `Produk dengan SKU/Barcode "${sku}" tidak ditemukan.`, [], 'error');
    }
    setScannerInput('');
  };

  return (
    <>
      <View style={styles.leftPanel}>
        <View style={{ marginBottom: 12 }}>
          <TextInput
            style={styles.searchInput}
            placeholder="Ketik SKU atau Scan Barcode di sini..."
            placeholderTextColor={Colors.placeholder}
            value={scannerInput}
            onChangeText={setScannerInput}
            onSubmitEditing={handleScanSubmit}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={true}
            showSoftInputOnFocus={false}
          />
        </View>
        <View style={styles.categoryRow}>
          <Pressable
            style={[styles.categoryChip, selectedCategoryId === null && styles.categoryChipActive]}
            onPress={() => onChangeCategory(null)}
          >
            <ThemedText style={[styles.categoryChipText, selectedCategoryId === null && styles.categoryChipTextActive]}>
              Semua
            </ThemedText>
          </Pressable>
          {categories.map((cat) => (
            <Pressable
              key={cat.id}
              style={[styles.categoryChip, selectedCategoryId === cat.id && styles.categoryChipActive]}
              onPress={() => onChangeCategory(cat.id)}
            >
              <ThemedText style={[styles.categoryChipText, selectedCategoryId === cat.id && styles.categoryChipTextActive]}>
                {cat.name}
              </ThemedText>
            </Pressable>
          ))}
        </View>
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.id.toString()}
          numColumns={2}
          contentContainerStyle={styles.productGrid}
          columnWrapperStyle={{ gap: 8 }}
          renderItem={({ item }) => (
            <ProductCard product={item} onPress={() => onAddToCart(item)} />
          )}
          ListEmptyComponent={
            <ThemedText style={styles.emptyText}>Tidak ada produk</ThemedText>
          }
        />
      </View>

      <View style={styles.rightPanel}>
        <View style={styles.rightHeader}>
          <ThemedText type="title" style={{ fontSize: 18 }}>Keranjang</ThemedText>
          <Button title="Selesai Menjual" variant="outline" size="sm" onPress={onDone} />
        </View>

        <FlatList
          data={cart}
          keyExtractor={(item) => item.product_id.toString()}
          contentContainerStyle={styles.cartList}
          renderItem={({ item }) => (
            <CartItemRow item={item} onUpdateQty={onUpdateQty} onRemove={onRemove} />
          )}
          ListEmptyComponent={
            <ThemedText style={styles.emptyText}>Keranjang masih kosong</ThemedText>
          }
        />

        <View style={styles.footer}>
          <View style={styles.totalRow}>
            <ThemedText type="defaultSemiBold" style={{ fontSize: 15 }}>Total</ThemedText>
            <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: Colors.success }}>
              Rp {total.toLocaleString()}
            </ThemedText>
          </View>
          <Button
            title="Lanjutkan ke Pembayaran"
            disabled={cart.length === 0}
            onPress={onNext}
          />
        </View>
      </View>
    </>
  );
}

function Step2View({
  cart,
  total,
  paymentMethod,
  paymentAmount,
  parsedAmount,
  change,
  onChangeMethod,
  onNumpadPress,
  onSetAmount,
  onBack,
  onConfirm,
}: {
  cart: CartItem[];
  total: number;
  paymentMethod: 'tunai' | 'qris';
  paymentAmount: string;
  parsedAmount: number;
  change: number;
  onChangeMethod: (m: 'tunai' | 'qris') => void;
  onNumpadPress: (v: string) => void;
  onSetAmount: (v: string) => void;
  onBack: () => void;
  onConfirm: () => void;
}) {
  const canConfirm =
    paymentMethod === 'qris' ||
    (paymentMethod === 'tunai' && parsedAmount >= total && paymentAmount.length > 0);

  const formatRupiah = (val: string) => {
    if (!val) return '0';
    const num = parseInt(val, 10);
    return num.toLocaleString('id-ID');
  };

  return (
    <>
      <View style={styles.colSummary}>
        <Pressable onPress={onBack} style={styles.backRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <IconSymbol name="chevron.left" size={18} color={Colors.tint} />
            <ThemedText style={{ color: Colors.tint, fontWeight: '600' }}>Kembali</ThemedText>
          </View>
        </Pressable>

        <ThemedText type="subtitle" style={{ marginBottom: 12 }}>Ringkasan Pesanan</ThemedText>

        <FlatList
          data={cart}
          keyExtractor={(item) => item.product_id.toString()}
          contentContainerStyle={{ gap: 6 }}
          renderItem={({ item }) => (
            <Card padding={10}>
              <View style={styles.summaryItem}>
                <View style={{ flex: 1 }}>
                  <ThemedText type="defaultSemiBold" style={{ fontSize: 12 }}>{item.product_name}</ThemedText>
                  <ThemedText style={{ fontSize: 11, color: Colors.placeholder }}>
                    {item.quantity}x Rp {item.product_price.toLocaleString()}
                  </ThemedText>
                </View>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 12 }}>
                  Rp {item.subtotal.toLocaleString()}
                </ThemedText>
              </View>
            </Card>
          )}
        />

        <Card padding={12} style={{ marginTop: 8 }}>
          <View style={styles.totalRow}>
            <ThemedText type="defaultSemiBold" style={{ fontSize: 15 }}>Grand Total</ThemedText>
            <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: Colors.success }}>
              Rp {total.toLocaleString()}
            </ThemedText>
          </View>
        </Card>
      </View>

      <View style={styles.colPayment}>
        <ThemedText type="title" style={{ marginBottom: 16, fontSize: 18 }}>Pembayaran</ThemedText>

        <View style={styles.paymentMethods}>
          <Pressable
            style={[styles.paymentBtn, paymentMethod === 'tunai' && styles.paymentBtnActive]}
            onPress={() => onChangeMethod('tunai')}
          >
            <ThemedText style={paymentMethod === 'tunai' ? { color: '#fff', fontWeight: '600' } : {}}>
              Tunai
            </ThemedText>
          </Pressable>
          <Pressable
            style={[styles.paymentBtn, paymentMethod === 'qris' && styles.paymentBtnActive]}
            onPress={() => onChangeMethod('qris')}
          >
            <ThemedText style={paymentMethod === 'qris' ? { color: '#fff', fontWeight: '600' } : {}}>
              QRIS
            </ThemedText>
          </Pressable>
        </View>

        {paymentMethod === 'tunai' ? (
          <>
            <Card padding={12} style={{ marginVertical: 12 }}>
              <ThemedText style={{ fontSize: 11, color: Colors.placeholder, marginBottom: 4 }}>
                Jumlah Bayar
              </ThemedText>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' }}>
                <ThemedText style={[styles.amountText, { paddingRight: 4, paddingBottom: 2 }]}>
                  Rp
                </ThemedText>
                <TextInput
                  style={styles.amountInput}
                  value={formatRupiah(paymentAmount)}
                  onChangeText={(text) => {
                    const raw = text.replace(/[^0-9]/g, '');
                    onSetAmount(raw);
                  }}
                  keyboardType="numeric"
                  autoFocus={true}
                  showSoftInputOnFocus={false}
                  onSubmitEditing={onConfirm}
                />
              </View>
            </Card>

            {paymentAmount.length > 0 && parsedAmount >= total && (
              <View style={styles.changeRow}>
                <ThemedText style={{ fontWeight: '600', fontSize: 12 }}>Kembalian</ThemedText>
                <ThemedText style={{ fontWeight: '600', fontSize: 16, color: Colors.success }}>
                  Rp {change.toLocaleString('id-ID')}
                </ThemedText>
              </View>
            )}
          </>
        ) : (
          <View style={styles.qrisInfo}>
            <IconSymbol name="creditcard.fill" size={48} color="#5856D6" />
            <ThemedText style={{ textAlign: 'center', color: Colors.placeholder, marginTop: 8 }}>
              Scan QRIS untuk membayar
            </ThemedText>
          </View>
        )}

        <Button
          title="Konfirmasi & Bayar"
          disabled={!canConfirm}
          variant={canConfirm ? 'primary' : 'secondary'}
          onPress={onConfirm}
        />
      </View>

      <View style={styles.colNumpad}>
        {paymentMethod === 'tunai' ? (
          <View>
            <NumericKeypad onPress={onNumpadPress} />
            <Button
              title="Uang Pas"
              variant="outline"
              size="sm"
              onPress={() => onSetAmount(total.toString())}
              style={{ marginTop: 8 }}
            />
          </View>
        ) : (
          <View style={styles.qrisPlaceholder}>
            <IconSymbol name="creditcard.fill" size={64} color="#5856D6" />
            <ThemedText style={{ textAlign: 'center', color: Colors.placeholder, marginTop: 8, fontSize: 13 }}>
              Tampilkan QRIS
            </ThemedText>
          </View>
        )}
      </View>
    </>
  );
}

function NumericKeypad({ onPress }: { onPress: (v: string) => void }) {
  const keys = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['clear', '0', 'backspace'],
  ];

  return (
    <View style={styles.numpad}>
      {keys.map((row, ri) => (
        <View key={ri} style={styles.numpadRow}>
          {row.map((key) => {
            if (key === '') return <View key={`e${ri}`} style={styles.numpadKey} />;
            return (
              <Pressable
                key={key}
                style={({ pressed }) => [
                  styles.numpadKey,
                  pressed && styles.numpadKeyPressed,
                ]}
                onPress={() => onPress(key)}
              >
                {key === 'backspace' ? (
                  <IconSymbol name="delete.left.fill" size={24} color={Colors.text} />
                ) : key === 'clear' ? (
                  <ThemedText style={[styles.numpadKeyText, { color: Colors.danger }]}>C</ThemedText>
                ) : (
                  <ThemedText style={styles.numpadKeyText}>{key}</ThemedText>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function ProductCard({
  product,
  onPress,
}: {
  product: Product;
  onPress: () => void;
}) {
  const isOutOfStock = product.stock <= 0;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.productCard,
        pressed && !isOutOfStock && { opacity: 0.85 },
        isOutOfStock && { opacity: 0.5 }
      ]}
      onPress={isOutOfStock ? undefined : onPress}
    >
      {product.image_path ? (
        <Image source={{ uri: product.image_path }} style={styles.cardImage} />
      ) : (
        <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
          <IconSymbol name="photo.fill" size={24} color={Colors.muted} />
        </View>
      )}
      <ThemedText
        type="defaultSemiBold"
        numberOfLines={2}
        style={{ textAlign: 'center', fontSize: 12 }}
      >
        {product.name}
      </ThemedText>
      <ThemedText style={{ textAlign: 'center', fontSize: 11, color: Colors.tint, fontWeight: '600' }}>
        Rp {product.price.toLocaleString()}
      </ThemedText>
      <ThemedText style={{ textAlign: 'center', fontSize: 10, color: isOutOfStock ? Colors.danger : Colors.placeholder, marginTop: 2 }}>
        Sisa Stok: {product.stock}
      </ThemedText>
    </Pressable>
  );
}

function CartItemRow({
  item,
  onUpdateQty,
  onRemove,
}: {
  item: CartItem;
  onUpdateQty: (id: number, qty: number) => void;
  onRemove: (id: number) => void;
}) {
  const [qtyText, setQtyText] = useState(item.quantity.toString());

  useEffect(() => {
    setQtyText(item.quantity.toString());
  }, [item.quantity]);

  const handleBlur = () => {
    const qty = parseInt(qtyText, 10);
    if (isNaN(qty) || qty <= 0) {
      setQtyText(item.quantity.toString());
    } else {
      onUpdateQty(item.product_id, qty);
    }
  };

  return (
    <Card padding={10} style={{ marginBottom: 6 }}>
      <View style={styles.cartItem}>
        <View style={styles.cartItemInfo}>
          <ThemedText type="defaultSemiBold" style={{ fontSize: 12 }}>{item.product_name}</ThemedText>
          <ThemedText style={{ fontSize: 11 }}>
            Rp {item.product_price.toLocaleString()} x {item.quantity}
          </ThemedText>
          <ThemedText type="defaultSemiBold" style={{ fontSize: 12, color: Colors.tint }}>
            Rp {item.subtotal.toLocaleString()}
          </ThemedText>
        </View>
        <View style={styles.cartItemActions}>
          <Pressable
            style={styles.qtyBtn}
            onPress={() => onUpdateQty(item.product_id, item.quantity - 1)}
          >
            <ThemedText style={{ fontWeight: '700' }}>-</ThemedText>
          </Pressable>
          <TextInput
            style={styles.qtyInput}
            value={qtyText}
            onChangeText={setQtyText}
            onBlur={handleBlur}
            onSubmitEditing={handleBlur}
            keyboardType="numeric"
            selectTextOnFocus
          />
          <Pressable
            style={styles.qtyBtn}
            onPress={() => onUpdateQty(item.product_id, item.quantity + 1)}
          >
            <ThemedText style={{ fontWeight: '700' }}>+</ThemedText>
          </Pressable>
          <Pressable
            style={styles.removeBtn}
            onPress={() => onRemove(item.product_id)}
          >
            <IconSymbol name="trash.fill" size={20} color={Colors.danger} />
          </Pressable>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: 'row', backgroundColor: Colors.background },

  // Step 1
  leftPanel: { flex: 1, padding: 12 },
  rightPanel: { flex: 1, padding: 12, borderLeftWidth: 1, borderLeftColor: Colors.borderLight },
  rightHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  searchInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
    fontSize: 13,
    backgroundColor: Colors.card,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.borderLight,
  },
  categoryChipActive: {
    backgroundColor: Colors.tint,
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.text,
  },
  categoryChipTextActive: {
    color: '#fff',
  },
  productGrid: { paddingBottom: 16 },
  productCard: {
    flex: 1,
    marginBottom: 8,
    padding: 10,
    borderRadius: 14,
    gap: 6,
    alignItems: 'center',
    backgroundColor: Colors.card,
    ...Shadows.sm,
  },
  cardImage: { width: 64, height: 64, borderRadius: 8 },
  cardImagePlaceholder: {
    backgroundColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { textAlign: 'center', marginTop: 20, color: Colors.muted },
  cartList: { flexGrow: 0 },
  cartItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  cartItemInfo: { flex: 1, gap: 2 },
  cartItemActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyInput: {
    width: 36,
    textAlign: 'center',
    fontWeight: '600',
    fontSize: 14,
    padding: 0,
    color: Colors.text,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  removeBtn: {
    padding: 4,
  },
  footer: { marginTop: 12, gap: 12 },

  // Step 2 — 3 columns
  colSummary: { flex: 1, padding: 12 },
  colPayment: {
    flex: 0.9,
    padding: 12,
    borderLeftWidth: 1,
    borderLeftColor: Colors.borderLight,
    justifyContent: 'space-between',
  },
  colNumpad: {
    flex: 0.7,
    padding: 8,
    borderLeftWidth: 1,
    borderLeftColor: Colors.borderLight,
    justifyContent: 'center',
  },

  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backRow: { marginBottom: 12 },

  paymentMethods: { flexDirection: 'row', gap: 8 },
  paymentBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    backgroundColor: Colors.borderLight,
    alignItems: 'center',
  },
  paymentBtnActive: { backgroundColor: Colors.tint },

  amountText: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: 'bold',
    textAlign: 'right',
    color: Colors.text,
  },
  amountInput: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: 'bold',
    textAlign: 'right',
    color: Colors.text,
    minWidth: 100,
    outlineStyle: 'none',
  },
  changeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    backgroundColor: Colors.successBg,
    marginBottom: 12,
  },

  qrisInfo: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qrisPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Numpad
  numpad: { gap: 4, padding: 8 },
  numpadRow: { flexDirection: 'row', gap: 4 },
  numpadKey: {
    flex: 1,
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card,
    ...Shadows.sm,
  },
  numpadKeyPressed: { backgroundColor: '#e8e8e8' },
  numpadKeyText: { fontSize: 22, fontWeight: '600' },

  // Success
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
