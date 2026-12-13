import { View, StyleSheet } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { Colors } from '@/constants/theme';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ComponentProps } from 'react';

interface EmptyStateProps {
  icon?: ComponentProps<typeof IconSymbol>['name'];
  title: string;
  subtitle?: string;
}

export function EmptyState({ icon = 'square.grid.2x2.fill', title, subtitle }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <IconSymbol name={icon} size={48} color={Colors.muted} />
      <ThemedText style={styles.title}>{title}</ThemedText>
      {subtitle && <ThemedText style={styles.subtitle}>{subtitle}</ThemedText>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    gap: 8,
  },
  title: { fontSize: 15, fontWeight: '600', color: Colors.text },
  subtitle: { fontSize: 13, color: Colors.secondaryLabel },
});
