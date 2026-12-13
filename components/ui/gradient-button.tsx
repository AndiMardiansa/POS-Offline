import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, type PressableProps, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import { ThemedText } from '@/components/themed-text';
import { Gradients, Shadows } from '@/constants/theme';

interface GradientButtonProps extends Omit<PressableProps, 'children'> {
  title?: string;
  children?: ReactNode;
  /** default: gradasi ungu Snapsale #7C3AED -> #A855F7 */
  colors?: readonly [string, string, ...string[]];
  style?: ViewStyle | ViewStyle[];
}

/** Tombol pill dengan gradasi ungu Snapsale. Mirip Button tapi latar gradasi. */
export function GradientButton({
  title,
  children,
  colors = Gradients.brand,
  style,
  disabled,
  ...rest
}: GradientButtonProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.pressable,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style as any,
      ]}
      disabled={disabled}
      {...rest}
    >
      <LinearGradient
        colors={[...colors]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.gradient}
      >
        {title ? (
          <ThemedText style={styles.text}>{title}</ThemedText>
        ) : (
          children
        )}
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    borderRadius: 999,
    overflow: 'hidden',
    ...Shadows.md,
  },
  gradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.4 },
  text: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
});
