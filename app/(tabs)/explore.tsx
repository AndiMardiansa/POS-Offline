import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState, useRef } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAlertStore } from '@/stores/alertStore';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { useLockOrientation } from '@/hooks/use-orientation';
import { useProductStore, type Product } from '@/stores/productStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { Colors, Shadows } from '@/constants/theme';
import { IconSymbol } from '@/components/ui/icon-symbol';

export default function ProductsScreen() {
  useLockOrientation(ScreenOrientation.OrientationLock.PORTRAIT_UP);
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const { products, loadProducts, addProduct, updateProduct, deleteProduct } =
    useProductStore();
  const { categories, loadCategories, addCategory, deleteCategory } =
    useCategoryStore();

  const [modalVisible, setModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [sku, setSku] = useState('');
  const [imagePath, setImagePath] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);

  const [catModalVisible, setCatModalVisible] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  const nameRef = useRef<TextInput>(null);
  const priceRef = useRef<TextInput>(null);
  const stockRef = useRef<TextInput>(null);
  const skuRef = useRef<TextInput>(null);

  useEffect(() => {
    loadProducts(db);
    loadCategories(db);
  }, [db, loadProducts, loadCategories]);

  const pickImage = async () => {
    const isWeb = Platform.OS === 'web';
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      base64: isWeb,
      legacy: true,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      if (isWeb) {
        setImagePath(`data:image/jpeg;base64,${asset.base64}`);
      } else {
        const uri = asset.uri;
        const ext = uri.split('.').pop() ?? 'jpg';
        const dir = new Directory(Paths.document, 'products');
        dir.create({ intermediates: true, idempotent: true });
        const file = new File(dir, `${Date.now()}.${ext}`);
        const source = new File(uri);
        source.copy(file);
        setImagePath(file.uri);
      }
    }
  };

  const openAdd = () => {
    setEditingProduct(null);
    setName('');
    setPrice('');
    setStock('0');
    setSku('');
    setImagePath('');
    setSelectedCategoryId(null);
    setModalVisible(true);
    setTimeout(() => nameRef.current?.focus(), 100);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setName(product.name);
    setPrice(product.price.toString());
    setStock(product.stock.toString());
    setSku(product.sku || '');
    setImagePath(product.image_path || '');
    setSelectedCategoryId(product.category_id);
    setModalVisible(true);
    setTimeout(() => nameRef.current?.focus(), 100);
  };

  const handleSave = async () => {
    if (!name || !price) {
      useAlertStore.getState().showAlert('Error', 'Nama dan harga harus diisi');
      return;
    }

    if (editingProduct) {
      await updateProduct(db, editingProduct.id, {
        name,
        price: parseFloat(price),
        stock: parseInt(stock, 10) || 0,
        sku: sku || null,
        image_path: imagePath,
        category_id: selectedCategoryId,
      });
    } else {
      await addProduct(db, {
        name,
        price: parseFloat(price),
        stock: parseInt(stock, 10) || 0,
        sku: sku || null,
        image_path: imagePath,
        category_id: selectedCategoryId,
      });
    }

    setModalVisible(false);
  };

  const handleDelete = (id: number) => {
    useAlertStore.getState().showAlert(
      'Hapus Produk',
      'Yakin ingin menghapus produk ini? Aksi ini tidak dapat dibatalkan.',
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: () => deleteProduct(db, id) },
      ]
    );
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    await addCategory(db, newCategoryName.trim());
    setNewCategoryName('');
  };

  const handleDeleteCategory = (id: number, name: string) => {
    useAlertStore.getState().showAlert('Hapus Kategori', `Yakin ingin menghapus kategori "${name}"?\nProduk dalam kategori ini akan menjadi tidak berkategori.`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => deleteCategory(db, id) },
    ]);
  };

  return (
    <ThemedView style={[styles.container, { paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }]}>
      <View style={styles.header}>
        <ThemedText style={styles.largeTitle}>Produk</ThemedText>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button title="Kategori" variant="outline" size="sm" onPress={() => { setCatModalVisible(true); loadCategories(db); }} />
          <Button title="+ Tambah" size="sm" onPress={openAdd} />
        </View>
      </View>

      <FlatList
        data={products}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Card style={styles.productItem} padding={14}>
            <View style={styles.productRow}>
              {item.image_path ? (
                <Image source={{ uri: item.image_path }} style={styles.thumb} />
              ) : (
                <View style={[styles.thumb, styles.thumbPlaceholder]}>
                  <IconSymbol name="photo.fill" size={24} color={Colors.muted} />
                </View>
              )}
              <View style={styles.productInfo}>
                <ThemedText type="defaultSemiBold">{item.name}</ThemedText>
                <ThemedText style={{ color: Colors.tint, fontSize: 14, fontWeight: '700' }}>
                  Rp {item.price.toLocaleString()}
                </ThemedText>
                <ThemedText style={{ fontSize: 12, color: item.stock > 0 ? Colors.secondaryLabel : Colors.danger }}>
                  Stok: {item.stock}
                </ThemedText>
                {item.sku && (
                  <ThemedText style={{ fontSize: 11, color: Colors.secondaryLabel }}>
                    SKU: {item.sku}
                  </ThemedText>
                )}
                {item.category_name && (
                  <Badge label={item.category_name} variant="info" />
                )}
              </View>
              <View style={styles.productActions}>
                <Pressable style={styles.iconBtn} onPress={() => openEdit(item)}>
                  <IconSymbol name="pencil" size={20} color={Colors.tint} />
                </Pressable>
                <Pressable style={styles.iconBtn} onPress={() => handleDelete(item.id)}>
                  <IconSymbol name="trash.fill" size={20} color={Colors.danger} />
                </Pressable>
              </View>
            </View>
          </Card>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="shippingbox.fill"
            title="Belum ada produk"
            subtitle="Tambah produk baru untuk memulai"
          />
        }
      />

      {/* Product modal */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <ThemedView style={styles.modalOverlay}>
          <Card style={styles.modalContent} padding={24}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <IconSymbol name="shippingbox.fill" size={24} color="#FF9500" />
                <ThemedText type="subtitle">
                  {editingProduct ? 'Edit Produk' : 'Tambah Produk'}
                </ThemedText>
              </View>
              <Pressable onPress={() => setModalVisible(false)} style={styles.closeBtn}>
                <IconSymbol name="xmark" size={24} color={Colors.muted} />
              </Pressable>
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>Nama Produk *</ThemedText>
              <TextInput
                ref={nameRef}
                style={styles.input}
                placeholder="cth: Kopi Susu"
                placeholderTextColor={Colors.disabled}
                value={name}
                onChangeText={setName}
                onSubmitEditing={() => priceRef.current?.focus()}
                blurOnSubmit={false}
              />
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>SKU / Barcode</ThemedText>
              <TextInput
                ref={skuRef}
                style={styles.input}
                placeholder="Scan barcode atau ketik manual"
                placeholderTextColor={Colors.disabled}
                value={sku}
                onChangeText={setSku}
                onSubmitEditing={handleSave}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <ThemedText style={styles.label}>Harga</ThemedText>
                <TextInput
                  ref={priceRef}
                  style={styles.input}
                  placeholder="cth: 15000"
                  placeholderTextColor={Colors.disabled}
                  keyboardType="numeric"
                  value={price}
                  onChangeText={setPrice}
                  onSubmitEditing={() => stockRef.current?.focus()}
                  blurOnSubmit={false}
                />
              </View>

              <View style={[styles.inputGroup, { flex: 1 }]}>
                <ThemedText style={styles.label}>Stok</ThemedText>
                <TextInput
                  ref={stockRef}
                  style={styles.input}
                  placeholder="0"
                  placeholderTextColor={Colors.disabled}
                  keyboardType="numeric"
                  value={stock}
                  onChangeText={setStock}
                  onSubmitEditing={() => skuRef.current?.focus()}
                  blurOnSubmit={false}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>Kategori</ThemedText>
              <View style={styles.categoryPickerRow}>
                <Pressable
                  style={[styles.categoryOption, selectedCategoryId === null && styles.categoryOptionActive]}
                  onPress={() => setSelectedCategoryId(null)}
                >
                  <ThemedText style={[styles.categoryOptionText, selectedCategoryId === null && styles.categoryOptionTextActive]}>
                    Tidak Ada
                  </ThemedText>
                </Pressable>
                {categories.map((cat) => (
                  <Pressable
                    key={cat.id}
                    style={[styles.categoryOption, selectedCategoryId === cat.id && styles.categoryOptionActive]}
                    onPress={() => setSelectedCategoryId(cat.id)}
                  >
                    <ThemedText style={[styles.categoryOptionText, selectedCategoryId === cat.id && styles.categoryOptionTextActive]}>
                      {cat.name}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.imageSection}>
              <ThemedText style={styles.label}>Foto Produk</ThemedText>
              <Pressable style={styles.imagePickerBtn} onPress={pickImage}>
                <IconSymbol name="camera.fill" size={28} color={Colors.brand} />
                <ThemedText style={{ color: Colors.secondaryLabel, fontSize: 13 }}>
                  {imagePath ? 'Ganti Gambar' : 'Pilih dari Galeri'}
                </ThemedText>
              </Pressable>
              {imagePath ? (
                <View style={styles.previewWrapper}>
                  <Image source={{ uri: imagePath }} style={styles.preview} />
                </View>
              ) : null}
            </View>

            <View style={styles.modalActions}>
              <Button title="Batal" variant="secondary" size="sm" onPress={() => setModalVisible(false)} style={{ flex: 1 }} />
              <Button title="Simpan" size="sm" onPress={handleSave} style={{ flex: 1 }} />
            </View>
          </Card>
        </ThemedView>
      </Modal>

      {/* Category management modal */}
      <Modal visible={catModalVisible} transparent animationType="fade">
        <ThemedView style={styles.modalOverlay}>
          <Card style={styles.modalContent} padding={24}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <IconSymbol name="folder.fill" size={24} color="#FFCC00" />
                <ThemedText type="subtitle">Kelola Kategori</ThemedText>
              </View>
              <Pressable onPress={() => setCatModalVisible(false)} style={styles.closeBtn}>
                <IconSymbol name="xmark" size={24} color={Colors.muted} />
              </Pressable>
            </View>

            <View style={styles.inputGroup}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Nama kategori baru"
                  placeholderTextColor={Colors.disabled}
                  value={newCategoryName}
                  onChangeText={setNewCategoryName}
                />
                <Button title="Tambah" size="sm" onPress={handleAddCategory} disabled={!newCategoryName.trim()} />
              </View>
            </View>

            <FlatList
              data={categories}
              keyExtractor={(item) => item.id.toString()}
              contentContainerStyle={{ gap: 6, marginTop: 8 }}
              renderItem={({ item }) => (
                <View style={styles.catItem}>
                  <ThemedText style={{ flex: 1 }}>{item.name}</ThemedText>
                  <Pressable onPress={() => handleDeleteCategory(item.id, item.name)}>
                    <IconSymbol name="trash.fill" size={18} color={Colors.danger} />
                  </Pressable>
                </View>
              )}
              ListEmptyComponent={
                <ThemedText style={{ textAlign: 'center', color: Colors.muted, marginTop: 16 }}>
                  Belum ada kategori
                </ThemedText>
              }
            />
          </Card>
        </ThemedView>
      </Modal>

    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  largeTitle: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  list: { paddingBottom: 16, gap: 10 },
  productItem: {},
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 56, height: 56, borderRadius: 12 },
  thumbPlaceholder: {
    backgroundColor: Colors.systemGray5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productInfo: { flex: 1, gap: 4 },
  productActions: { flexDirection: 'row', gap: 8 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.systemGray6, alignItems: 'center', justifyContent: 'center' },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  modalContent: {
    width: '85%',
    maxWidth: 420,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.systemGray5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputGroup: {
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.secondaryLabel,
  },
  input: {
    borderWidth: 0,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    backgroundColor: Colors.systemGray6,
  },
  categoryPickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  categoryOption: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 0,
    backgroundColor: Colors.systemGray5,
  },
  categoryOptionActive: {
    backgroundColor: Colors.tint,
    borderColor: Colors.tint,
  },
  categoryOptionText: {
    fontSize: 12,
    color: Colors.text,
  },
  categoryOptionTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  imageSection: {
    gap: 8,
  },
  imagePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 0,
    backgroundColor: Colors.systemGray6,
  },
  previewWrapper: {
    alignItems: 'center',
    ...Shadows.sm,
  },
  preview: { width: 120, height: 120, borderRadius: 12 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  catItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
});