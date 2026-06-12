import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { useBusinessServices } from './hooks/useBusinessServices';
import { BusinessHeader } from './components/BusinessHeader';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { Badge } from '@/components/feedback/Badge';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useDialog } from '@/components/feedback/DialogProvider';
import { TextInputField } from '@/components/inputs/TextInputField';
import { SelectField } from '@/components/inputs/SelectField';
import { TextAreaField } from '@/components/inputs/TextAreaField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { MediaGalleryEditor } from '@/components/media/MediaGalleryEditor';
import { uploadBusinessChatMedia } from '@/lib/uploadChatMedia';
import type { Service, ServiceCategory, ClinicMedia } from '@/types';

const H_PAD      = 20;
const STAR_YELLOW = '#F59E0B';

type FeatherName = React.ComponentProps<typeof Feather>['name'];

const SERVICE_ICON: Record<string, FeatherName> = {
  consultation:    'activity',
  vaccination:     'shield',
  surgery:         'activity',
  dental:          'smile',
  'grooming-full': 'scissors',
  'grooming-bath': 'scissors',
  'nail-trim':     'scissors',
  other:           'list',
};

const CATEGORY_GROUP: Record<string, string> = {
  consultation:    'vet',
  vaccination:     'vet',
  surgery:         'vet',
  dental:          'dental',
  'grooming-full': 'grooming',
  'grooming-bath': 'grooming',
  'nail-trim':     'grooming',
  other:           'other',
};

const FILTER_CHIPS: Array<{ key: string; labelKey: string; icon: FeatherName }> = [
  { key: 'all',      labelKey: 'business.servicesFilterAll',      icon: 'list'     },
  { key: 'vet',      labelKey: 'business.servicesFilterVet',      icon: 'activity' },
  { key: 'grooming', labelKey: 'business.servicesFilterGrooming', icon: 'scissors' },
  { key: 'dental',   labelKey: 'business.servicesFilterDental',   icon: 'smile'    },
  { key: 'other',    labelKey: 'business.servicesFilterOther',    icon: 'list'     },
];

const CATEGORY_OPTIONS = [
  { labelKey: 'business.servicesCatConsultation', value: 'consultation' },
  { labelKey: 'business.servicesCatVaccination',  value: 'vaccination'  },
  { labelKey: 'business.servicesCatSurgery',      value: 'surgery'       },
  { labelKey: 'business.servicesCatDental',       value: 'dental'        },
  { labelKey: 'business.servicesCatFullGrooming', value: 'grooming-full' },
  { labelKey: 'business.servicesCatBath',         value: 'grooming-bath' },
  { labelKey: 'business.servicesCatNailTrim',     value: 'nail-trim'     },
  { labelKey: 'business.servicesCatOther',        value: 'other'         },
];

const CURRENCY_OPTIONS = [
  { label: 'ALL', value: 'ALL' },
  { label: 'EUR', value: 'EUR' },
  { label: 'USD', value: 'USD' },
];

interface ServiceForm {
  name: string;
  category: string;
  durationMin: string;
  priceCents: string;
  currency: string;
  description: string;
}

const EMPTY_FORM: ServiceForm = {
  name: '', category: '', durationMin: '', priceCents: '', currency: 'ALL', description: '',
};

interface Errors {
  name?: string; category?: string; durationMin?: string; priceCents?: string;
}

