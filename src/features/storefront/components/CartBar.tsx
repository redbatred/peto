import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { formatMoney } from '@/utils/money';
import { useCartStore, cartCount, cartTotal } from '../cartStore';

/** Floating "view cart" bar, shown only when this clinic's cart has items. */
export const CartBar: React.FC<{ clinicId: string; onPress: () => void }> = ({ clinicId, onPress }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const cartClinicId = useCartStore((s) => s.clinicId);
  const count = useCartStore(cartCount);
  const total = useCartStore(cartTotal);
  const currency = useCartStore((s) => Object.values(s.lines)[0]?.listing.currency ?? 'ALL');

  if (cartClinicId !== clinicId || count === 0) return null;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: insets.bottom + 12 }]}>
      <Pressable onPress={onPress} style={[styles.bar, { backgroundColor: theme.colors.primary }]}>
        <View style={styles.badge}>
          <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '800' }}>{count}</AppText>
        </View>
        <AppText variant="body" style={{ color: '#fff', fontWeight: '700', flex: 1 }}>
          {t('storefront.viewCart')}
        </AppText>
        <AppText variant="body" style={{ color: '#fff', fontWeight: '700' }}>{formatMoney(total, currency)}</AppText>
        <Feather name="arrow-right" size={18} color="#fff" />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: 16 },
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    width: '100%', maxWidth: 460, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 18,
    shadowColor: '#0D1B2A', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 10,
  },
  badge: { minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 7, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
