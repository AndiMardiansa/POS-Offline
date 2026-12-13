import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { GradientButton } from '@/components/ui/gradient-button';
import { GradientView } from '@/components/ui/gradient-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors, Gradients, Shadows } from '@/constants/theme';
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

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const imageByProductId = new Map(products.map((p) => [p.id, p.image_path]));

  return (
    <>
      <View style={styles.leftPanel}>
        <View style={styles.screenHeader}>
          <ThemedText style={styles.largeTitle}>Kasir</ThemedText>
          <View style={styles.headerCart}>
            <IconSymbol name="cart.fill" size={20} color={Colors.brand} />
            {cartCount > 0 && (
              <View style={styles.headerCartBadge}>
                <ThemedText style={styles.headerCartBadgeText}>{cartCount}</ThemedText>
              </View>
            )}
          </View>
        </View>
        <View style={styles.searchBar}>
          <IconSymbol name="magnifyingglass" size={17} color={Colors.brand} />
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
        <View style={styles.categoryTabs}>
          <Pressable
            style={[styles.tab, selectedCategoryId === null && styles.tabActive]}
            onPress={() => onChangeCategory(null)}
          >
            <ThemedText style={[styles.tabText, selectedCategoryId === null && styles.tabTextActive]}>
              Semua
            </ThemedText>
          </Pressable>
          {categories.map((cat) => (
            <Pressable
              key={cat.id}
              style={[styles.tab, selectedCategoryId === cat.id && styles.tabActive]}
              onPress={() => onChangeCategory(cat.id)}
            >
              <ThemedText style={[styles.tabText, selectedCategoryId === cat.id && styles.tabTextActive]}>
                {cat.name}
              </ThemedText>
            </Pressable>
          ))}
        </View>
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.id.toString()}
          numColumns={3}
          contentContainerStyle={styles.productGrid}
          columnWrapperStyle={{ gap: 12 }}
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
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ThemedText style={styles.cartTitle}>Keranjang</ThemedText>
            {cartCount > 0 && (
              <View style={styles.countBadge}>
                <ThemedText style={styles.countBadgeText}>{cartCount}</ThemedText>
              </View>
            )}
          </View>
          <Pressable onPress={onDone} hitSlop={8}>
            <ThemedText style={styles.doneLink}>Selesai Menjual</ThemedText>
          </Pressable>
        </View>

        <FlatList
          data={cart}
          keyExtractor={(item) => item.product_id.toString()}
          contentContainerStyle={styles.cartList}
          renderItem={({ item }) => (
            <CartItemRow
              item={item}
              imageUri={imageByProductId.get(item.product_id)}
              onUpdateQty={onUpdateQty}
              onRemove={onRemove}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyCartCard}>
              <IconSymbol name="cart.fill" size={44} color={Colors.disabled} />
              <ThemedText style={styles.emptyText}>Keranjang masih kosong</ThemedText>
              <ThemedText style={styles.emptySubtext}>Ketuk produk untuk menambahkan</ThemedText>
            </View>
          }
        />

        <View style={styles.footer}>
          <GradientView style={styles.totalCard}>
            <View style={styles.totalDeco1} />
            <View style={styles.totalDeco2} />
            <View>
              <ThemedText style={styles.totalLabel}>Total</ThemedText>
              <ThemedText style={styles.totalCount}>
                {cartCount} item
              </ThemedText>
            </View>
            <ThemedText style={styles.totalAmount}>
              Rp {total.toLocaleString()}
            </ThemedText>
          </GradientView>
          <GradientView colors={Gradients.brandDark} style={styles.cartPill}>
            <IconSymbol name="cart.fill" size={18} color="#fff" />
            <ThemedText style={styles.cartPillText}>
              {cartCount} Produk Ditambahkan
            </ThemedText>
            <View style={{ flex: 1 }} />
            <ThemedText style={styles.cartPillAmount}>
              Rp {total.toLocaleString()}
            </ThemedText>
          </GradientView>
          <GradientButton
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
            <IconSymbol name="chevron.left" size={18} color={Colors.brand} />
            <ThemedText style={{ color: Colors.brand, fontWeight: '600' }}>Kembali</ThemedText>
          </View>
        </Pressable>

        <ThemedText style={{ marginBottom: 12, fontSize: 17, fontWeight: '700' }}>Ringkasan Pesanan</ThemedText>

        <FlatList
          data={cart}
          keyExtractor={(item) => item.product_id.toString()}
          contentContainerStyle={{ gap: 8 }}
          renderItem={({ item }) => (
            <Card padding={12} style={{ borderRadius: 16 }}>
              <View style={styles.summaryItem}>
                <View style={{ flex: 1 }}>
                  <ThemedText type="defaultSemiBold" style={{ fontSize: 13 }}>{item.product_name}</ThemedText>
                  <ThemedText style={{ fontSize: 12, color: Colors.secondaryLabel }}>
                    {item.quantity}x Rp {item.product_price.toLocaleString()}
                  </ThemedText>
                </View>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 13 }}>
                  Rp {item.subtotal.toLocaleString()}
                </ThemedText>
              </View>
            </Card>
          )}
        />

        <Card padding={14} style={{ marginTop: 8, borderRadius: 16 }}>
          <View style={styles.totalRow}>
            <ThemedText type="defaultSemiBold" style={{ fontSize: 15 }}>Grand Total</ThemedText>
            <ThemedText type="defaultSemiBold" style={{ fontSize: 20, color: Colors.success }}>
              Rp {total.toLocaleString()}
            </ThemedText>
          </View>
        </Card>
      </View>

      <View style={styles.colPayment}>
        <ThemedText style={[styles.largeTitle, { marginBottom: 16 }]}>Pembayaran</ThemedText>

        <View style={styles.segmentedControl}>
          <Pressable
            style={[styles.segment, paymentMethod === 'tunai' && styles.segmentActive]}
            onPress={() => onChangeMethod('tunai')}
          >
            <ThemedText style={[styles.segmentText, paymentMethod === 'tunai' && styles.segmentTextActive]}>
              Tunai
            </ThemedText>
          </Pressable>
          <Pressable
            style={[styles.segment, paymentMethod === 'qris' && styles.segmentActive]}
            onPress={() => onChangeMethod('qris')}
          >
            <ThemedText style={[styles.segmentText, paymentMethod === 'qris' && styles.segmentTextActive]}>
              QRIS
            </ThemedText>
          </Pressable>
        </View>

        {paymentMethod === 'tunai' ? (
          <>
            <Card padding={14} style={{ marginVertical: 12, borderRadius: 16 }}>
              <ThemedText style={{ fontSize: 12, color: Colors.secondaryLabel, marginBottom: 4 }}>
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
                <ThemedText style={{ fontWeight: '600', fontSize: 13 }}>Kembalian</ThemedText>
                <ThemedText style={{ fontWeight: '700', fontSize: 17, color: Colors.success }}>
                  Rp {change.toLocaleString('id-ID')}
                </ThemedText>
              </View>
            )}
          </>
        ) : (
          <View style={styles.qrisInfo}>
            <IconSymbol name="creditcard.fill" size={48} color={Colors.brand} />
            <ThemedText style={{ textAlign: 'center', color: Colors.secondaryLabel, marginTop: 8 }}>
              Scan QRIS untuk membayar
            </ThemedText>
          </View>
        )}

        <GradientButton
          title="Konfirmasi & Bayar"
          disabled={!canConfirm}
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
              style={{ marginTop: 10, borderRadius: 16 }}
            />
          </View>
        ) : (
          <View style={styles.qrisPlaceholder}>
            <IconSymbol name="creditcard.fill" size={64} color={Colors.brand} />
            <ThemedText style={{ textAlign: 'center', color: Colors.secondaryLabel, marginTop: 8, fontSize: 13 }}>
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
        pressed && !isOutOfStock && { opacity: 0.85, transform: [{ scale: 0.98 }] },
        isOutOfStock && { opacity: 0.5 }
      ]}
      onPress={isOutOfStock ? undefined : onPress}
    >
      {product.image_path ? (
        <Image source={{ uri: product.image_path }} style={styles.cardImage} />
      ) : (
        <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
          <IconSymbol name="photo.fill" size={28} color={Colors.muted} />
        </View>
      )}
      <View style={styles.cardBody}>
        <ThemedText
          type="defaultSemiBold"
          numberOfLines={2}
          style={{ fontSize: 14, lineHeight: 18 }}
        >
          {product.name}
        </ThemedText>
        <ThemedText style={{ fontSize: 11, color: isOutOfStock ? Colors.danger : Colors.secondaryLabel }}>
          {isOutOfStock ? 'Stok habis' : `Stok ${product.stock}`}
        </ThemedText>
        <View style={styles.cardPriceRow}>
          <ThemedText style={{ fontSize: 15, color: Colors.brand, fontWeight: '700' }}>
            Rp {product.price.toLocaleString()}
          </ThemedText>
          <GradientView style={styles.addBadge}>
            <ThemedText style={styles.addBadgeText}>+</ThemedText>
          </GradientView>
        </View>
      </View>
    </Pressable>
  );
}

