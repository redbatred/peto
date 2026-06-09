import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useTheme } from '@/theme';
import { goBack } from '@/lib/goBack';
import { Header } from '@/components/layout/Header';
import { AppText } from '@/components/typography/AppText';

const SUPPORT_EMAIL = 'support@peto.app';

interface Section {
  heading: string;
  body: string;
}

const PRIVACY: Section[] = [
  { heading: 'Overview', body: `Peto ("we", "us") helps pet owners manage their pets' health and connect with clinics. This policy explains what we collect, why, and your choices. By using Peto you agree to this policy.` },
  { heading: 'Information we collect', body: 'Account details you provide (name, email, phone, optional profile photo); pet information you add (name, species, breed, birth date, weight, microchip ID, notes, photos); health records, vaccines, reminders, and appointments you create; messages you send to clinics; and reviews you write. We also store a device push-notification token and basic technical data needed to run the service.' },
  { heading: 'How we use it', body: 'To provide and improve the app: storing your pets and records, scheduling appointments, delivering reminders and notifications, enabling messaging with clinics, and keeping your account secure. We do not sell your personal information.' },
  { heading: 'Sharing', body: 'When you book or message a clinic, the relevant details (your name, contact info, and the pet involved) are shared with that clinic so they can serve you. We use service providers (e.g. cloud hosting and push-notification delivery) that process data on our behalf under appropriate safeguards.' },
  { heading: 'Sign in with Google', body: 'If you sign in with Google, we receive your name, email, and profile picture from Google to create or link your account. We never receive your Google password.' },
  { heading: 'Your choices & rights', body: `You can edit your profile and pet data at any time, control notification permissions in your device settings, and permanently delete your account and all associated data from Settings → Delete Account. You may also email us at ${SUPPORT_EMAIL} to exercise your data rights.` },
  { heading: 'Data retention & security', body: 'We keep your data while your account is active and delete it when you delete your account. We use industry-standard measures to protect your information, though no method is 100% secure.' },
  { heading: 'Children', body: 'Peto is not directed to children under 13, and we do not knowingly collect their personal information.' },
  { heading: 'Contact', body: `Questions about this policy? Email ${SUPPORT_EMAIL}.` },
];

const TERMS: Section[] = [
  { heading: 'Acceptance', body: 'By creating an account or using Peto, you agree to these Terms. If you do not agree, do not use the app.' },
  { heading: 'Your account', body: 'You are responsible for the accuracy of the information you provide and for keeping your login credentials secure. You must be at least 13 years old to use Peto.' },
  { heading: 'Acceptable use', body: 'Do not post unlawful, harmful, harassing, or objectionable content, impersonate others, or misuse the messaging or review features. We may remove content and suspend accounts that violate these Terms. You can report content or block a user from within a conversation.' },
  { heading: 'Bookings & clinics', body: 'Peto helps you discover clinics and request appointments. Clinics are independent businesses; Peto is not responsible for the veterinary or grooming services they provide. Confirm details directly with the clinic.' },
  { heading: 'No medical advice', body: 'Peto is a record-keeping and scheduling tool, not a substitute for professional veterinary care. Always consult a qualified veterinarian for medical decisions.' },
  { heading: 'Content you create', body: 'You retain ownership of the content you add. You grant Peto a limited license to store and display it so the service can function.' },
  { heading: 'Termination', body: 'You can delete your account at any time. We may suspend or terminate access for violations of these Terms.' },
  { heading: 'Disclaimer & liability', body: 'The app is provided "as is" without warranties. To the extent permitted by law, Peto is not liable for indirect or consequential damages arising from your use of the app.' },
  { heading: 'Contact', body: `Questions about these Terms? Email ${SUPPORT_EMAIL}.` },
];

export const LegalScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { doc } = useLocalSearchParams<{ doc?: string }>();

  const isTerms = doc === 'terms';
  const title = isTerms ? 'Terms of Service' : 'Privacy Policy';
  const sections = isTerms ? TERMS : PRIVACY;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]} edges={['top', 'bottom']}>
      <View style={{ paddingHorizontal: theme.spacing.lg }}>
        <Header title={title} onBack={() => goBack(router)} />
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: theme.spacing.lg }]}
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="caption" color="tertiary" style={{ marginBottom: 16 }}>
          Last updated: June 2026
        </AppText>
        {sections.map((s) => (
          <View key={s.heading} style={{ marginBottom: 20 }}>
            <AppText variant="h4" style={{ marginBottom: 6 }}>{s.heading}</AppText>
            <AppText variant="body" color="secondary" style={{ lineHeight: 22 }}>{s.body}</AppText>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingTop: 8, paddingBottom: 48 },
});
