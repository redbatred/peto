import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { uploadClinicPhoto } from '@/lib/uploadClinicPhoto';
import { uploadBusinessChatMedia } from '@/lib/uploadChatMedia';
import { usePickImage } from '@/hooks/usePickImage';
import { MediaGalleryEditor } from '@/components/media/MediaGalleryEditor';
import { LanguageSelector } from '@/components/flags/LanguageSelector';

import { useTheme, useThemeController } from '@/theme';
import type { ThemePreference } from '@/theme/ThemeProvider';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import { useShopAccess, isStoreOnly } from '@/features/business/businessMode';
import { useBusinessNotificationPrefs } from './hooks/useBusinessAccount';
import { useDeleteBusinessAccount } from './hooks/useDeleteBusinessAccount';
import { useQueryClient } from '@tanstack/react-query';
import { useBusinessProfile } from './hooks/useBusinessProfile';
import { useUpdateBusinessProfile } from './hooks/useUpdateBusinessProfile';
import { useBusinessBookings } from './hooks/useBusinessBookings';
import { useBusinessCustomers } from './hooks/useBusinessCustomers';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { Badge } from '@/components/feedback/Badge';
import { useDialog } from '@/components/feedback/DialogProvider';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useAppConfig } from '@/features/billing/useAppConfig';
import { ProfileFooterScene } from '@/components/decor/ProfileFooterScene';
import { TextInputField } from '@/components/inputs/TextInputField';
import { TextAreaField } from '@/components/inputs/TextAreaField';
import { SelectField } from '@/components/inputs/SelectField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { LocationPickerSheet, type PickedLocation } from '@/features/maps/LocationPickerSheet';
import { BusinessHeader } from './components/BusinessHeader';
import { BusinessStatCard } from './components/BusinessStatCard';
import { TopTabs } from '@/components/navigation/TopTabs';
import type { OpeningHourSlot, ClinicMedia } from '@/types';

const H_PAD = 20;
const STAR_YELLOW = '#F59E0B';

/** A money input string -> cents. Empty clears (null); invalid is skipped (undefined). */
const moneyToCents = (v: string): number | null | undefined => {
  const s = v.trim();
  if (s === '') return null;
  const n = parseFloat(s.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : undefined;
};

// ── Constants ─────────────────────────────────────────────────────────────────

const KIND_OPTIONS = [
  { labelKey: 'business.profileKindVet',      value: 'vet'      },
  { labelKey: 'business.profileKindGrooming', value: 'grooming' },
  { labelKey: 'business.profileKindBoth',     value: 'both'     },
  { labelKey: 'business.profileKindPetshop',  value: 'petshop'  },
  { labelKey: 'business.profileKindWalker',   value: 'walker'   },
];

const KIND_LABEL_KEY: Record<string, string> = {
  vet:      'business.profileKindVet',
  grooming: 'business.profileKindGrooming',
  both:     'business.profileKindBoth',
  petshop:  'business.profileKindPetshop',
  walker:   'business.profileKindWalker',
};

const THEME_OPTIONS: { value: ThemePreference; labelKey: string }[] = [
  { value: 'light',  labelKey: 'settings.themeLight'  },
  { value: 'system', labelKey: 'settings.themeSystem' },
  { value: 'dark',   labelKey: 'settings.themeDark'   },
];

const DAYS = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
] as const;

const DAY_LABEL_KEYS = [
  'business.profileDaySunday', 'business.profileDayMonday', 'business.profileDayTuesday',
  'business.profileDayWednesday', 'business.profileDayThursday', 'business.profileDayFriday',
  'business.profileDaySaturday',
] as const;

const DEFAULT_HOURS: OpeningHourSlot[] = DAYS.map((_, i) => ({
  day:      i as OpeningHourSlot['day'],
  opensAt:  '09:00',
  closesAt: '17:00',
  isClosed: i === 0 || i === 6,
}));

type ProfileTab = 'info' | 'hours' | 'app';

const PROFILE_TABS: { key: ProfileTab; labelKey: string }[] = [
  { key: 'info',  labelKey: 'business.profileTabInfo'  },
  { key: 'hours', labelKey: 'business.profileTabHours' },
  { key: 'app',   labelKey: 'business.profileTabApp'   },
];

type FeatherName = React.ComponentProps<typeof Feather>['name'];

// ── Helpers ───────────────────────────────────────────────────────────────────

function clinicInitials(name: string) {
  return name.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
}

