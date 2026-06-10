import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import { useTheme } from '@/theme';
import { goBack } from '@/lib/goBack';
import { Header } from '@/components/layout/Header';
import { AppText } from '@/components/typography/AppText';

const SUPPORT_EMAIL = 'support@peto.app';

interface Section {
  heading: string;
  body: string;
}

const buildPrivacy = (t: TFunction): Section[] => [
  { heading: t('misc.privacyOverviewHeading'), body: t('misc.privacyOverviewBody') },
  { heading: t('misc.privacyCollectHeading'), body: t('misc.privacyCollectBody') },
  { heading: t('misc.privacyUseHeading'), body: t('misc.privacyUseBody') },
  { heading: t('misc.privacySharingHeading'), body: t('misc.privacySharingBody') },
  { heading: t('misc.privacyGoogleHeading'), body: t('misc.privacyGoogleBody') },
  { heading: t('misc.privacyRightsHeading'), body: t('misc.privacyRightsBody', { email: SUPPORT_EMAIL }) },
  { heading: t('misc.privacyRetentionHeading'), body: t('misc.privacyRetentionBody') },
  { heading: t('misc.privacyChildrenHeading'), body: t('misc.privacyChildrenBody') },
  { heading: t('misc.legalContactHeading'), body: t('misc.privacyContactBody', { email: SUPPORT_EMAIL }) },
];

const buildTerms = (t: TFunction): Section[] => [
  { heading: t('misc.termsAcceptanceHeading'), body: t('misc.termsAcceptanceBody') },
  { heading: t('misc.termsAccountHeading'), body: t('misc.termsAccountBody') },
  { heading: t('misc.termsUseHeading'), body: t('misc.termsUseBody') },
  { heading: t('misc.termsBookingsHeading'), body: t('misc.termsBookingsBody') },
  { heading: t('misc.termsNoMedicalHeading'), body: t('misc.termsNoMedicalBody') },
  { heading: t('misc.termsContentHeading'), body: t('misc.termsContentBody') },
  { heading: t('misc.termsTerminationHeading'), body: t('misc.termsTerminationBody') },
  { heading: t('misc.termsDisclaimerHeading'), body: t('misc.termsDisclaimerBody') },
  { heading: t('misc.legalContactHeading'), body: t('misc.termsContactBody', { email: SUPPORT_EMAIL }) },
];

export const LegalScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { doc } = useLocalSearchParams<{ doc?: string }>();

  const isTerms = doc === 'terms';
  const title = isTerms ? t('settings.terms') : t('settings.privacy');
  const sections = isTerms ? buildTerms(t) : buildPrivacy(t);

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
          {t('misc.legalLastUpdated')}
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
