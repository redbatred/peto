import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { goBack } from '@/lib/goBack';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { TextInputField } from '@/components/inputs/TextInputField';
import { SelectField } from '@/components/inputs/SelectField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { StepProgressBar, type StepConfig } from '@/components/navigation/StepProgressBar';
import { useBusinessSignUp } from '@/features/business/hooks/useBusinessSignUp';
import type { ListingType } from '@/types';


// Service categories (the store category, petshop, is implied by Store focus).
const KIND_OPTIONS = [
  { labelKey: 'business.kindVet',      value: 'vet' as const },
  { labelKey: 'business.kindGrooming', value: 'grooming' as const },
  { labelKey: 'business.kindBoth',     value: 'both' as const },
  { labelKey: 'business.kindWalker',   value: 'walker' as const },
];

type Focus = 'services' | 'store' | 'both';
const FOCUS_OPTIONS: Array<{ value: Focus; icon: React.ComponentProps<typeof Feather>['name']; titleKey: string; subKey: string }> = [
  { value: 'services', icon: 'calendar',     titleKey: 'business.focusServices', subKey: 'business.focusServicesSub' },
  { value: 'store',    icon: 'shopping-bag', titleKey: 'business.focusStore',    subKey: 'business.focusStoreSub' },
  { value: 'both',     icon: 'layers',       titleKey: 'business.focusBoth',     subKey: 'business.focusBothSub' },
];
const PRODUCT_TYPE_OPTIONS: Array<{ value: ListingType; labelKey: string }> = [
  { value: 'food', labelKey: 'business.listingsTypeFood' },
  { value: 'item', labelKey: 'business.listingsTypeItem' },
  { value: 'pet',  labelKey: 'business.listingsTypePet' },
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STEPS: (Omit<StepConfig, 'label'> & { labelKey: string })[] = [
  { labelKey: 'business.stepBusiness', renderIcon: (c) => <Feather name="briefcase" size={18} color={c} /> },
  { labelKey: 'business.stepAccount',  renderIcon: (c) => <Feather name="user" size={20} color={c} /> },
];

interface Step1 {
  clinicName: string;
  kind: 'vet' | 'grooming' | 'both' | 'petshop' | 'walker' | '';
  addressLine: string;
  city: string;
  phone: string;
}
interface Step2 {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}
interface Step1Errors { clinicName?: string; focus?: string; kind?: string; productTypes?: string; addressLine?: string; city?: string }
interface Step2Errors { fullName?: string; email?: string; password?: string; confirmPassword?: string }

export const BusinessSignUpScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { signUp, isPending, error: serverError } = useBusinessSignUp();

  const kindOptions = KIND_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value }));
  const steps: StepConfig[] = STEPS.map(({ labelKey, ...rest }) => ({ ...rest, label: t(labelKey) }));

  const [step, setStep] = useState(0);

  const [s1, setS1] = useState<Step1>({ clinicName: '', kind: '', addressLine: '', city: '', phone: '' });
  const [focus, setFocusState] = useState<Focus | ''>('');
  const [productTypes, setProductTypes] = useState<ListingType[]>([]);
  const [s2, setS2] = useState<Step2>({ fullName: '', email: '', password: '', confirmPassword: '' });
  const [e1, setE1] = useState<Step1Errors>({});
  const [e2, setE2] = useState<Step2Errors>({});
  const [showPw, setShowPw] = useState(false);
  const [showCpw, setShowCpw] = useState(false);

  const setF1 = (k: keyof Step1, v: string) => {
    setS1((p) => ({ ...p, [k]: v }));
    setE1((p) => ({ ...p, [k]: undefined }));
  };
  const setF2 = (k: keyof Step2, v: string) => {
    setS2((p) => ({ ...p, [k]: v }));
    setE2((p) => ({ ...p, [k]: undefined }));
  };

  const setFocus = (f: Focus) => {
    setFocusState(f);
    setE1((p) => ({ ...p, focus: undefined }));
  };
  const toggleProductType = (ty: ListingType) => {
    setProductTypes((p) => (p.includes(ty) ? p.filter((x) => x !== ty) : [...p, ty]));
    setE1((p) => ({ ...p, productTypes: undefined }));
  };

  const needsKind = focus === 'services' || focus === 'both';
  const needsProducts = focus === 'store' || focus === 'both';

  const validateStep1 = (): boolean => {
    const e: Step1Errors = {};
    if (!s1.clinicName.trim()) e.clinicName = t('business.errBusinessNameRequired');
    if (!focus) e.focus = t('business.errSelectFocus');
    if (needsKind && !s1.kind) e.kind = t('business.errSelectType');
    if (needsProducts && productTypes.length === 0) e.productTypes = t('business.errSelectProducts');
    if (!s1.addressLine.trim()) e.addressLine = t('business.errAddressRequired');
    if (!s1.city.trim()) e.city = t('business.errCityRequired');
    setE1(e);
    return Object.keys(e).length === 0;
  };

  const validateStep2 = (): boolean => {
    const e: Step2Errors = {};
    if (!s2.fullName.trim()) e.fullName = t('business.errYourNameRequired');
    if (!s2.email.trim()) e.email = t('business.errEmailRequired');
    else if (!EMAIL_REGEX.test(s2.email.trim())) e.email = t('business.errEnterValidEmailShort');
    if (!s2.password) e.password = t('business.errPasswordRequired');
    else if (s2.password.length < 8) e.password = t('business.errPasswordMin8NoDot');
    if (s2.confirmPassword !== s2.password) e.confirmPassword = t('business.errPasswordsNoMatch');
    setE2(e);
    return Object.keys(e).length === 0;
  };

  const handleNext = () => {
    if (step === 0) {
      if (validateStep1()) setStep(1);
    } else {
      if (!validateStep2()) return;
      const takesBookings = focus !== 'store';
      const sellsProducts = focus !== 'services';
      const kind = focus === 'store' ? 'petshop' : (s1.kind as 'vet' | 'grooming' | 'both' | 'walker');
      signUp(
        {
          clinicName:  s1.clinicName.trim(),
          kind,
          takesBookings,
          sellsProducts,
          productTypes: sellsProducts ? productTypes : undefined,
          addressLine: s1.addressLine.trim(),
          city:        s1.city.trim(),
          phone:       s1.phone.trim() || undefined,
          fullName:    s2.fullName.trim(),
          email:       s2.email.trim(),
          password:    s2.password,
        },
        { onSuccess: () => router.replace('/(business)' as any) },
      );
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingHorizontal: theme.spacing.lg }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable onPress={() => step > 0 ? setStep(0) : goBack(router)} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color={theme.colors.textPrimary} />
          </Pressable>

          <View style={{ marginBottom: theme.spacing.xl }}>
            <StepProgressBar steps={steps} currentStep={step} />
          </View>

          {step === 0 ? (
            <View style={styles.cardRegion}>
              <Card style={[styles.heroCard, { marginBottom: theme.spacing.lg }]}>
                <AppText variant="h2" style={styles.cardHeading}>{t('business.registerBusinessTitle')}</AppText>
                <AppText variant="bodySm" color="secondary" style={styles.cardSub}>
                  {t('business.registerBusinessSubtitle')}
                </AppText>
                <TextInputField
                  label={t('business.fieldBusinessName')}
                  placeholder={t('business.phBusinessName')}
                  value={s1.clinicName}
                  onChangeText={(v) => setF1('clinicName', v)}
                  error={e1.clinicName}
                  style={styles.field}
                />
                {/* What does your business do? */}
                <View style={styles.field}>
                  <AppText variant="label" style={{ marginBottom: 8 }}>{t('business.fieldFocus')}</AppText>
                  <View style={{ gap: 10 }}>
                    {FOCUS_OPTIONS.map((opt) => {
                      const active = focus === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          onPress={() => setFocus(opt.value)}
                          style={[
                            styles.focusCard,
                            active
                              ? { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft }
                              : { borderColor: theme.colors.border },
                          ]}
                        >
                          <Feather name={opt.icon} size={22} color={active ? theme.colors.primary : theme.colors.textSecondary} />
                          <View style={{ flex: 1 }}>
                            <AppText variant="body" style={{ fontWeight: '700', color: active ? theme.colors.primary : theme.colors.textPrimary }}>
                              {t(opt.titleKey)}
                            </AppText>
                            <AppText variant="caption" color="secondary">{t(opt.subKey)}</AppText>
                          </View>
                          {active ? <Feather name="check-circle" size={20} color={theme.colors.primary} /> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                  {e1.focus ? <AppText variant="caption" color="danger" style={{ marginTop: 6 }}>{e1.focus}</AppText> : null}
                </View>

                {needsKind ? (
                  <SelectField
                    label={t('business.fieldType')}
                    placeholder={t('business.phSelectType')}
                    options={kindOptions}
                    value={s1.kind || undefined}
                    onChange={(v) => setF1('kind', v)}
                    error={e1.kind}
                    style={styles.field}
                  />
                ) : null}

                {needsProducts ? (
                  <View style={styles.field}>
                    <AppText variant="label" style={{ marginBottom: 8 }}>{t('business.fieldWhatYouSell')}</AppText>
                    <View style={styles.productRow}>
                      {PRODUCT_TYPE_OPTIONS.map((opt) => {
                        const active = productTypes.includes(opt.value);
                        return (
                          <Pressable
                            key={opt.value}
                            onPress={() => toggleProductType(opt.value)}
                            style={[
                              styles.productChip,
                              active
                                ? { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft }
                                : { borderColor: theme.colors.border },
                            ]}
                          >
                            <AppText variant="caption" style={{ color: active ? theme.colors.primary : theme.colors.textSecondary, fontWeight: active ? '700' : '400' }}>
                              {t(opt.labelKey)}
                            </AppText>
                          </Pressable>
                        );
                      })}
                    </View>
                    {e1.productTypes ? <AppText variant="caption" color="danger" style={{ marginTop: 6 }}>{e1.productTypes}</AppText> : null}
                  </View>
                ) : null}
                <TextInputField
                  label={t('business.fieldStreetAddress')}
                  placeholder={t('business.phStreetAddress')}
                  value={s1.addressLine}
                  onChangeText={(v) => setF1('addressLine', v)}
                  error={e1.addressLine}
                  style={styles.field}
                />
                <TextInputField
                  label={t('business.fieldCity')}
                  placeholder={t('business.phCity')}
                  value={s1.city}
                  onChangeText={(v) => setF1('city', v)}
                  error={e1.city}
                  style={styles.field}
                />
                <TextInputField
                  label={t('business.fieldPhoneOptional')}
                  placeholder="+355 69 123 4567"
                  value={s1.phone}
                  onChangeText={(v) => setF1('phone', v)}
                  keyboardType="phone-pad"
                  style={styles.field}
                />
              </Card>
            </View>
          ) : (
            <View style={styles.cardRegion}>
              <Card style={[styles.heroCard, { marginBottom: theme.spacing.lg }]}>
                <AppText variant="h2" style={styles.cardHeading}>{t('business.yourAccountTitle')}</AppText>
                <AppText variant="bodySm" color="secondary" style={styles.cardSub}>
                  {t('business.yourAccountSubtitle')}
                </AppText>
                <TextInputField
                  label={t('business.fieldYourFullName')}
                  placeholder={t('business.phYourFullName')}
                  value={s2.fullName}
                  onChangeText={(v) => setF2('fullName', v)}
                  error={e2.fullName}
                  style={styles.field}
                />
                <TextInputField
                  label={t('auth.email')}
                  placeholder="business@email.com"
                  value={s2.email}
                  onChangeText={(v) => setF2('email', v)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  error={e2.email}
                  style={styles.field}
                />
                <TextInputField
                  label={t('auth.password')}
                  placeholder={t('business.phMin8Chars')}
                  value={s2.password}
                  onChangeText={(v) => setF2('password', v)}
                  secureTextEntry={!showPw}
                  rightIcon={showPw ? 'eye' : 'eye-off'}
                  onRightIconPress={() => setShowPw((x) => !x)}
                  error={e2.password}
                  style={styles.field}
                />
                <TextInputField
                  label={t('business.fieldConfirmPassword')}
                  placeholder={t('business.phRepeatPassword')}
                  value={s2.confirmPassword}
                  onChangeText={(v) => setF2('confirmPassword', v)}
                  secureTextEntry={!showCpw}
                  rightIcon={showCpw ? 'eye' : 'eye-off'}
                  onRightIconPress={() => setShowCpw((x) => !x)}
                  error={e2.confirmPassword}
                  style={styles.field}
                />

                {serverError ? (
                  <AppText variant="bodySm" style={{ color: theme.colors.danger, marginTop: 4 }}>
                    {serverError}
                  </AppText>
                ) : null}
              </Card>
            </View>
          )}

          <PrimaryButton
            label={step === 0 ? t('common.continue') : t('business.createAccountBtn')}
            fullWidth
            loading={isPending}
            onPress={handleNext}
          />

          <View style={styles.footer}>
            <AppText variant="bodySm" color="secondary">{t('auth.haveAccount')}</AppText>
            <Pressable onPress={() => router.push('/sign-in' as any)}>
              <AppText variant="bodySm" style={{ color: theme.colors.primary, marginLeft: 4 }}>
                {t('auth.signIn')}
              </AppText>
            </Pressable>
          </View>

          {step === 1 ? (
            <AppText variant="caption" color="secondary" align="center" style={styles.terms}>
              {t('business.termsAgreePrefix')}{' '}
              <AppText
                variant="caption"
                style={{ color: theme.colors.primary }}
                onPress={() => router.push('/legal?doc=terms' as any)}
              >
                {t('business.termsLink')}
              </AppText>
              {' '}{t('business.termsAnd')}{' '}
              <AppText
                variant="caption"
                style={{ color: theme.colors.primary }}
                onPress={() => router.push('/legal?doc=privacy' as any)}
              >
                {t('business.privacyLink')}
              </AppText>
              {t('business.termsAgreeSuffix')}
            </AppText>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root:      { flex: 1 },
  flex:      { flex: 1 },
  scroll:    { flexGrow: 1, paddingTop: 16, paddingBottom: 40 },
  backBtn:   { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  field:     { marginBottom: 12 },
  focusCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 16, borderWidth: 1.5 },
  productRow:  { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  productChip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, borderWidth: 1.5 },
  footer:    { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  terms:     { marginTop: 16, paddingHorizontal: 8, lineHeight: 17 },
  cardRegion:  { marginTop: 4 },
  heroCard:    {},
  cardHeading: { marginBottom: 6 },
  cardSub:     { marginBottom: 20 },
});
