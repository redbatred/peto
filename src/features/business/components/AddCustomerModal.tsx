import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { TextInputField } from '@/components/inputs/TextInputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { useCreateBusinessCustomer } from '../hooks/useCreateBusinessCustomer';
import type { BusinessCustomer } from '@/types';

interface AddForm { fullName: string; email: string; phone: string }
interface AddErrors { fullName?: string; email?: string }
const EMPTY_FORM: AddForm = { fullName: '', email: '', phone: '' };

interface AddCustomerModalProps {
  visible: boolean;
  onClose: () => void;
  /** Called with the freshly created customer (e.g. to auto-select it). */
  onCreated?: (customer: BusinessCustomer) => void;
}

/**
 * Reusable "Add Customer" sheet. Used by the Customers screen and as a shortcut
 * from the New Booking screen, so the create-customer form lives in one place.
 */
export const AddCustomerModal: React.FC<AddCustomerModalProps> = ({
  visible,
  onClose,
  onCreated,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const [form, setForm] = useState<AddForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<AddErrors>({});
  const { createCustomer, isPending } = useCreateBusinessCustomer();

  const setField = (k: keyof AddForm, v: string) => {
    setForm((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: undefined }));
  };

  const close = () => {
    setForm(EMPTY_FORM);
    setErrors({});
    onClose();
  };

  const handleSubmit = () => {
    const e: AddErrors = {};
    if (!form.fullName.trim()) e.fullName = t('business.errNameRequired');
    if (!form.email.trim()) e.email = t('business.errEmailRequired');
    if (Object.keys(e).length) {
      setErrors(e);
      return;
    }
    createCustomer(
      {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
      },
      {
        onSuccess: (customer) => {
          setForm(EMPTY_FORM);
          setErrors({});
          onCreated?.(customer);
          onClose();
        },
      },
    );
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <ScreenContainer padded={false} keyboardAvoiding>
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          <AppText variant="h3">{t('business.addCustomerTitle')}</AppText>
          <Pressable onPress={close} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.close')}>
            <Feather name="x" size={22} color={theme.colors.textPrimary} />
          </Pressable>
        </View>
        <ScrollView
          contentContainerStyle={{ padding: theme.spacing.lg, gap: 12 }}
          keyboardShouldPersistTaps="handled"
        >
          <TextInputField
            label={t('business.fieldFullNameRequired')}
            value={form.fullName}
            onChangeText={(v) => setField('fullName', v)}
            placeholder={t('business.phFullNameExample')}
            error={errors.fullName}
          />
          <TextInputField
            label={t('business.fieldEmailRequired')}
            value={form.email}
            onChangeText={(v) => setField('email', v)}
            placeholder="sarah@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            error={errors.email}
          />
          <TextInputField
            label={t('business.fieldPhone')}
            value={form.phone}
            onChangeText={(v) => setField('phone', v)}
            placeholder="+355 69 123 4567"
            keyboardType="phone-pad"
          />
          <View style={{ gap: 10, marginTop: 8 }}>
            <PrimaryButton label={t('business.addCustomerBtn')} fullWidth loading={isPending} onPress={handleSubmit} />
            <SecondaryButton label={t('common.cancel')} fullWidth onPress={close} />
          </View>
        </ScrollView>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
