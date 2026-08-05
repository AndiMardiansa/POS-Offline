// Fallback for using MaterialIcons on Android and web.

import Ionicons from '@expo/vector-icons/Ionicons';
import { SymbolWeight, SymbolViewProps } from 'expo-symbols';
import { ComponentProps } from 'react';
import { OpaqueColorValue, type StyleProp, type TextStyle } from 'react-native';

type IconMapping = Record<SymbolViewProps['name'], ComponentProps<typeof Ionicons>['name']>;
type IconSymbolName = keyof typeof MAPPING;

/**
 * Add your SF Symbols to Ionicons mappings here.
 */
const MAPPING = {
  'house.fill': 'home',
  'paperplane.fill': 'paper-plane',
  'chevron.left.forwardslash.chevron.right': 'code-slash',
  'chevron.right': 'chevron-forward',
  'chevron.left': 'chevron-back',
  'cart.fill': 'cart',
  'shippingbox.fill': 'cube',
  'clock.fill': 'time',
  'chart.bar.fill': 'bar-chart',
  'square.grid.2x2.fill': 'grid',
  'printer.fill': 'print',
  'gearshape.fill': 'settings',
  'folder.fill': 'folder',
  'storefront.fill': 'storefront',
  'receipt.fill': 'receipt',
  'banknote.fill': 'cash',
  'pencil': 'pencil',
  'trash.fill': 'trash',
  'photo.fill': 'image',
  'checkmark.circle.fill': 'checkmark-circle',
  'xmark.octagon.fill': 'close-circle',
  'exclamationmark.triangle.fill': 'warning',
  'info.circle.fill': 'information-circle',
  'list.bullet.clipboard': 'clipboard',
  'chart.line.uptrend.xyaxis': 'trending-up',
  'trophy.fill': 'trophy',
  'calendar': 'calendar',
  'creditcard.fill': 'card',
  'delete.left.fill': 'backspace',
  'camera.fill': 'camera',
  'xmark': 'close',
  'square.and.arrow.up.fill': 'share',
  'wifi': 'wifi',
  'magnifyingglass': 'search',
} as IconMapping;

/**
 * An icon component that uses native SF Symbols on iOS, and Ionicons on Android and web.
 */
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
  size?: number;
  color: string | OpaqueColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  return <Ionicons color={color} size={size} name={MAPPING[name]} style={style} />;
}
