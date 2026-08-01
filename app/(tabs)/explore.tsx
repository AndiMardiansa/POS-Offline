import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  const [imagePath, setImagePath] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);

  const [catModalVisible, setCatModalVisible] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  useEffect(() => {
    loadProducts(db);
    loadCategories(db);
  }, [db, loadProducts, loadCategories]);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      legacy: true,
    });

    if (!result.canceled && result.assets[0]) {
      const uri = result.assets[0].uri;
      const ext = uri.split('.').pop() ?? 'jpg';
      const dir = new Directory(Paths.document, 'products');
      dir.create({ intermediates: true, idempotent: true });
      const file = new File(dir, `${Date.now()}.${ext}`);
      const source = new File(uri);
      source.copy(file);
      setImagePath(file.uri);
    }
  };

  const openAdd = () => {
    setEditingProduct(null);
    setName('');
    setPrice('');
    setImagePath('');
    setSelectedCategoryId(null);
    setModalVisible(true);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setName(product.name);
    setPrice(product.price.toString());
    setImagePath(product.image_path);
    setSelectedCategoryId(product.category_id);
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!name || !price) {
      Alert.alert('Error', 'Nama dan harga harus diisi');
      return;
    }

    if (editingProduct) {
      await updateProduct(db, editingProduct.id, {
        name,
        price: parseFloat(price),
        image_path: imagePath,
        category_id: selectedCategoryId,
      });
    } else {
      await addProduct(db, {
        name,
        price: parseFloat(price),
        image_path: imagePath,
        category_id: selectedCategoryId,
      });
    }

    setModalVisible(false);
  };

  const handleDelete = (id: number) => {
    setDeleteConfirmId(id);
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    await addCategory(db, newCategoryName.trim());
    setNewCategoryName('');
  };

  const handleDeleteCategory = (id: number, name: string) => {
    Alert.alert('Hapus Kategori', `Yakin ingin menghapus kategori "${name}"?\nProduk dalam kategori ini akan menjadi tidak berkategori.`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => deleteCategory(db, id) },
    ]);
  };

  return (
    <ThemedView style={[styles.container, { paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }]}>
      <View style={styles.header}>
        <ThemedText type="title">Produk</ThemedText>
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
          <Card style={styles.productItem} padding={12}>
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
                <ThemedText style={{ color: Colors.placeholder }}>
                  Rp {item.price.toLocaleString()}
                </ThemedText>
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
            icon={'\u{1F4E6}'}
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
                <ThemedText style={{ fontSize: 20, lineHeight: 22 }}>{'\u{1F4E6}'}</ThemedText>
                <ThemedText type="subtitle">
                  {editingProduct ? 'Edit Produk' : 'Tambah Produk'}
                </ThemedText>
              </View>
              <Pressable onPress={() => setModalVisible(false)} style={styles.closeBtn}>
                <ThemedText style={{ fontSize: 18, lineHeight: 20, color: Colors.muted }}>{'\u2716'}</ThemedText>
              </Pressable>
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>Nama Produk</ThemedText>
              <TextInput
                style={styles.input}
                placeholder="cth: Nasi Goreng"
                placeholderTextColor={Colors.disabled}
                value={name}
                onChangeText={setName}
              />
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>Harga</ThemedText>
              <TextInput
                style={styles.input}
                placeholder="cth: 15000"
                placeholderTextColor={Colors.disabled}
                keyboardType="numeric"
                value={price}
                onChangeText={setPrice}
              />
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
                <ThemedText style={{ fontSize: 24, lineHeight: 28 }}>{'\u{1F4F7}'}</ThemedText>
                <ThemedText style={{ color: Colors.placeholder, fontSize: 13 }}>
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
                <ThemedText style={{ fontSize: 20, lineHeight: 22 }}>{'\u{1F4C1}'}</ThemedText>
                <ThemedText type="subtitle">Kelola Kategori</ThemedText>
              </View>
              <Pressable onPress={() => setCatModalVisible(false)} style={styles.closeBtn}>
                <ThemedText style={{ fontSize: 18, lineHeight: 20, color: Colors.muted }}>{'\u2716'}</ThemedText>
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

      <Modal visible={deleteConfirmId !== null} transparent animationType="fade">
        <ThemedView style={styles.modalOverlay}>
          <Card padding={24} style={[styles.modalContent, { alignItems: 'center' }]}>
            <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: '#fce4ec', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
              <IconSymbol name="trash.fill" size={32} color={Colors.danger} />
            </View>
            <ThemedText type="title" style={{ marginBottom: 8 }}>Hapus Produk</ThemedText>
            <ThemedText style={{ textAlign: 'center', color: Colors.placeholder, marginBottom: 24 }}>
              Yakin ingin menghapus produk ini? Aksi ini tidak dapat dibatalkan.
            </ThemedText>
            <View style={{ flexDirection: 'row', gap: 12, width: '100%' }}>
              <Button title="Batal" variant="outline" style={{ flex: 1 }} onPress={() => setDeleteConfirmId(null)} />
              <Button title="Hapus" style={{ flex: 1, backgroundColor: Colors.danger }} onPress={() => {
                if (deleteConfirmId) {
                  deleteProduct(db, deleteConfirmId);
                  setDeleteConfirmId(null);
                }
              }} />
            </View>
          </Card>
        </ThemedView>
      </Modal>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  list: { paddingBottom: 16, gap: 8 },
  productItem: {},
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 48, height: 48, borderRadius: 8 },
  thumbPlaceholder: {
    backgroundColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productInfo: { flex: 1, gap: 4 },
  productActions: { flexDirection: 'row', gap: 8 },
  iconBtn: { padding: 8 },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputGroup: {
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.placeholder,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    backgroundColor: '#fafafa',
  },
  categoryPickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  categoryOption: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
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
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.borderLight,
    borderStyle: 'dashed',
    backgroundColor: '#fafafa',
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