function CartItemRow({
  item,
  imageUri,
  onUpdateQty,
  onRemove,
}: {
  item: CartItem;
  imageUri?: string;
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
    <View style={styles.cartCard}>
      <View style={styles.cartItem}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.cartThumb} />
        ) : (
          <View style={[styles.cartThumb, styles.cartThumbPlaceholder]}>
            <IconSymbol name="photo.fill" size={20} color={Colors.muted} />
          </View>
        )}
        <View style={styles.cartItemInfo}>
          <ThemedText type="defaultSemiBold" style={{ fontSize: 14 }}>{item.product_name}</ThemedText>
          <ThemedText style={{ fontSize: 12, color: Colors.secondaryLabel }}>
            Rp {item.product_price.toLocaleString()} x {item.quantity}
          </ThemedText>
          <ThemedText type="defaultSemiBold" style={{ fontSize: 13, color: Colors.brand }}>
            Rp {item.subtotal.toLocaleString()}
          </ThemedText>
        </View>
        <View style={styles.cartItemActions}>
          <View style={styles.stepper}>
            <Pressable
              style={styles.stepperBtn}
              onPress={() => onUpdateQty(item.product_id, item.quantity - 1)}
            >
              <ThemedText style={styles.stepperBtnText}>−</ThemedText>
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
              style={styles.stepperBtn}
              onPress={() => onUpdateQty(item.product_id, item.quantity + 1)}
            >
              <ThemedText style={styles.stepperBtnText}>+</ThemedText>
            </Pressable>
          </View>
          <Pressable
            style={styles.removeBtn}
            onPress={() => onRemove(item.product_id)}
          >
            <IconSymbol name="trash.fill" size={18} color={Colors.danger} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: 'row', backgroundColor: Colors.appBg },

  // Step 1
  leftPanel: { flex: 1, padding: 16 },
  rightPanel: {
    flex: 1,
    padding: 16,
    borderLeftWidth: 1,
    borderLeftColor: Colors.brandSoft2,
  },
  screenHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  largeTitle: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: Colors.titleDark,
  },
  headerCart: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCartBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: Colors.danger,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.appBg,
  },
  headerCartBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12,
    ...Shadows.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.text,
    padding: 0,
    outlineStyle: 'none',
  },
  // Step 2 — tab underline ala Snapsale
  segmentedControl: {
    flexDirection: 'row',
    gap: 20,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    marginBottom: 14,
    paddingHorizontal: 4,
  },
  segment: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 2,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
    marginBottom: -1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    borderBottomColor: Colors.brand,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.secondaryLabel,
  },
  segmentTextActive: {
    color: Colors.brand,
    fontWeight: '700',
  },
  // Snapsale underline category tabs
  categoryTabs: {
    flexDirection: 'row',
    gap: 20,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    marginBottom: 14,
    paddingHorizontal: 4,
  },
  tab: {
    paddingVertical: 10,
    paddingHorizontal: 2,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  tabActive: {
    borderBottomColor: Colors.brand,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.secondaryLabel,
  },
  tabTextActive: {
    color: Colors.brand,
    fontWeight: '700',
  },
  rightHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    paddingHorizontal: 4,
  },
  cartTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: Colors.titleDark,
  },
  countBadge: {
    backgroundColor: Colors.brand,
    borderRadius: 11,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  doneLink: {
    color: Colors.brand,
    fontSize: 15,
    fontWeight: '600',
  },
  productGrid: { paddingBottom: 16 },
  productCard: {
    flex: 1,
    marginBottom: 12,
    borderRadius: 20,
    backgroundColor: Colors.card,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  cardImage: { width: '100%', height: 120 },
  cardImagePlaceholder: {
    backgroundColor: Colors.systemGray5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    padding: 12,
    gap: 3,
  },
  cardPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  addBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBadgeText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 20,
  },
  emptyText: { textAlign: 'center', marginTop: 20, color: Colors.muted },
  emptySubtext: { textAlign: 'center', marginTop: 6, fontSize: 12, color: Colors.secondaryLabel },
  emptyCartCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingVertical: 40,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 2,
    ...Shadows.sm,
  },
  cartList: { gap: 8 },
  cartCard: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 12,
    ...Shadows.sm,
  },
  cartItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cartThumb: { width: 56, height: 56, borderRadius: 12 },
  cartThumbPlaceholder: {
    backgroundColor: Colors.systemGray5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartItemInfo: { flex: 1, gap: 2 },
  cartItemActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.brandSoft,
    borderRadius: 16,
    padding: 2,
  },
  stepperBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.sm,
  },
  stepperBtnText: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 18,
    color: Colors.text,
  },
  qtyInput: {
    width: 34,
    textAlign: 'center',
    fontWeight: '600',
    fontSize: 14,
    padding: 0,
    color: Colors.text,
  },
  removeBtn: {
    padding: 4,
  },
  footer: { marginTop: 12, gap: 12 },
  totalCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 20,
    padding: 16,
    overflow: 'hidden',
    ...Shadows.md,
  },
  totalDeco1: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: Colors.brandLight,
    opacity: 0.45,
    top: -75,
    right: -35,
  },
  totalDeco2: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#C4B5FD',
    opacity: 0.35,
    bottom: -65,
    left: 60,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#EDE9FE',
  },
  totalCount: {
    fontSize: 12,
    color: '#EDE9FE',
    marginTop: 2,
  },
  totalAmount: {
    fontSize: 22,
    fontWeight: '700',
    color: '#fff',
  },
  cartPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 16,
    ...Shadows.md,
  },
  cartPillText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  cartPillAmount: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  ctaButton: {
    borderRadius: 999,
    paddingVertical: 16,
  },

  // Step 2 — 3 columns
  colSummary: { flex: 1, padding: 16 },
  colPayment: {
    flex: 0.9,
    padding: 16,
    borderLeftWidth: 1,
    borderLeftColor: Colors.brandSoft2,
    justifyContent: 'space-between',
  },
  colNumpad: {
    flex: 0.7,
    padding: 12,
    borderLeftWidth: 1,
    borderLeftColor: Colors.brandSoft2,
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
    padding: 14,
    borderRadius: 16,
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
  numpad: { gap: 6, padding: 8 },
  numpadRow: { flexDirection: 'row', gap: 6 },
  numpadKey: {
    flex: 1,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card,
    ...Shadows.sm,
  },
  numpadKeyPressed: { backgroundColor: Colors.systemGray5 },
  numpadKeyText: { fontSize: 22, fontWeight: '600' },

  // Success
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
