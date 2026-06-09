import React from 'react';
import { goBack } from '@/lib/goBack';
import { Platform, ScrollView, Share, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { Feather } from '@expo/vector-icons';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { TopTabs, type TopTabItem } from '@/components/navigation/TopTabs';
import { PassportCard } from '@/components/cards/PassportCard';
import { VaccineCard } from '@/components/cards/VaccineCard';
import { MedicalRecordCard } from '@/components/cards/MedicalRecordCard';
import { Card } from '@/components/cards/Card';
import { EmptyState }   from '@/components/feedback/EmptyState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState }   from '@/components/feedback/ErrorState';
import { AppText } from '@/components/typography/AppText';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { FloatingActionButton } from '@/components/buttons/FloatingActionButton';
import { TextInputField } from '@/components/inputs/TextInputField';
import {
  VaccinesIcon,
  StoreRecordsIcon,
} from '@/components/icons';
import { useTheme } from '@/theme';
import * as DocumentPicker from 'expo-document-picker';
import { useVaccines } from '@/store/VaccinesContext';
import { usePets } from '@/store/PetsContext';
import { useMedicalRecords } from '@/store/MedicalRecordsContext';
import { usePassport } from '@/features/passport/hooks/usePassport';
import { useCreatePassport } from '@/features/passport/hooks/useCreatePassport';
import { useDocuments } from '@/features/documents/hooks/useDocuments';
import { useUploadDocument } from '@/features/documents/hooks/useUploadDocument';
import { useDeleteDocument } from '@/features/documents/hooks/useDeleteDocument';
import { useMarkVaccineAdministered } from '@/features/vaccines/hooks/useMarkVaccineAdministered';
import { DocumentCard } from '@/components/cards/DocumentCard';
import { DeleteDocumentModal } from '@/features/documents/components/DeleteDocumentModal';
import type { PetDocument } from '@/types';

// ── Types ─────────────────────────────────────────────────────────────────────

type TabKey = 'overview' | 'vaccines' | 'records' | 'docs';

// ── Tabs config ───────────────────────────────────────────────────────────────

const TABS: TopTabItem[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'vaccines', label: 'Vaccines' },
  { key: 'records',  label: 'Records'  },
  { key: 'docs',     label: 'Docs'     },
];

// ── Sub-components ────────────────────────────────────────────────────────────

interface DetailRowProps {
  label: string;
  value: string;
  last?: boolean;
}

const DetailRow: React.FC<DetailRowProps> = ({ label, value, last }) => {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.detailRow,
        !last && {
          borderBottomWidth: theme.borderWidths.hairline,
          borderBottomColor: theme.colors.divider,
        },
      ]}
    >
      <AppText variant="bodySm" color="secondary" style={styles.detailLabel}>
        {label}
      </AppText>
      <AppText variant="body" style={styles.detailValue}>
        {value}
      </AppText>
    </View>
  );
};

// ── Props ─────────────────────────────────────────────────────────────────────

interface PassportScreenProps {
  petId: string;
}

// ── Screen ────────────────────────────────────────────────────────────────────