export const BusinessServicesScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const dialog = useDialog();
  const { services, isLoading, createService, updateService, deleteService, isCreating, isUpdating } = useBusinessServices();
  const isMutating = isCreating || isUpdating;

  const [modalVisible, setModalVisible] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [form, setFormState] = useState<ServiceForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Errors>({});
  const [media, setMedia] = useState<ClinicMedia[]>([]);

  const openAdd = () => {
    setEditingService(null);
    setFormState(EMPTY_FORM);
    setMedia([]);
    setErrors({});
    setModalVisible(true);
  };

  const openEdit = (svc: Service) => {
    setEditingService(svc);
    setFormState({
      name:        svc.name,
      category:    svc.category,
      durationMin: String(svc.durationMin),
      priceCents:  String(Math.round(svc.priceCents / 100)),
      currency:    svc.currency ?? 'ALL',
      description: svc.description ?? '',
    });
    setMedia(svc.media ?? []);
    setErrors({});
    setModalVisible(true);
  };

  const setField = (k: keyof ServiceForm, v: string) => {
    setFormState((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: undefined }));
  };

  const validate = (): boolean => {
    const e: Errors = {};
    if (!form.name.trim()) e.name = t('business.servicesErrName');
    if (!form.category) e.category = t('business.servicesErrCategory');
    const dur = parseInt(form.durationMin, 10);
    if (!form.durationMin || isNaN(dur) || dur <= 0) e.durationMin = t('business.servicesErrDuration');
    const price = parseFloat(form.priceCents);
    if (!form.priceCents || isNaN(price) || price < 0) e.priceCents = t('business.servicesErrPrice');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    const payload = {
      name:        form.name.trim(),
      category:    form.category as ServiceCategory,
      durationMin: parseInt(form.durationMin, 10),
      priceCents:  Math.round(parseFloat(form.priceCents) * 100),
      currency:    form.currency as 'ALL' | 'EUR' | 'USD',
      description: form.description.trim() || undefined,
      media,
    };
    if (editingService) {
      updateService({ id: editingService.id, ...payload }, {
        onSuccess: () => setModalVisible(false),
      });
    } else {
      createService(payload, {
        onSuccess: () => setModalVisible(false),
      });
    }
  };

  const handleDelete = async (svc: Service) => {
    if (await dialog.confirm({
      title: t('business.servicesDeleteTitle'),
      message: t('business.servicesDeleteMessage', { name: svc.name }),
      confirmLabel: t('common.delete'),
      tone: 'danger',
    })) {
      deleteService(svc.id);
    }
  };

  // ── Derived stats ────────────────────────────────────────────────────────
  const avgPrice = services.length
    ? services.reduce((s, svc) => s + svc.priceCents, 0) / services.length / 100
    : 0;

  const totalMinutes = services.reduce((s, svc) => s + svc.durationMin, 0);
  const capacityLabel = totalMinutes >= 60
    ? `${Math.floor(totalMinutes / 60)}h${totalMinutes % 60 > 0 ? ` ${totalMinutes % 60}m` : ''}`
    : `${totalMinutes}m`;

  const groupCounts = services.reduce<Record<string, number>>((acc, svc) => {
    const g = CATEGORY_GROUP[svc.category] ?? 'other';
    acc[g] = (acc[g] ?? 0) + 1;
    return acc;
  }, {});
  const topGroup = Object.entries(groupCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '-';
  const topGroupLabel = topGroup === '-' ? '-' : topGroup.charAt(0).toUpperCase() + topGroup.slice(1);

  const STATS: Array<{ icon: FeatherName; toneColor: string; value: string; label: string }> = [
    { icon: 'list',         toneColor: theme.colors.primary, value: `${services.length}`,         label: t('business.servicesStatServices')    },
    { icon: 'dollar-sign',  toneColor: theme.colors.success, value: t('business.servicesAvgValue', { value: avgPrice.toFixed(0) }), label: t('business.servicesStatAvgPrice') },
    { icon: 'clock',        toneColor: theme.colors.primary, value: capacityLabel || '0m',        label: t('business.servicesStatCapacity')    },
    { icon: 'star',         toneColor: STAR_YELLOW,          value: topGroupLabel,                 label: t('business.servicesStatTopCategory') },
  ];

  // ── Category filter ──────────────────────────────────────────────────────
  const [activeFilter, setActiveFilter] = useState('all');

  const filtered = services.filter(
    (svc) => activeFilter === 'all' || CATEGORY_GROUP[svc.category] === activeFilter,
  );

  if (isLoading) return <LoadingState />;

  return (
    <ScreenContainer padded={false}>
      <BusinessHeader
        title={t('business.servicesTitle')}
        rightIcon={<Feather name="plus" size={20} color={theme.colors.textSecondary} />}
        onRightPress={openAdd}
      />

      <View style={{ flex: 1 }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 100 }}
        >
          {/* ── Stats Row ──────────────────────────────────────────────── */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: H_PAD,
              gap: 10,
              paddingBottom: 4,
              marginBottom: theme.spacing.lg,
            }}
          >
            {STATS.map((s) => (
              <Card key={s.label} style={styles.statCard}>
                <View style={styles.statIconBox}>
                  <Feather name={s.icon} size={16} color={s.toneColor} />
                </View>
                <AppText variant="h3" style={{ color: s.toneColor, marginTop: 8 }}>{s.value}</AppText>
                <AppText variant="caption" color="secondary">{s.label}</AppText>
              </Card>
            ))}
          </ScrollView>

          {/* ── Category filter chips ─────────────────────────────────── */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: H_PAD,
              gap: 8,
              marginBottom: theme.spacing.lg,
            }}
          >
            {FILTER_CHIPS.map((chip) => {
              const isActive = activeFilter === chip.key;
              return (
                <Pressable
                  key={chip.key}
                  onPress={() => setActiveFilter(chip.key)}
                  style={[
                    styles.chip,
                    isActive
                      ? { backgroundColor: theme.colors.primary }
                      : { borderWidth: 1, borderColor: theme.colors.border },
                  ]}
                >
                  <Feather
                    name={chip.icon}
                    size={12}
                    color={isActive ? 'white' : theme.colors.textSecondary}
                  />
                  <AppText
                    variant="caption"
                    style={{ color: isActive ? 'white' : theme.colors.textSecondary, marginLeft: 5 }}
                  >
                    {t(chip.labelKey)}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* ── Service list ──────────────────────────────────────────── */}
          {services.length === 0 ? (
            <EmptyState
              title={t('business.servicesEmptyTitle')}
              description={t('business.servicesEmptyDescription')}
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              title={t('business.servicesEmptyCategoryTitle')}
              description={t('business.servicesEmptyCategoryDescription')}
            />
          ) : (
            <View style={{ paddingHorizontal: H_PAD, gap: 10 }}>
              {filtered.map((svc) => (
                <Card key={svc.id} onPress={() => openEdit(svc)} padded={false}>
                  <View style={styles.cardRow}>
                    {/* Avatar (category icon) */}
                    <View style={[styles.avatar, { backgroundColor: theme.colors.primarySoft }]}>
                      <Feather
                        name={SERVICE_ICON[svc.category] ?? 'list'}
                        size={20}
                        color={theme.colors.primary}
                      />
                    </View>

                    {/* Info */}
                    <View style={styles.infoCol}>
                      <AppText variant="h4">{svc.name}</AppText>
                      <AppText variant="caption" color="secondary" style={{ textTransform: 'capitalize' }}>
                        {svc.category.replace(/-/g, ' ')} · {svc.durationMin} min
                      </AppText>
                      {svc.description ? (
                        <AppText variant="caption" color="secondary" numberOfLines={1}>
                          {svc.description}
                        </AppText>
                      ) : null}
                    </View>

                    {/* Price + actions */}
                    <View style={styles.rightCol}>
                      <Badge label={`${svc.currency} ${(svc.priceCents / 100).toFixed(0)}`} tone="success" />
                      <View style={styles.actionBtns}>
                        <Pressable onPress={() => openEdit(svc)} style={[styles.actionBtn, { borderColor: theme.colors.border }]} hitSlop={6}>
                          <Feather name="edit-2" size={13} color={theme.colors.primary} />
                        </Pressable>
                        <Pressable onPress={() => handleDelete(svc)} style={[styles.actionBtn, { borderColor: theme.colors.border }]} hitSlop={6}>
                          <Feather name="trash-2" size={13} color={theme.colors.danger} />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                </Card>
              ))}
            </View>
          )}
        </ScrollView>

        {/* ── FAB pill ─────────────────────────────────────────────────── */}
        <View pointerEvents="box-none" style={styles.fabWrapper}>
          <Pressable
            onPress={openAdd}
            style={[styles.fabPill, { backgroundColor: theme.colors.primary }]}
          >
            <Feather name="plus" size={18} color="white" />
            <AppText variant="body" style={{ color: 'white', marginLeft: 8, fontWeight: '600' }}>
              {t('business.servicesAddService')}
            </AppText>
          </Pressable>
        </View>
      </View>

      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <ScreenContainer padded={false} keyboardAvoiding>
          <View style={[styles.modalHeader, { borderBottomColor: theme.colors.border }]}>
            <AppText variant="h3">{editingService ? t('business.servicesEditTitle') : t('business.servicesAddTitle')}</AppText>
            <Pressable onPress={() => setModalVisible(false)}>
              <Feather name="x" size={22} color={theme.colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={{ padding: theme.spacing.lg, gap: 12 }}
            keyboardShouldPersistTaps="handled"
          >
            <TextInputField label={t('business.servicesFieldName')} placeholder={t('business.servicesFieldNamePlaceholder')} value={form.name} onChangeText={(v) => setField('name', v)} error={errors.name} />
            <SelectField label={t('business.servicesFieldCategory')} options={CATEGORY_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value }))} value={form.category || undefined} onChange={(v) => setField('category', v)} error={errors.category} />
            <TextInputField label={t('business.servicesFieldDuration')} placeholder="30" keyboardType="numeric" value={form.durationMin} onChangeText={(v) => setField('durationMin', v)} error={errors.durationMin} />
            <TextInputField label={t('business.servicesFieldPrice')} placeholder="1500" keyboardType="decimal-pad" value={form.priceCents} onChangeText={(v) => setField('priceCents', v)} error={errors.priceCents} />
            <SelectField label={t('business.servicesFieldCurrency')} options={CURRENCY_OPTIONS} value={form.currency} onChange={(v) => setField('currency', v)} />
            <TextAreaField label={t('business.servicesFieldDescription')} placeholder={t('business.servicesFieldDescriptionPlaceholder')} value={form.description} onChangeText={(v) => setField('description', v)} />

            <View>
              <AppText variant="label" style={{ marginBottom: 6 }}>{t('business.servicesPhotosVideos')}</AppText>
              <MediaGalleryEditor items={media} onChange={setMedia} upload={uploadBusinessChatMedia} />
            </View>

            <View style={{ gap: 10, marginTop: 8 }}>
              <PrimaryButton label={editingService ? t('business.servicesSaveChanges') : t('business.servicesAddService')} fullWidth loading={isMutating} onPress={handleSubmit} />
              <SecondaryButton label={t('common.cancel')} fullWidth onPress={() => setModalVisible(false)} />
            </View>
          </ScrollView>
        </ScreenContainer>
      </Modal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  // Stats row
  statCard:    { width: 110, paddingVertical: 14, paddingHorizontal: 12 },
  statIconBox: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  // Filter chips
  chip: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
  },
  // Service cards (shared list-card layout, matching Customers / Pets)
  cardRow:    { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14 },
  avatar:     { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  infoCol:    { flex: 1, gap: 3 },
  rightCol:   { alignItems: 'flex-end', gap: 6 },
  actionBtns: { flexDirection: 'row', gap: 4 },
  actionBtn:  { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  // FAB pill
  fabWrapper: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    alignItems: 'center', paddingBottom: 24,
  },
  fabPill: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 24, paddingVertical: 14,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2, shadowRadius: 8, elevation: 8,
  },
  // Modal
  modalRoot:   { flex: 1 },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', padding: 16, borderBottomWidth: 1,
  },
});