function formatRevenue(cents: number) {
  const val = cents / 100;
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000)     return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val.toFixed(0)}`;
}

function todaySlot(openingHours?: OpeningHourSlot[]) {
  if (!openingHours?.length) return null;
  const day = new Date().getDay() as OpeningHourSlot['day'];
  return openingHours.find((h) => h.day === day) ?? null;
}

function isOpenNow(openingHours?: OpeningHourSlot[]): boolean {
  const slot = todaySlot(openingHours);
  if (!slot || slot.isClosed) return false;
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const [oh, om] = slot.opensAt.split(':').map(Number);
  const [ch, cm] = slot.closesAt.split(':').map(Number);
  return nowMins >= oh * 60 + om && nowMins < ch * 60 + cm;
}

// ── Screen ────────────────────────────────────────────────────────────────────

export const BusinessProfileScreen: React.FC = () => {
  const { t }  = useTranslation();
  const theme  = useTheme();
  const router = useRouter();
  const dialog = useDialog();
  const { freeMode } = useAppConfig();

  const { clinic, businessUser, clearAuth } = useBusinessAuthStore();
  const { lockedBehindPro } = useShopAccess();
  const storeMode = isStoreOnly(clinic);
  const { setPrefs: setNotifyPrefs } = useBusinessNotificationPrefs();
  const queryClient = useQueryClient();
  const { deleteAccount } = useDeleteBusinessAccount();
  const { preference, setPreference } = useThemeController();
  const { isLoading: profileLoading } = useBusinessProfile();
  const { updateProfile, isPending: savingProfile } = useUpdateBusinessProfile();
  const { bookings }  = useBusinessBookings();
  const { customers } = useBusinessCustomers();
  const pickImage = usePickImage();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const handleChangePhoto = async () => {
    const localUri = await pickImage();
    if (!localUri) return;

    setUploadingPhoto(true);
    try {
      const url = await uploadClinicPhoto(localUri);
      updateProfile({ imageUrl: url });
    } catch (e) {
      void dialog.alert({
        title: t('business.profileUploadFailedTitle'),
        message: e instanceof Error ? e.message : t('business.profileUploadFailedMessage'),
        tone: 'danger',
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  // ── Tab state ──────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<ProfileTab>('info');

  // ── Info form ──────────────────────────────────────────────────────────────
  const [name,        setName]        = useState(clinic?.name        ?? '');
  const [addressLine, setAddressLine] = useState(clinic?.addressLine ?? '');
  const [city,        setCity]        = useState(clinic?.city        ?? '');
  const [latitude,    setLatitude]    = useState<number | undefined>(clinic?.latitude);
  const [longitude,   setLongitude]   = useState<number | undefined>(clinic?.longitude);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  const handlePickLocation = (loc: PickedLocation) => {
    setLatitude(loc.latitude);
    setLongitude(loc.longitude);
    // Offer the resolved street/city only when the fields are still empty,
    // so we never clobber an address the clinic typed deliberately.
    if (loc.addressLine && !addressLine.trim()) setAddressLine(loc.addressLine);
    if (loc.city && !city.trim()) setCity(loc.city);
  };
  const [phone,       setPhone]       = useState(clinic?.phone       ?? '');
  const [email,       setEmail]       = useState(clinic?.email       ?? '');
  const [websiteUrl,  setWebsiteUrl]  = useState(clinic?.websiteUrl  ?? '');
  const [description, setDescription] = useState(clinic?.description ?? '');
  const [deliveryFee, setDeliveryFee] = useState(clinic?.deliveryFeeCents != null ? String(clinic.deliveryFeeCents / 100) : '');
  const [minOrder,    setMinOrder]    = useState(clinic?.minOrderCents != null ? String(clinic.minOrderCents / 100) : '');
  const [deliveryEta, setDeliveryEta] = useState(clinic?.deliveryEtaMinutes != null ? String(clinic.deliveryEtaMinutes) : '');
  const [kind,        setKind]        = useState(clinic?.kind        ?? '');

  const [gallery, setGallery] = useState<ClinicMedia[]>(clinic?.gallery ?? []);

  // ── Booking preferences ──────────────────────────────────────────────────────
  const [autoConfirm, setAutoConfirm] = useState(clinic?.autoConfirm ?? true);
  const handleToggleAutoConfirm = (v: boolean) => {
    setAutoConfirm(v);
    updateProfile({ autoConfirm: v });
  };

  // ── Hours form ─────────────────────────────────────────────────────────────
  const [hours, setHours] = useState<OpeningHourSlot[]>(
    clinic?.openingHours && clinic.openingHours.length === 7
      ? clinic.openingHours
      : DEFAULT_HOURS,
  );

  // ── Stats ──────────────────────────────────────────────────────────────────
  const totalBookings = bookings.length;
  const totalClients  = customers.length;
  const rating        = clinic?.rating ?? 0;
  const revenueCents  = bookings
    .filter((b) => b.status === 'completed')
    .reduce((sum, b) => sum + (b.service?.priceCents ?? 0), 0);

  const STATS: Array<{ icon: FeatherName; toneColor: string; value: string; label: string }> = [
    { icon: 'calendar',    toneColor: theme.colors.primary, value: String(totalBookings),       label: t('business.profileStatBookings') },
    { icon: 'users',       toneColor: theme.colors.success, value: String(totalClients),        label: t('business.profileStatClients')  },
    { icon: 'star',        toneColor: STAR_YELLOW,           value: rating.toFixed(1),          label: t('business.profileStatRating')   },
    { icon: 'dollar-sign', toneColor: theme.colors.primary, value: formatRevenue(revenueCents), label: t('business.profileStatRevenue')  },
  ];

  // ── Open-status ────────────────────────────────────────────────────────────
  const openNow    = isOpenNow(clinic?.openingHours);
  const slot       = todaySlot(clinic?.openingHours);
  const hoursLabel = slot && !slot.isClosed ? `${slot.opensAt} - ${slot.closesAt}` : null;

  // ── Handlers ──────────────────────────────────────────────────────────────
  const saveFeedback = {
    onSuccess: () => void dialog.alert({ title: t('business.profileSavedTitle'), message: t('business.profileSavedMessage'), tone: 'success' }),
    onError: (e: unknown) => void dialog.alert({
      title: t('business.profileSaveFailedTitle'),
      message: e instanceof Error ? e.message : t('business.profileSaveFailedMessage'),
      tone: 'danger',
    }),
  };

  const handleSaveInfo = () => {
    if (!name.trim()) { void dialog.alert({ title: t('business.profileValidationTitle'), message: t('business.profileNameRequired'), tone: 'danger' }); return; }
    // Normalize the website so a bare "example.com" doesn't fail the server's URL
    // validation; prepend https:// when no scheme is present.
    const rawSite = websiteUrl.trim();
    const site = rawSite
      ? (/^https?:\/\//i.test(rawSite) ? rawSite : `https://${rawSite}`)
      : undefined;
    if (site && site !== websiteUrl) setWebsiteUrl(site);
    updateProfile({
      name: name.trim(), addressLine: addressLine.trim(), city: city.trim(),
      // Only send coordinates when actually set; a clinic without a pinned
      // location holds null, which the server's numeric schema would reject.
      latitude:  typeof latitude  === 'number' ? latitude  : undefined,
      longitude: typeof longitude === 'number' ? longitude : undefined,
      phone: phone.trim() || undefined, email: email.trim() || undefined,
      websiteUrl: site, description: description.trim() || undefined,
      kind: kind as 'vet' | 'grooming' | 'both' | 'petshop' | 'walker' | undefined,
      gallery,
      // Delivery settings (stores only): empty clears (null), numbers -> cents/minutes.
      ...(clinic?.sellsProducts ? {
        deliveryFeeCents:   moneyToCents(deliveryFee),
        minOrderCents:      moneyToCents(minOrder),
        deliveryEtaMinutes: deliveryEta.trim() === '' ? null : (Number.isFinite(parseInt(deliveryEta, 10)) ? parseInt(deliveryEta, 10) : undefined),
      } : {}),
    }, saveFeedback);
  };

  const setHourField = (idx: number, key: keyof OpeningHourSlot, value: string | boolean) => {
    setHours((prev) => prev.map((h, i) => (i === idx ? { ...h, [key]: value } : h)));
  };

  const handleSaveHours = () => {
    updateProfile({ openingHours: hours }, saveFeedback);
  };

  const handleSignOut = async () => {
    if (await dialog.confirm({
      title: t('business.profileLogOutTitle'),
      message: t('business.profileLogOutMessage'),
      confirmLabel: t('business.profileLogOutTitle'),
      tone: 'danger',
    })) {
      // Detach this device's push token first (while still authed) so a
      // signed-out business no longer receives this account's notifications.
      try { await (await import('@/lib/apiClient')).bizApi.post('/business/push-token/unregister'); }
      catch { /* best-effort */ }
      clearAuth(); queryClient.clear(); router.replace('/sign-in' as any);
    }
  };

  const handleDeleteAccount = async () => {
    if (await dialog.confirm({
      title: t('settings.deleteAccount'),
      message: t('business.profileDeleteAccountMessage'),
      confirmLabel: t('settings.deleteAccount'),
      tone: 'danger',
    })) {
      deleteAccount();
    }
  };

  // ── Loading guard ──────────────────────────────────────────────────────────
  if (!clinic) return <LoadingState />;

  // ── Tab components ─────────────────────────────────────────────────────────

  const InfoTab = () => (
    <View style={{ paddingHorizontal: H_PAD, paddingBottom: 32 }}>
      <Card style={{ marginBottom: theme.spacing.md }}>
        <AppText variant="body" style={{ marginBottom: 4 }}>{t('business.profileGallery')}</AppText>
        <AppText variant="caption" color="secondary" style={{ marginBottom: 12 }}>
          {t('business.profileGalleryHint')}
        </AppText>
        <MediaGalleryEditor items={gallery} onChange={setGallery} upload={uploadBusinessChatMedia} />
      </Card>

      <Card style={{ marginBottom: theme.spacing.md }}>
        <TextInputField
          label={t('business.profileBusinessName')}
          value={name}
          onChangeText={setName}
          placeholder={t('business.profileBusinessNamePlaceholder')}
          style={styles.field}
        />
        <SelectField
          label={t('business.profileType')}
          options={KIND_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value }))}
          value={kind || undefined}
          onChange={setKind}
          placeholder={t('business.profileSelectType')}
          style={styles.field}
        />
        <TextInputField
          label={t('business.profileStreetAddress')}
          value={addressLine}
          onChangeText={setAddressLine}
          placeholder={t('business.profileStreetAddressPlaceholder')}
          style={styles.field}
        />
        <TextInputField
          label={t('business.profileCity')}
          value={city}
          onChangeText={setCity}
          placeholder={t('business.profileCityPlaceholder')}
          style={styles.field}
        />
        <Pressable
          onPress={() => setShowLocationPicker(true)}
          style={({ pressed }) => [
            styles.mapButton,
            {
              backgroundColor: latitude != null ? theme.colors.primarySoft : theme.colors.surface,
              borderColor: latitude != null ? theme.colors.primary : theme.colors.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Feather
            name={latitude != null ? 'check-circle' : 'map-pin'}
            size={18}
            color={theme.colors.primary}
          />
          <AppText variant="bodySm" style={{ flex: 1, fontWeight: '600', color: theme.colors.textPrimary }}>
            {latitude != null
              ? t('maps.locationSet', 'Map location set')
              : t('maps.setOnMap', 'Set location on map')}
          </AppText>
          <Feather name="chevron-right" size={18} color={theme.colors.textTertiary} />
        </Pressable>
        <TextInputField
          label={t('business.profilePhone')}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="+355 69 123 4567"
          style={styles.field}
        />
        <TextInputField
          label={t('business.profileEmail')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          placeholder="clinic@email.com"
          style={styles.field}
        />
        <TextInputField
          label={t('business.profileWebsite')}
          value={websiteUrl}
          onChangeText={setWebsiteUrl}
          keyboardType="url"
          autoCapitalize="none"
          placeholder="https://mypawsclinic.com"
          style={styles.field}
        />
        <TextAreaField
          label={t('business.profileDescription')}
          value={description}
          onChangeText={setDescription}
          placeholder={t('business.profileDescriptionPlaceholder')}
          style={styles.field}
        />
      </Card>

      {/* Delivery settings (stores only) */}
      {clinic?.sellsProducts ? (
        <Card style={{ marginBottom: 12 }}>
          <AppText variant="body" style={{ fontWeight: '700', marginBottom: 2 }}>{t('business.deliverySettingsTitle')}</AppText>
          <AppText variant="bodySm" color="secondary" style={{ marginBottom: 12 }}>{t('business.deliverySettingsHint')}</AppText>
          <TextInputField label={t('business.deliveryFeeLabel')} value={deliveryFee} onChangeText={setDeliveryFee} keyboardType="decimal-pad" placeholder="0" style={styles.field} />
          <TextInputField label={t('business.minOrderLabel')} value={minOrder} onChangeText={setMinOrder} keyboardType="decimal-pad" placeholder="0" style={styles.field} />
          <TextInputField label={t('business.deliveryEtaLabel')} value={deliveryEta} onChangeText={setDeliveryEta} keyboardType="number-pad" placeholder="30" style={styles.field} />
        </Card>
      ) : null}

      {/* Booking confirmation preference */}
      <Card style={{ marginBottom: 12 }}>
        <View style={styles.autoConfirmRow}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <AppText variant="body" style={{ fontWeight: '600' }}>
              {t('business.profileAutoConfirmTitle')}
            </AppText>
            <AppText variant="bodySm" color="secondary" style={{ marginTop: 2 }}>
              {autoConfirm
                ? t('business.profileAutoConfirmOnHint')
                : t('business.profileAutoConfirmOffHint')}
            </AppText>
          </View>
          <Switch
            value={autoConfirm}
            onValueChange={handleToggleAutoConfirm}
            trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
            thumbColor="#FFFFFF"
          />
        </View>
      </Card>

      <PrimaryButton
        label={t('business.profileSaveChanges')}
        fullWidth
        loading={savingProfile}
        onPress={handleSaveInfo}
      />
    </View>
  );

  const HoursTab = () => (
    <View style={{ paddingHorizontal: H_PAD, paddingBottom: 32 }}>
      {hours.map((s, idx) => (
        <Card key={s.day} style={{ marginBottom: 8, paddingVertical: 12, paddingHorizontal: 16 }}>
          <View style={styles.hourRow}>
            <AppText variant="body" style={styles.dayLabel}>{t(DAY_LABEL_KEYS[s.day])}</AppText>
            <Switch
              value={!s.isClosed}
              onValueChange={(v) => setHourField(idx, 'isClosed', !v)}
              trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
              thumbColor="#FFFFFF"
            />
            {s.isClosed ? (
              <AppText variant="bodySm" color="secondary" style={styles.closedLabel}>{t('business.profileClosed')}</AppText>
            ) : (
              <View style={styles.timeRow}>
                <TextInputField
                  value={s.opensAt}
                  onChangeText={(v) => setHourField(idx, 'opensAt', v)}
                  placeholder="09:00"
                  style={styles.timeInput}
                  keyboardType="numbers-and-punctuation"
                />
                <AppText variant="caption" color="secondary">-</AppText>
                <TextInputField
                  value={s.closesAt}
                  onChangeText={(v) => setHourField(idx, 'closesAt', v)}
                  placeholder="17:00"
                  style={styles.timeInput}
                  keyboardType="numbers-and-punctuation"
                />
              </View>
            )}
          </View>
        </Card>
      ))}
      <PrimaryButton
        label={t('business.profileSaveHours')}
        fullWidth
        loading={savingProfile}
        onPress={handleSaveHours}
        style={{ marginTop: 8 }}
      />
    </View>
  );

  const AppTab = () => (
    <View style={{ paddingHorizontal: H_PAD, paddingBottom: 32 }}>
      <Card>
        <AppText variant="body" style={{ marginBottom: 14 }}>{t('settings.appearance')}</AppText>
        <View style={styles.themeChipRow}>
          {THEME_OPTIONS.map((opt) => {
            const active = preference === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setPreference(opt.value)}
                style={[
                  styles.themeChip,
                  {
                    backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                    borderColor:     active ? theme.colors.primary : theme.colors.border,
                  },
                ]}
              >
                <AppText
                  variant="bodySm"
                  style={{
                    color: active ? theme.colors.textOnPrimary : theme.colors.textPrimary,
                    fontWeight: '600',
                  }}
                >
                  {t(opt.labelKey)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card padded={false} style={{ marginTop: theme.spacing.lg }}>
        <LanguageSelector variant="row" />
      </Card>

      <Card style={{ marginTop: theme.spacing.lg }}>
        <AppText variant="label" color="secondary" style={{ marginBottom: 12 }}>
          {t('settings.notifications').toUpperCase()}
        </AppText>
        <View style={styles.notifyRow}>
          <AppText variant="body" style={{ flex: 1 }}>{t('settings.notifyMessages')}</AppText>
          <Switch
            value={businessUser?.notifyMessages ?? true}
            onValueChange={(v) => setNotifyPrefs({ notifyMessages: v })}
            trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
            thumbColor="#ffffff"
          />
        </View>
        <View style={styles.notifyRow}>
          <AppText variant="body" style={{ flex: 1 }}>{t('settings.notifyBookings')}</AppText>
          <Switch
            value={businessUser?.notifyBookings ?? true}
            onValueChange={(v) => setNotifyPrefs({ notifyBookings: v })}
            trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
            thumbColor="#ffffff"
          />
        </View>
      </Card>
    </View>
  );

  const DangerZone = () => (
    <Card style={{ marginHorizontal: H_PAD, marginTop: theme.spacing.xl, marginBottom: theme.spacing.sm }}>
      <AppText variant="label" color="secondary" style={{ marginBottom: 12 }}>{t('business.profileBilling')}</AppText>
      <Pressable
        onPress={() => router.push('/business-earnings' as any)}
        style={({ pressed }) => [styles.dangerRow, pressed && { opacity: 0.7 }]}
      >
        <View style={[styles.menuIconBox, { borderRadius: theme.radii.md }]}>
          <Feather name="dollar-sign" size={18} color={theme.colors.primary} />
        </View>
        <AppText variant="body" style={{ flex: 1 }}>{t(storeMode ? 'business.salesTitle' : 'business.earningsTitle')}</AppText>
        <Feather name="chevron-right" size={16} color={theme.colors.textTertiary} />
      </Pressable>

      <AppText variant="label" color="secondary" style={{ marginBottom: 12, marginTop: 20 }}>{t('business.profileLegal')}</AppText>
      <Pressable
        onPress={() => router.push('/legal?doc=privacy' as any)}
        style={({ pressed }) => [styles.dangerRow, pressed && { opacity: 0.7 }]}
      >
        <View style={[styles.menuIconBox, { borderRadius: theme.radii.md }]}>
          <Feather name="shield" size={18} color={theme.colors.primary} />
        </View>
        <AppText variant="body" style={{ flex: 1 }}>{t('settings.privacy')}</AppText>
        <Feather name="chevron-right" size={16} color={theme.colors.textTertiary} />
      </Pressable>
      <Pressable
        onPress={() => router.push('/legal?doc=terms' as any)}
        style={({ pressed }) => [styles.dangerRow, { marginTop: 4 }, pressed && { opacity: 0.7 }]}
      >
        <View style={[styles.menuIconBox, { borderRadius: theme.radii.md }]}>
          <Feather name="file-text" size={18} color={theme.colors.primary} />
        </View>
        <AppText variant="body" style={{ flex: 1 }}>{t('settings.terms')}</AppText>
        <Feather name="chevron-right" size={16} color={theme.colors.textTertiary} />
      </Pressable>

      <AppText variant="label" color="secondary" style={{ marginBottom: 12, marginTop: 20 }}>{t('business.profileAccount')}</AppText>
      {businessUser && businessUser.emailVerified === false ? (
        <Pressable
          onPress={() => router.push('/business-verify-email' as any)}
          style={({ pressed }) => [styles.dangerRow, pressed && { opacity: 0.7 }]}
        >
          <View style={[styles.menuIconBox, { borderRadius: theme.radii.md }]}>
            <Feather name="alert-circle" size={18} color={theme.colors.warning} />
          </View>
          <AppText variant="body" style={{ flex: 1 }}>{t('settings.verifyEmail')}</AppText>
          <Feather name="chevron-right" size={16} color={theme.colors.textTertiary} />
        </Pressable>
      ) : null}
      <Pressable
        onPress={() => router.push('/business-change-password' as any)}
        style={({ pressed }) => [styles.dangerRow, { marginTop: 4 }, pressed && { opacity: 0.7 }]}
      >
        <View style={[styles.menuIconBox, { borderRadius: theme.radii.md }]}>
          <Feather name="lock" size={18} color={theme.colors.primary} />
        </View>
        <AppText variant="body" style={{ flex: 1 }}>{t('settings.changePassword')}</AppText>
        <Feather name="chevron-right" size={16} color={theme.colors.textTertiary} />
      </Pressable>
      <Pressable
        onPress={handleSignOut}
        style={({ pressed }) => [styles.dangerRow, { marginTop: 4 }, pressed && { opacity: 0.7 }]}
      >
        <View style={[styles.menuIconBox, { borderRadius: theme.radii.md }]}>
          <Feather name="log-out" size={18} color={theme.colors.danger} />
        </View>
        <AppText variant="body" style={{ flex: 1, color: theme.colors.danger }}>{t('settings.signOut')}</AppText>
        <Feather name="chevron-right" size={16} color={theme.colors.danger} />
      </Pressable>
    </Card>
  );

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <ScreenContainer padded={false} keyboardAvoiding>
      <BusinessHeader title={t('business.profileTitle')} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Peto Pro upsell ────────────────────────────────────────────── */}
        <Pressable
          onPress={() => router.push('/peto-pro' as never)}
          accessibilityRole="button"
          style={({ pressed }) => [
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
              marginHorizontal: H_PAD,
              marginBottom: theme.spacing.lg,
              padding: 16,
              borderRadius: 18,
              backgroundColor: theme.colors.primary,
            },
            pressed ? { opacity: 0.92 } : null,
          ]}
        >
          <Feather name="briefcase" size={22} color="#fff" />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <AppText variant="h4" style={{ color: '#fff' }}>{t('billing.getPlan', { name: 'Peto Pro' })}</AppText>
              {freeMode ? (
                <View style={{ backgroundColor: 'rgba(255,255,255,0.22)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>
                  <AppText variant="caption" style={{ color: '#fff', fontWeight: '700' }}>{t('billing.freeBadge')}</AppText>
                </View>
              ) : null}
            </View>
            <AppText variant="bodySm" style={{ color: 'rgba(255,255,255,0.85)', marginTop: 2 }}>
              {freeMode ? t('billing.freeUpsellSubtitle') : t('billing.proTagline')}
            </AppText>
          </View>
          <Feather name="chevron-right" size={18} color="rgba(255,255,255,0.9)" />
        </Pressable>

        {/* ── Clinic Hero Card ───────────────────────────────────────────── */}
        <Card style={{ marginHorizontal: H_PAD, marginBottom: theme.spacing.lg }}>
          <View style={styles.heroRow}>
            <Pressable
              onPress={handleChangePhoto}
              disabled={uploadingPhoto}
              accessibilityRole="button"
              accessibilityLabel={t('business.profileChangePhoto')}
              style={[styles.avatar, { backgroundColor: theme.colors.primarySoft }]}
            >
              {clinic.imageUrl ? (
                <Image source={{ uri: clinic.imageUrl }} style={styles.avatarImg} />
              ) : (
                <AppText variant="h2" color="brand">{clinicInitials(clinic.name)}</AppText>
              )}
              {uploadingPhoto ? (
                <View style={[styles.avatarOverlay, { borderRadius: 36 }]}>
                  <ActivityIndicator color="#fff" />
                </View>
              ) : (
                <View
                  style={[
                    styles.avatarBadge,
                    { backgroundColor: theme.colors.primary, borderColor: theme.colors.card },
                  ]}
                >
                  <Feather name="camera" size={12} color="#fff" />
                </View>
              )}
            </Pressable>

            <View style={styles.heroInfo}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                <AppText variant="h3">{clinic.name}</AppText>
                <Feather name="check-circle" size={16} color={theme.colors.primary} />
              </View>
              <AppText variant="bodySm" color="secondary" style={{ marginTop: 2 }}>
                {KIND_LABEL_KEY[clinic.kind] ? t(KIND_LABEL_KEY[clinic.kind]) : t('business.profileClinic')}
              </AppText>
              <View style={styles.ratingRow}>
                <Feather name="star" size={13} color={STAR_YELLOW} />
                <AppText variant="bodySm" style={{ marginLeft: 4 }}>{rating.toFixed(1)}</AppText>
                <AppText variant="caption" color="secondary" style={{ marginLeft: 4 }}>
                  · {t(clinic.reviewCount === 1 ? 'business.profileReviews_one' : 'business.profileReviews_other', { count: clinic.reviewCount })}
                </AppText>
              </View>
              {hoursLabel && (
                <View style={styles.openRow}>
                  <Badge tone={openNow ? 'success' : 'neutral'} label={openNow ? t('business.profileOpenToday') : t('business.profileClosed')} />
                  <AppText variant="caption" color="secondary">
                    {openNow ? t('business.profileClosesAt', { time: slot?.closesAt }) : t('business.profileOpensAt', { time: slot?.opensAt })}
                  </AppText>
                </View>
              )}
            </View>
          </View>
        </Card>

        {/* ── Stats Row ─────────────────────────────────────────────────── */}
        <View style={{ marginBottom: theme.spacing.lg }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: H_PAD, gap: 10, alignItems: 'flex-start' }}
          >
            {STATS.map((s) => (
              <BusinessStatCard
                key={s.label}
                icon={s.icon}
                color={s.toneColor}
                value={s.value}
                label={s.label}
                width={160}
              />
            ))}
          </ScrollView>
        </View>

        {/* ── Manage services & pricing (service businesses only) ───────── */}
        {!storeMode ? (
          <Card style={{ marginHorizontal: H_PAD, marginBottom: theme.spacing.lg }}>
            <Pressable
              onPress={() => router.push('/(business)/services' as never)}
              accessibilityRole="button"
              style={styles.manageRow}
            >
              <View style={[styles.menuIconBox, { borderRadius: theme.radii.md }]}>
                <Feather name="grid" size={18} color={theme.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="body" style={{ fontWeight: '600' }}>{t('business.manageServices')}</AppText>
                <AppText variant="bodySm" color="secondary">{t('business.manageServicesHint')}</AppText>
              </View>
              <Feather name="chevron-right" size={18} color={theme.colors.textTertiary} />
            </Pressable>
          </Card>
        ) : null}

        {/* ── Shop: products for sale (food, items, pets) ────────────────── */}
        <Card style={{ marginHorizontal: H_PAD, marginBottom: theme.spacing.lg }}>
          <Pressable
            onPress={() => router.push((lockedBehindPro ? '/peto-pro' : '/(business)/listings') as never)}
            accessibilityRole="button"
            style={styles.manageRow}
          >
            <View style={[styles.menuIconBox, { borderRadius: theme.radii.md }]}>
              <Feather name="shopping-bag" size={18} color={theme.colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="body" style={{ fontWeight: '600' }}>{t('business.manageShop')}</AppText>
              <AppText variant="bodySm" color="secondary">
                {lockedBehindPro ? t('business.manageShopProHint') : t('business.manageShopHint')}
              </AppText>
            </View>
            {lockedBehindPro ? (
              <Feather name="lock" size={16} color={theme.colors.textTertiary} />
            ) : (
              <Feather name="chevron-right" size={18} color={theme.colors.textTertiary} />
            )}
          </Pressable>
        </Card>

        {/* ── Tab navigation ────────────────────────────────────────────── */}
        <TopTabs
          tabs={PROFILE_TABS.map((tab) => ({ key: tab.key, label: t(tab.labelKey) }))}
          activeKey={activeTab}
          onTabPress={(k) => setActiveTab(k as ProfileTab)}
          style={{ marginHorizontal: H_PAD, marginBottom: theme.spacing.md }}
        />

        {activeTab === 'info'  && <InfoTab  />}
        {activeTab === 'hours' && <HoursTab />}
        {activeTab === 'app'   && <AppTab   />}

        <DangerZone />

        {/* Delete Account, same treatment as the user profile (centered red link) */}
        <Pressable onPress={handleDeleteAccount} accessibilityRole="button" style={styles.deleteLink}>
          <AppText variant="bodySm" align="center" style={{ color: theme.colors.danger }}>
            {t('settings.deleteAccount')}
          </AppText>
        </Pressable>

        {/* Decorative scene at the very bottom of the page */}
        <ProfileFooterScene />
      </ScrollView>

      <LocationPickerSheet
        visible={showLocationPicker}
        initial={latitude != null && longitude != null ? { latitude, longitude } : null}
        onClose={() => setShowLocationPicker(false)}
        onConfirm={handlePickLocation}
      />
    </ScreenContainer>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  mapButton:    { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 14 },
  heroRow:      { flexDirection: 'row', alignItems: 'flex-start', gap: 14, marginBottom: 4 },
  heroInfo:     { flex: 1 },
  avatar:       { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  avatarImg:    { width: 72, height: 72, borderRadius: 36 },
  avatarOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  avatarBadge: {
    position: 'absolute', bottom: -2, right: -2,
    width: 24, height: 24, borderRadius: 12, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  ratingRow:    { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  openRow:      { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  statCard:     { width: 150 },
  statRow:      { flexDirection: 'row', alignItems: 'center' },
  statIconBox:  { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  field:        { marginBottom: 12 },
  hourRow:      { flexDirection: 'row', alignItems: 'center', gap: 10 },
  autoConfirmRow: { flexDirection: 'row', alignItems: 'center' },
  dayLabel:     { width: 88, fontWeight: '600' },
  closedLabel:  { flex: 1, textAlign: 'right' },
  timeRow:      { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  timeInput:    { flex: 1 },
  themeChipRow: { flexDirection: 'row', gap: 10 },
  themeChip:    { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 10, borderWidth: 1 },
  menuIconBox:  { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  dangerRow:    { flexDirection: 'row', alignItems: 'center', gap: 12 },
  notifyRow:    { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  manageRow:    { flexDirection: 'row', alignItems: 'center', gap: 12 },
  deleteLink:   { paddingVertical: 8 },
});
