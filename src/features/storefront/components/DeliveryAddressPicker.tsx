import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { TextInputField } from '@/components/inputs/TextInputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { LocationPickerSheet, type PickedLocation } from '@/features/maps/LocationPickerSheet';
import { useSavedAddresses } from '../hooks';
import type { SavedAddress } from '@/types';

export const addressLine = (a: { addressLine: string; city?: string | null }): string =>
  a.city ? `${a.addressLine}, ${a.city}` : a.addressLine;

const QUICK_LABELS: { key: string; labelKey: string; icon: React.ComponentProps<typeof Feather>['name'] }[] = [
  { key: 'home', labelKey: 'storefront.labelHome', icon: 'home' },
  { key: 'work', labelKey: 'storefront.labelWork', icon: 'briefcase' },
];

export const DeliveryAddressPicker: React.FC<{
  value: SavedAddress | null;
  onChange: (a: SavedAddress | null) => void;
  error?: string;
}> = ({ value, onChange, error }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const { addresses, saveAddress, deleteAddress, isSaving } = useSavedAddresses();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [picked, setPicked] = useState<PickedLocation | null>(null);
  const [label, setLabel] = useState('');

  const onMapConfirm = (loc: PickedLocation) => {
    setPickerOpen(false);
    setLabel('');
    setPicked(loc);
  };

  const confirmSave = async () => {
    if (!picked) return;
    const line = picked.addressLine || `${picked.latitude.toFixed(4)}, ${picked.longitude.toFixed(4)}`;
    const saved = await saveAddress({
      label: label.trim() || t('storefront.labelHome'),
      addressLine: line,
      city: picked.city,
      latitude: picked.latitude,
      longitude: picked.longitude,
    });
    setPicked(null);
    onChange(saved);
  };

  return (
    <View>
      <AppText variant="label" style={{ marginBottom: 8 }}>{t('storefront.deliveryAddress')}</AppText>

      <View style={{ gap: 8 }}>
        {addresses.map((a) => {
          const selected = value?.id === a.id;
          return (
            <Pressable
              key={a.id}
              onPress={() => onChange(a)}
              style={[styles.addrCard, { borderColor: selected ? theme.colors.primary : theme.colors.border, backgroundColor: selected ? theme.colors.primarySoft : theme.colors.card }]}
            >
              <Feather name={selected ? 'check-circle' : 'circle'} size={18} color={selected ? theme.colors.primary : theme.colors.textTertiary} />
              <View style={{ flex: 1 }}>
                <AppText variant="bodySm" style={{ fontWeight: '700' }}>{a.label}</AppText>
                <AppText variant="caption" color="secondary" numberOfLines={1}>{addressLine(a)}</AppText>
              </View>
              <Pressable onPress={() => { deleteAddress(a.id); if (value?.id === a.id) onChange(null); }} hitSlop={8}>
                <Feather name="trash-2" size={15} color={theme.colors.textTertiary} />
              </Pressable>
            </Pressable>
          );
        })}

        <Pressable onPress={() => setPickerOpen(true)} style={[styles.addBtn, { borderColor: theme.colors.primary }]}>
          <Feather name="map-pin" size={16} color={theme.colors.primary} />
          <AppText variant="bodySm" style={{ color: theme.colors.primary, fontWeight: '700' }}>{t('storefront.addAddress')}</AppText>
        </Pressable>
      </View>

      {error ? <AppText variant="caption" color="danger" style={{ marginTop: 6 }}>{error}</AppText> : null}

      <LocationPickerSheet visible={pickerOpen} onClose={() => setPickerOpen(false)} onConfirm={onMapConfirm} />

      {/* Name + save the picked spot */}
      <Modal visible={!!picked} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPicked(null)}>
        <ScreenContainer padded={false} keyboardAvoiding>
          <View style={[styles.modalHeader, { borderBottomColor: theme.colors.border }]}>
            <AppText variant="h3">{t('storefront.nameAddressTitle')}</AppText>
            <Pressable onPress={() => setPicked(null)}><Feather name="x" size={22} color={theme.colors.textPrimary} /></Pressable>
          </View>
          <View style={{ padding: 20, gap: 16 }}>
            {picked ? (
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Feather name="map-pin" size={18} color={theme.colors.primary} />
                <AppText variant="bodySm" style={{ flex: 1 }} numberOfLines={2}>
                  {picked.addressLine ? addressLine({ addressLine: picked.addressLine, city: picked.city }) : `${picked.latitude.toFixed(4)}, ${picked.longitude.toFixed(4)}`}
                </AppText>
              </Card>
            ) : null}

            <View style={styles.quickRow}>
              {QUICK_LABELS.map((q) => (
                <Pressable key={q.key} onPress={() => setLabel(t(q.labelKey))} style={[styles.quickChip, { borderColor: label === t(q.labelKey) ? theme.colors.primary : theme.colors.border, backgroundColor: label === t(q.labelKey) ? theme.colors.primarySoft : theme.colors.card }]}>
                  <Feather name={q.icon} size={14} color={label === t(q.labelKey) ? theme.colors.primary : theme.colors.textSecondary} />
                  <AppText variant="caption" style={{ color: label === t(q.labelKey) ? theme.colors.primary : theme.colors.textSecondary, fontWeight: '600' }}>{t(q.labelKey)}</AppText>
                </Pressable>
              ))}
            </View>

            <TextInputField label={t('storefront.addressLabel')} placeholder={t('storefront.addressLabelPlaceholder')} value={label} onChangeText={setLabel} />

            <PrimaryButton label={t('storefront.saveAddressBtn')} fullWidth loading={isSaving} onPress={confirmSave} />
          </View>
        </ScreenContainer>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  addrCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderRadius: 14, padding: 14 },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 14, paddingVertical: 14 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1 },
  quickRow: { flexDirection: 'row', gap: 8 },
  quickChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1.5 },
});