export const PassportScreen: React.FC<PassportScreenProps> = ({ petId }) => {
  const theme = useTheme();
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<TabKey>('overview');
  const [issuedBy, setIssuedBy]   = React.useState('');
  const [country, setCountry]     = React.useState('');

  const [docToDelete, setDocToDelete] = React.useState<PetDocument | null>(null);

  const { vaccines }    = useVaccines(petId);
  const { pets }        = usePets();
  const { records }     = useMedicalRecords(petId);
  const { passport, isLoading: passportLoading, isError: passportError, refetch: refetchPassport } = usePassport(petId);
  const { createPassport, isPending: creating, error: createError } = useCreatePassport();
  const pet             = pets.find((p) => p.id === petId);
  const { documents }                                  = useDocuments(petId);
  const { uploadDocument, isPending: uploading }       = useUploadDocument();
  const { deleteDocument, isPending: deletingDoc }     = useDeleteDocument();
  const { markAdministered, pendingId: adminPendingId } = useMarkVaccineAdministered();

  const handleSharePassport = async () => {
    if (!passport || !pet) return;
    const lines = [
      `${pet.name}'s Pet Passport`,
      `Passport No: ${passport.passportNumber}`,
      `Issued: ${format(new Date(passport.issuedAt), 'MMM d, yyyy')} by ${passport.issuedBy}`,
      `Country: ${passport.country}`,
    ];
    if (vaccines.length) {
      lines.push('', 'Vaccinations:');
      vaccines.forEach((v) =>
        lines.push(`• ${v.name}${v.administeredAt ? ` - ${format(new Date(v.administeredAt), 'MMM d, yyyy')}` : ' - due'}`),
      );
    }
    try {
      await Share.share({ message: lines.join('\n'), title: `${pet.name}'s Pet Passport` });
    } catch {
      /* user dismissed */
    }
  };

  const handleAddDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset    = result.assets[0];
    const fileName = asset.name ?? `document-${Date.now()}`;
    uploadDocument({
      petId,
      name:     fileName,
      fileUri:  asset.uri,
      mimeType: asset.mimeType ?? 'application/octet-stream',
      fileName,
    });
  };

  // Loading
  if (passportLoading || !pet) {
    return (
      <ScreenContainer padded={false}>
        <Header title="Pet Passport" onBack={() => goBack(router)} style={{ paddingHorizontal: theme.spacing.lg }} />
        <LoadingState />
      </ScreenContainer>
    );
  }

  // Error
  if (passportError) {
    return (
      <ScreenContainer padded={false}>
        <Header title="Pet Passport" onBack={() => goBack(router)} style={{ paddingHorizontal: theme.spacing.lg }} />
        <ErrorState onRetry={refetchPassport} />
      </ScreenContainer>
    );
  }

  // ── No passport yet - issue UI ─────────────────────────────────────────────

  if (!passport) {
    return (
      <ScreenContainer padded={false}>
        <Header title="Pet Passport" onBack={() => goBack(router)} style={{ paddingHorizontal: theme.spacing.lg }} />
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior="padding"
        >
          <ScrollView
            contentContainerStyle={[
              styles.issueWrap,
              { paddingHorizontal: theme.spacing.lg },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <Animated.View entering={FadeInDown.duration(350).springify()} style={styles.issueContent}>
              <View
                style={[
                  styles.issueIcon,
                  { borderRadius: theme.radii.pill },
                ]}
              >
                <Feather name="book-open" size={36} color={theme.colors.primary} />
              </View>
              <AppText variant="h2" align="center">No passport yet</AppText>
              <AppText variant="bodySm" color="secondary" align="center" style={styles.issueSubtitle}>
                Issue an official pet passport to share {pet.name}'s health history.
              </AppText>

              <TextInputField
                label="Issued by *"
                placeholder="e.g. Paws & Claws Veterinary Clinic"
                value={issuedBy}
                onChangeText={setIssuedBy}
                autoCapitalize="words"
                returnKeyType="next"
                style={styles.issueField}
              />
              <TextInputField
                label="Country *"
                placeholder="e.g. Albania"
                value={country}
                onChangeText={setCountry}
                autoCapitalize="words"
                returnKeyType="done"
                style={styles.issueField}
              />

              {createError ? (
                <AppText variant="bodySm" style={{ color: theme.colors.danger, textAlign: 'center', marginBottom: 8 }}>
                  {createError}
                </AppText>
              ) : null}

              <PrimaryButton
                label="Issue Passport"
                fullWidth
                loading={creating}
                onPress={() => {
                  if (!issuedBy.trim() || !country.trim()) return;
                  createPassport({ petId, issuedBy: issuedBy.trim(), country: country.trim() });
                }}
              />
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </ScreenContainer>
    );
  }

  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  const infoRows: { label: string; value: string }[] = [
    { label: 'Name',            value: pet.name },
    {
      label: 'Species / Breed',
      value: [cap(pet.species), pet.breed].filter(Boolean).join(' / '),
    },
    ...(pet.birthDate
      ? [{ label: 'Date of Birth', value: format(new Date(pet.birthDate), 'dd MMM yyyy') }]
      : []),
    ...(pet.microchipId
      ? [{ label: 'Microchip ID',  value: pet.microchipId }]
      : []),
  ];

  // ── Tab content ───────────────────────────────────────────────────────────

  const renderTabContent = (): React.ReactNode => {
    switch (activeTab) {
      case 'overview':
        return (
          <Animated.View entering={FadeInDown.delay(0).duration(350).springify()}>
            <Card padded={false} style={styles.infoCard}>
              {infoRows.map((row, i) => (
                <DetailRow
                  key={row.label}
                  label={row.label}
                  value={row.value}
                  last={i === infoRows.length - 1}
                />
              ))}
            </Card>
            <View style={styles.actionRow}>
              <SecondaryButton
                label="Share Passport"
                fullWidth
                onPress={handleSharePassport}
                leftIcon={<Feather name="share" size={18} color={theme.colors.primary} />}
              />
            </View>
          </Animated.View>
        );

      case 'vaccines':
        return (
          <Animated.View
            entering={FadeInDown.delay(0).duration(350).springify()}
            style={styles.list}
          >
            {vaccines.length > 0 ? (
              <Card padded={false}>
                {vaccines.map((v, i) => (
                  <VaccineCard
                    key={v.id}
                    vaccine={v}
                    listItem
                    last={i === vaccines.length - 1}
                    onPress={() => router.push(`/edit-vaccine?id=${v.id}` as any)}
                    onAdministeredPress={
                      adminPendingId !== v.id && v.status !== 'completed'
                        ? () => markAdministered(v.id)
                        : undefined
                    }
                  />
                ))}
              </Card>
            ) : (
              <EmptyState
                icon={<VaccinesIcon size={32} variant={theme.mode} />}
                title="No vaccines recorded"
                description="Tap + to log the first vaccine for this pet."
              />
            )}
          </Animated.View>
        );

      case 'records':
        return (
          <Animated.View
            entering={FadeInDown.delay(0).duration(350).springify()}
            style={styles.list}
          >
            {records.length > 0 ? (
              <View style={{ gap: 10 }}>
                {records.map((r) => (
                  <MedicalRecordCard
                    key={r.id}
                    record={r}
                    onPress={() => router.push(`/edit-record?id=${r.id}` as any)}
                  />
                ))}
              </View>
            ) : (
              <EmptyState
                icon={<StoreRecordsIcon size={32} variant={theme.mode} />}
                title="No records yet"
                description="Add checkups, surgeries and other medical events."
              />
            )}
          </Animated.View>
        );

      case 'docs':
        return (
          <Animated.View
            entering={FadeInDown.delay(0).duration(350).springify()}
            style={styles.list}
          >
            {documents.length > 0 ? (
              documents.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  document={doc}
                  onDeletePress={() => setDocToDelete(doc)}
                />
              ))
            ) : (
              <EmptyState
                icon={<StoreRecordsIcon size={32} variant={theme.mode} />}
                title="No documents yet"
                description="Upload vaccination certificates, lab results or any other records."
              />
            )}
          </Animated.View>
        );

      default:
        return null;
    }
  };

  return (
    <ScreenContainer padded={false}>
      {/* ── Fixed header ── */}
      <Animated.View entering={FadeInDown.delay(0).duration(400).springify()}>
        <Header
          title={`${pet.name}'s Passport`}
          onBack={() => goBack(router)}
          style={{ paddingHorizontal: theme.spacing.lg }}
        />
      </Animated.View>

      {/*
        Three direct children → stickyHeaderIndices={[1]} pins the tab bar
        once the hero card scrolls out of view.
      */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[1]}
        contentContainerStyle={styles.scroll}
      >
        {/* child 0 - hero card */}
        <View style={[styles.heroWrap, { paddingHorizontal: theme.spacing.lg }]}>
          <Animated.View entering={FadeInDown.delay(60).duration(400).springify()}>
            <PassportCard passport={passport} pet={pet} />
          </Animated.View>
        </View>

        {/* child 1 - sticky tab bar */}
        <View
          style={[
            styles.tabsBar,
            {
              backgroundColor: theme.colors.background,
              borderBottomColor: theme.colors.divider,
              paddingHorizontal: theme.spacing.lg,
            },
          ]}
        >
          <TopTabs
            tabs={TABS}
            activeKey={activeTab}
            onTabPress={(key) => setActiveTab(key as TabKey)}
          />
        </View>

        {/* child 2 - tab content */}
        <View style={[styles.tabContent, { paddingHorizontal: theme.spacing.lg }]}>
          {renderTabContent()}
        </View>
      </ScrollView>

      {/* FAB - vaccines and records tabs */}
      {activeTab === 'vaccines' && (
        <FloatingActionButton
          accessibilityLabel="Add vaccine"
          icon={<Feather name="plus" size={24} color={theme.colors.textOnPrimary} />}
          onPress={() =>
            router.push({ pathname: '/add-vaccine', params: { petId } } as any)
          }
        />
      )}
      {activeTab === 'records' && (
        <FloatingActionButton
          accessibilityLabel="Add medical record"
          icon={<Feather name="plus" size={24} color={theme.colors.textOnPrimary} />}
          onPress={() =>
            router.push({ pathname: '/add-record', params: { petId } } as any)
          }
        />
      )}
      {activeTab === 'docs' && passport && (
        <FloatingActionButton
          accessibilityLabel="Upload document"
          icon={<Feather name="upload" size={24} color={theme.colors.textOnPrimary} />}
          onPress={uploading ? undefined : handleAddDocument}
        />
      )}

      <DeleteDocumentModal
        visible={!!docToDelete}
        documentName={docToDelete?.name ?? ''}
        onKeep={() => setDocToDelete(null)}
        onConfirm={() => {
          if (!docToDelete) return;
          deleteDocument(
            { id: docToDelete.id },
            { onSuccess: () => setDocToDelete(null) },
          );
        }}
        isSubmitting={deletingDoc}
      />
    </ScreenContainer>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: {
    paddingBottom: 48,
  },
  heroWrap: {
    paddingTop: 8,
    paddingBottom: 20,
  },
  tabsBar: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabContent: {
    paddingTop: 20,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  detailLabel: {
    flex: 1,
  },
  detailValue: {
    flex: 2,
    textAlign: 'right',
  },
  infoCard: {
    marginBottom: 16,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
  },
  list: {
    gap: 12,
  },
  recordRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderWidth: 1,
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  issueWrap: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: 32,
  },
  issueContent: {
    alignItems: 'center',
    gap: 12,
  },
  issueIcon: {
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  issueSubtitle: {
    marginBottom: 8,
    textAlign: 'center',
  },
  issueField: {
    width: '100%',
    marginBottom: 4,
  },
});
