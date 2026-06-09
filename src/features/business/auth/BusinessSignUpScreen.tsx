import React, { useState } from 'react';
import { goBack } from '@/lib/goBack';
import {
  Image,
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

const SIGNUP_HERO = require('../../../../public/assets/business-signup.png');

const KIND_OPTIONS = [
  { label: 'Veterinary Clinic', value: 'vet' as const },
  { label: 'Grooming Salon',    value: 'grooming' as const },
  { label: 'Vet & Grooming',    value: 'both' as const },
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STEPS: StepConfig[] = [
  { label: 'Business', renderIcon: (c) => <Feather name="briefcase" size={18} color={c} /> },
  { label: 'Account',  renderIcon: (c) => <Feather name="user" size={20} color={c} /> },
];

interface Step1 {
  clinicName: string;
  kind: 'vet' | 'grooming' | 'both' | '';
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
interface Step1Errors { clinicName?: string; kind?: string; addressLine?: string; city?: string }
interface Step2Errors { fullName?: string; email?: string; password?: string; confirmPassword?: string }

export const BusinessSignUpScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { signUp, isPending, error: serverError } = useBusinessSignUp();

  const [step, setStep] = useState(0);

  const [s1, setS1] = useState<Step1>({ clinicName: '', kind: '', addressLine: '', city: '', phone: '' });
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

  const validateStep1 = (): boolean => {
    const e: Step1Errors = {};
    if (!s1.clinicName.trim()) e.clinicName = 'Business name is required';
    if (!s1.kind) e.kind = 'Please select a type';
    if (!s1.addressLine.trim()) e.addressLine = 'Address is required';
    if (!s1.city.trim()) e.city = 'City is required';
    setE1(e);
    return Object.keys(e).length === 0;
  };

  const validateStep2 = (): boolean => {
    const e: Step2Errors = {};
    if (!s2.fullName.trim()) e.fullName = 'Your name is required';
    if (!s2.email.trim()) e.email = 'Email is required';
    else if (!EMAIL_REGEX.test(s2.email.trim())) e.email = 'Enter a valid email';
    if (!s2.password) e.password = 'Password is required';
    else if (s2.password.length < 8) e.password = 'Password must be at least 8 characters';
    if (s2.confirmPassword !== s2.password) e.confirmPassword = 'Passwords do not match';
    setE2(e);
    return Object.keys(e).length === 0;
  };

  const handleNext = () => {
    if (step === 0) {
      if (validateStep1()) setStep(1);
    } else {
      if (!validateStep2()) return;
      signUp(
        {
          clinicName:  s1.clinicName.trim(),
          kind:        s1.kind as 'vet' | 'grooming' | 'both',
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
            <StepProgressBar steps={STEPS} currentStep={step} />
          </View>

          {step === 0 ? (
            <View style={styles.cardRegion}>
              <Card style={[styles.heroCard, { marginBottom: theme.spacing.lg }]}>
                <AppText variant="h2" style={styles.cardHeading}>Register Your Business</AppText>
                <AppText variant="bodySm" color="secondary" style={styles.cardSub}>
                  Start managing appointments, pets & services.
                </AppText>
                <TextInputField
                  label="Business Name"
                  placeholder="e.g. Happy Paws Vet"
                  value={s1.clinicName}
                  onChangeText={(v) => setF1('clinicName', v)}
                  error={e1.clinicName}
                  style={styles.field}
                />
                <SelectField
                  label="Type"
                  placeholder="Select business type…"
                  options={KIND_OPTIONS}
                  value={s1.kind || undefined}
                  onChange={(v) => setF1('kind', v)}
                  error={e1.kind}
                  style={styles.field}
                />
                <TextInputField
                  label="Street Address"
                  placeholder="e.g. Rruga e Elbasanit 12"
                  value={s1.addressLine}
                  onChangeText={(v) => setF1('addressLine', v)}
                  error={e1.addressLine}
                  style={styles.field}
                />
                <TextInputField
                  label="City"
                  placeholder="e.g. Tirana"
                  value={s1.city}
                  onChangeText={(v) => setF1('city', v)}
                  error={e1.city}
                  style={styles.field}
                />
                <TextInputField
                  label="Phone (optional)"
                  placeholder="+355 69 123 4567"
                  value={s1.phone}
                  onChangeText={(v) => setF1('phone', v)}
                  keyboardType="phone-pad"
                  style={styles.field}
                />
              </Card>
              <View pointerEvents="none" style={styles.heroOverlay}>
                <Image source={SIGNUP_HERO} style={styles.heroImg} resizeMode="contain" accessibilityIgnoresInvertColors />
              </View>
            </View>
          ) : (
            <View style={styles.cardRegion}>
              <Card style={[styles.heroCard, { marginBottom: theme.spacing.lg }]}>
                <AppText variant="h2" style={styles.cardHeading}>Your Account</AppText>
                <AppText variant="bodySm" color="secondary" style={styles.cardSub}>
                  Create your login credentials.
                </AppText>
                <TextInputField
                  label="Your Full Name"
                  placeholder="e.g. Arta Kelmendi"
                  value={s2.fullName}
                  onChangeText={(v) => setF2('fullName', v)}
                  error={e2.fullName}
                  style={styles.field}
                />
                <TextInputField
                  label="Email"
                  placeholder="business@email.com"
                  value={s2.email}
                  onChangeText={(v) => setF2('email', v)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  error={e2.email}
                  style={styles.field}
                />
                <TextInputField
                  label="Password"
                  placeholder="Min. 8 characters"
                  value={s2.password}
                  onChangeText={(v) => setF2('password', v)}
                  secureTextEntry={!showPw}
                  rightIcon={showPw ? 'eye' : 'eye-off'}
                  onRightIconPress={() => setShowPw((x) => !x)}
                  error={e2.password}
                  style={styles.field}
                />
                <TextInputField
                  label="Confirm Password"
                  placeholder="Repeat password"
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
              <View pointerEvents="none" style={styles.heroOverlay}>
                <Image source={SIGNUP_HERO} style={styles.heroImg} resizeMode="contain" accessibilityIgnoresInvertColors />
              </View>
            </View>
          )}

          <PrimaryButton
            label={step === 0 ? 'Continue' : 'Create Account'}
            fullWidth
            loading={isPending}
            onPress={handleNext}
          />

          <View style={styles.footer}>
            <AppText variant="bodySm" color="secondary">Already have an account?</AppText>
            <Pressable onPress={() => router.push('/sign-in' as any)}>
              <AppText variant="bodySm" style={{ color: theme.colors.primary, marginLeft: 4 }}>
                Sign in
              </AppText>
            </Pressable>
          </View>

          {step === 1 ? (
            <AppText variant="caption" color="secondary" align="center" style={styles.terms}>
              By creating an account, you agree to our{' '}
              <AppText
                variant="caption"
                style={{ color: theme.colors.primary }}
                onPress={() => router.push('/legal?doc=terms' as any)}
              >
                Terms
              </AppText>
              {' '}and{' '}
              <AppText
                variant="caption"
                style={{ color: theme.colors.primary }}
                onPress={() => router.push('/legal?doc=privacy' as any)}
              >
                Privacy Policy
              </AppText>
              . We have zero tolerance for objectionable content or abusive behavior.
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
  footer:    { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  terms:     { marginTop: 16, paddingHorizontal: 8, lineHeight: 17 },
  cardRegion:  { marginTop: -60 },
  // card slides up under the illustration; paddingTop clears the overlapping image
  heroCard:    { marginTop: 240, paddingTop: 120 },
  heroOverlay: { position: 'absolute', top: 30, left: 0, right: 0, alignItems: 'center' },
  heroImg:     { width: 428, height: 321 },
  cardHeading: { marginBottom: 6 },
  cardSub:     { marginBottom: 20 },
});
