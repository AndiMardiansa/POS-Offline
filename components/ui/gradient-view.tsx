import { LinearGradient } from 'expo-linear-gradient';
import type { ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import { Gradients } from '@/constants/theme';

interface GradientViewProps {
  children?: ReactNode;
  style?: ViewStyle | ViewStyle[];
  /** default: gradasi ungu Snapsale #7C3AED -> #A855F7 */
  colors?: readonly [string, string, ...string[]];
  /** arah gradasi: [x, y] 0..1, default kiri -> kanan */
  start?: { x: number; y: number };
  end?: { x: number; y: number };
}

/** Permukaan dengan gradasi ungu Snapsale (LinearGradient). */
export function GradientView({
  children,
  style,
  colors = Gradients.brand,
  start = { x: 0, y: 0 },
  end = { x: 1, y: 0 },
}: GradientViewProps) {
  return (
    <LinearGradient colors={[...colors]} start={start} end={end} style={style}>
      {children}
    </LinearGradient>
  );
}
