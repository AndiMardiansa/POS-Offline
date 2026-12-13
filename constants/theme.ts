export const Colors = {
  text: '#000000',
  background: '#F5F3FF',
  tint: '#7C3AED',
  icon: '#8E8E93',
  card: '#FFFFFF',
  border: '#C6C6C8',
  borderLight: '#E5E5EA',
  success: '#34C759',
  successBg: '#E9F9EC',
  danger: '#FF3B30',
  warning: '#FF9500',
  warningBg: '#FFF4E5',
  dangerBg: '#FDECEA',
  muted: '#8E8E93',
  disabled: '#D1D1D6',
  placeholder: '#C7C7CC',
  // iOS system grays & labels (tambahan untuk redesign kasir)
  secondaryLabel: '#6C6C70',
  systemGray5: '#E5E5EA',
  systemGray6: '#F2F2F7',
  segmentedBg: '#E5E5EA',
  // Snapsale (ungu) — re-skin kasir
  brand: '#7C3AED',
  brandLight: '#A855F7',
  brandDark: '#5B21B6',
  brandSoft: '#EDE9FE',
  brandSoft2: '#DDD6FE',
  appBg: '#F5F3FF',
  titleDark: '#1E1B2E',
};

/** Gradasi ungu Snapsale — dipisah dari Colors agar union tipe Colors tetap string. */
export const Gradients = {
  brand: ['#7C3AED', '#A855F7'] as const,
  brandDark: ['#5B21B6', '#7C3AED'] as const,
};

export const Shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
};
