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
import { BusinessStatCard } from './components/BusinessStatCard';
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
import type { Service, ClinicMedia } from '@/types';

const H_PAD      = 20;
const STAR_YELLOW = '#F59E0B';

type FeatherName = React.ComponentProps<typeof Feather>['name'];

// Nicer icons for common category names; anything else falls back to 'tag'.
const SERVICE_ICON: Record<string, FeatherName> = {
  consultation:    'activity',
  vaccination:     'shield',
  surgery:         'activity',
  dental:          'smile',
  'grooming-full': 'scissors',
  'grooming-bath': 'scissors',
  'nail-trim':     'scissors',
  grooming:        'scissors',
  other:           'list',
};
const iconForCategory = (cat: string): FeatherName => SERVICE_ICON[cat.toLowerCase()] ?? 'tag';

const UNCATEGORIZED = '__uncat__';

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
  const [newCategory, setNewCategory] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);

  // Categories aren't a fixed list - they emerge from the services. These are the
  // distinct ones this business already uses, offered as choices in the form.
  const existingCategories = React.useMemo(
    () => [...new Set(services.map((s) => s.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [services],
  );

  const openAdd = () => {
    setEditingService(null);
    setFormState(EMPTY_FORM);
    setMedia([]);
    setErrors({});
    setNewCategory('');
    setAddingCategory(false);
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
    setNewCategory('');
    setAddingCategory(false);
    setModalVisible(true);
  };

  const setField = (k: keyof ServiceForm, v: string) => {
    setFormState((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: undefined }));
  };

  const validate = (): boolean => {
    const e: Errors = {};
    if (!form.name.trim()) e.name = t('business.servicesErrName');
    // Category is optional now - a service can be uncategorized.
    const dur = parseInt(form.durationMin, 10);
    if (!form.durationMin || isNaN(dur) || dur <= 0) e.durationMin = t('business.servicesErrDuration');
    const price = parseFloat(form.priceCents);
    if (!form.priceCents || isNaN(price) || price < 0) e.priceCents = t('business.servicesErrPrice');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  /** Commit the typed "new category" so the service we're saving lands in it. */
  const commitNewCategory = () => {
    const c = newCategory.trim();
    if (c) setField('category', c);
    setNewCategory('');
    setAddingCategory(false);
  };

  const handleSubmit = () => {
    if (!validate()) return;
    // A pending typed-but-not-confirmed new category still counts.
    const category = (addingCategory && newCategory.trim()) ? newCategory.trim() : form.category.trim();
    const payload = {
      name:        form.name.trim(),
      category,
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

  // Most common (business-defined) category, by service count.
  const catCounts = services.reduce<Record<string, number>>((acc, svc) => {
    if (svc.category) acc[svc.category] = (acc[svc.category] ?? 0) + 1;
    return acc;
  }, {});
  const topCategory = Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '-';

  const STATS: Array<{ icon: FeatherName; toneColor: string; value: string; label: string }> = [
    { icon: 'list',         toneColor: theme.colors.primary, value: `${services.length}`,         label: t('business.servicesStatServices')    },
    { icon: 'dollar-sign',  toneColor: theme.colors.success, value: t('business.servicesAvgValue', { value: avgPrice.toFixed(0) }), label: t('business.servicesStatAvgPrice') },
    { icon: 'clock',        toneColor: theme.colors.primary, value: capacityLabel || '0m',        label: t('business.servicesStatCapacity')    },
    { icon: 'tag',          toneColor: STAR_YELLOW,          value: topCategory,                   label: t('business.servicesStatTopCategory') },
  ];

  // ── Category filter (emergent: All + each used category + Uncategorized) ───
  const [activeFilter, setActiveFilter] = useState('all');
  const hasUncategorized = services.some((s) => !s.category);

  const filtered = services.filter((svc) => {
    if (activeFilter === 'all') return true;
    if (activeFilter === UNCATEGORIZED) return !svc.category;
    return svc.category === activeFilter;
  });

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

          {/* ── Category filter chips (emergent from the services) ─────── */}
          {existingCategories.length > 0 || hasUncategorized ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: H_PAD,
                gap: 8,
                marginBottom: theme.spacing.lg,
              }}
            >
              {[
                { key: 'all', label: t('business.servicesFilterAll'), icon: 'list' as FeatherName },
                ...existingCategories.map((c) => ({ key: c, label: c, icon: iconForCategory(c) })),
                ...(hasUncategorized ? [{ key: UNCATEGORIZED, label: t('business.servicesUncategorized'), icon: 'tag' as FeatherName }] : []),
              ].map((chip) => {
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
                    <Feather name={chip.icon} size={12} color={isActive ? 'white' : theme.colors.textSecondary} />
                    <AppText
                      variant="caption"
                      style={{ color: isActive ? 'white' : theme.colors.textSecondary, marginLeft: 5, textTransform: 'capitalize' }}
                    >
                      {chip.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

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
                        name={iconForCategory(svc.category)}
                        size={20}
                        color={theme.colors.primary}
                      />
                    </View>

                    {/* Info */}
                    <View style={styles.infoCol}>
                      <AppText variant="h4">{svc.name}</AppText>
                      <AppText variant="caption" color="secondary" style={{ textTransform: 'capitalize' }}>
                        {svc.category ? `${svc.category.replace(/-/g, ' ')} · ` : ''}{svc.durationMin} min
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
                        <Pressable onPress={() => openEdit(svc)} accessibilityRole="button" accessibilityLabel={t('business.editServiceA11y', { name: svc.name })} style={[styles.actionBtn, { borderColor: theme.colors.border }]} hitSlop={6}>
                          <Feather name="edit-2" size={13} color={theme.colors.primary} />
                        </Pressable>
                        <Pressable onPress={() => handleDelete(svc)} accessibilityRole="button" accessibilityLabel={t('business.deleteServiceA11y', { name: svc.name })} style={[styles.actionBtn, { borderColor: theme.colors.border }]} hitSlop={6}>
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

            {/* Category: pick one of yours, leave it out, or create a new one. */}
            <View>
              <AppText variant="label" style={{ marginBottom: 6 }}>{t('business.servicesFieldCategory')}</AppText>
              <View style={styles.catWrap}>
                {[
                  { key: '', label: t('business.servicesNoCategory') },
                  ...[...new Set([...existingCategories, form.category].filter(Boolean))].map((c) => ({ key: c, label: c })),
                ].map((opt) => {
                  const active = form.category === opt.key && !(addingCategory && newCategory.trim());
                  return (
                    <Pressable
                      key={opt.key || 'none'}
                      onPress={() => { setField('category', opt.key); setAddingCategory(false); setNewCategory(''); }}
                      style={[
                        styles.catChip,
                        active
                          ? { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }
                          : { borderColor: theme.colors.border },
                      ]}
                    >
                      <AppText variant="caption" style={{ color: active ? 'white' : theme.colors.textSecondary, textTransform: 'capitalize' }}>
                        {opt.label}
                      </AppText>
                    </Pressable>
                  );
                })}
                {!addingCategory ? (
                  <Pressable onPress={() => setAddingCategory(true)} style={[styles.catChip, { borderColor: theme.colors.primary }]}>
                    <Feather name="plus" size={12} color={theme.colors.primary} />
                    <AppText variant="caption" style={{ color: theme.colors.primary, marginLeft: 4 }}>{t('business.servicesNewCategory')}</AppText>
                  </Pressable>
                ) : null}
              </View>
              {addingCategory ? (
                <View style={styles.newCatRow}>
                  <View style={{ flex: 1 }}>
                    <TextInputField
                      placeholder={t('business.servicesNewCategoryPlaceholder')}
                      value={newCategory}
                      onChangeText={setNewCategory}
                      autoFocus
                      onSubmitEditing={commitNewCategory}
                    />
                  </View>
                  <Pressable
                    onPress={commitNewCategory}
                    style={[styles.catAddBtn, { backgroundColor: theme.colors.primary, opacity: newCategory.trim() ? 1 : 0.5 }]}
                    disabled={!newCategory.trim()}
                  >
                    <AppText variant="caption" style={{ color: 'white', fontWeight: '700' }}>{t('business.servicesCategoryAdd')}</AppText>
                  </Pressable>
                </View>
              ) : null}
            </View>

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
  // Filter chips
  chip: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
  },
  // Category picker (in the service form)
  catWrap:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip:   { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  newCatRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  catAddBtn: { paddingHorizontal: 16, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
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
