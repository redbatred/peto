import React, { useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Feather } from '@expo/vector-icons';
import { BowlFoodIcon, PackageIcon, PawPrintIcon, type IconProps } from 'phosphor-react-native';

import { useTheme } from '@/theme';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import { useBusinessListings } from './hooks/useBusinessListings';
import { BusinessHeader } from './components/BusinessHeader';
import { BusinessStatCard } from './components/BusinessStatCard';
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
import type { Listing, ListingType, ListingAttribute, ClinicMedia } from '@/types';

const H_PAD = 20;
type FeatherName = React.ComponentProps<typeof Feather>['name'];
type Phicon = React.FC<IconProps>;

const TYPE_ORDER: ListingType[] = ['food', 'item', 'pet'];
const TYPE_META: Record<ListingType, { Icon: Phicon; labelKey: string }> = {
  food: { Icon: BowlFoodIcon, labelKey: 'business.listingsTypeFood' },
  item: { Icon: PackageIcon,  labelKey: 'business.listingsTypeItem' },
  pet:  { Icon: PawPrintIcon, labelKey: 'business.listingsTypePet'  },
};

const CURRENCY_OPTIONS = [
  { label: 'ALL', value: 'ALL' },
  { label: 'EUR', value: 'EUR' },
  { label: 'USD', value: 'USD' },
];

interface ListingForm {
  name: string;
  type: ListingType;
  category: string;
  priceCents: string;
  currency: string;
  description: string;
  available: boolean;
  stock: string;
}

const EMPTY_FORM: ListingForm = {
  name: '', type: 'item', category: '', priceCents: '', currency: 'ALL',
  description: '', available: true, stock: '',
};

interface Errors { name?: string; priceCents?: string }

export const BusinessListingsScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const dialog = useDialog();
  const { listings, isLoading, createListing, updateListing, deleteListing, isCreating, isUpdating } = useBusinessListings();
  // Restrict to what this store chose to sell at sign-up (fallback: all).
  const storeProductTypes = useBusinessAuthStore((s) => s.clinic?.productTypes) as ListingType[] | undefined;
  const allowedTypes: ListingType[] = storeProductTypes && storeProductTypes.length ? storeProductTypes : TYPE_ORDER;
  const isMutating = isCreating || isUpdating;

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Listing | null>(null);
  const [form, setFormState] = useState<ListingForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Errors>({});
  const [media, setMedia] = useState<ClinicMedia[]>([]);
  const [attributes, setAttributes] = useState<ListingAttribute[]>([]);
  const [newCategory, setNewCategory] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [activeFilter, setActiveFilter] = useState<ListingType | 'all'>('all');

  const existingCategories = useMemo(
    () => [...new Set(listings.map((l) => l.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [listings],
  );

  const openAdd = () => {
    setEditing(null);
    setFormState({ ...EMPTY_FORM, type: allowedTypes[0] });
    setMedia([]); setAttributes([]); setErrors({});
    setNewCategory(''); setAddingCategory(false);
    setModalVisible(true);
  };

  const openEdit = (l: Listing) => {
    setEditing(l);
    setFormState({
      name: l.name, type: l.type, category: l.category,
      priceCents: String(Math.round(l.priceCents / 100)),
      currency: l.currency ?? 'ALL', description: l.description ?? '',
      available: l.available, stock: l.stock != null ? String(l.stock) : '',
    });
    setMedia(l.media ?? []);
    setAttributes(l.attributes ?? []);
    setErrors({}); setNewCategory(''); setAddingCategory(false);
    setModalVisible(true);
  };

  const setField = <K extends keyof ListingForm>(k: K, v: ListingForm[K]) => {
    setFormState((p) => ({ ...p, [k]: v }));
    if (k === 'name' || k === 'priceCents') setErrors((p) => ({ ...p, [k]: undefined }));
  };

  const commitNewCategory = () => {
    const c = newCategory.trim();
    if (c) setField('category', c);
    setNewCategory(''); setAddingCategory(false);
  };

  const setAttr = (i: number, key: keyof ListingAttribute, v: string) =>
    setAttributes((p) => p.map((a, idx) => (idx === i ? { ...a, [key]: v } : a)));
  const addAttr = () => setAttributes((p) => [...p, { label: '', value: '' }]);
  const removeAttr = (i: number) => setAttributes((p) => p.filter((_, idx) => idx !== i));

  const validate = (): boolean => {
    const e: Errors = {};
    if (!form.name.trim()) e.name = t('business.listingsErrName');
    const price = parseFloat(form.priceCents);
    if (!form.priceCents || isNaN(price) || price < 0) e.priceCents = t('business.listingsErrPrice');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    const category = (addingCategory && newCategory.trim()) ? newCategory.trim() : form.category.trim();
    const stockNum = form.stock.trim() ? parseInt(form.stock, 10) : null;
    const payload = {
      name: form.name.trim(),
      type: form.type,
      category,
      priceCents: Math.round(parseFloat(form.priceCents) * 100),
      currency: form.currency as 'ALL' | 'EUR' | 'USD',
      description: form.description.trim() || undefined,
      available: form.available,
      stock: stockNum != null && !isNaN(stockNum) ? stockNum : null,
      media,
      attributes: attributes.map((a) => ({ label: a.label.trim(), value: a.value.trim() })).filter((a) => a.label && a.value),
    };
    const opts = { onSuccess: () => setModalVisible(false) };
    if (editing) updateListing({ id: editing.id, ...payload }, opts);
    else createListing(payload, opts);
  };

  const handleDelete = async (l: Listing) => {
    if (await dialog.confirm({
      title: t('business.listingsDeleteTitle'),
      message: t('business.listingsDeleteMessage', { name: l.name }),
      confirmLabel: t('common.delete'),
      tone: 'danger',
    })) deleteListing(l.id);
  };

  // ── Stats ──────────────────────────────────────────────────────────────────
  const availableCount = listings.filter((l) => l.available).length;
  const avgPrice = listings.length ? listings.reduce((s, l) => s + l.priceCents, 0) / listings.length / 100 : 0;
  const STATS: Array<{ icon: FeatherName; color: string; value: string; label: string }> = [
    { icon: 'shopping-bag', color: theme.colors.primary, value: `${listings.length}`,  label: t('business.listingsStatProducts')  },
    { icon: 'check-circle', color: theme.colors.success, value: `${availableCount}`,    label: t('business.listingsStatAvailable') },
    { icon: 'dollar-sign',  color: theme.colors.primary, value: `~${avgPrice.toFixed(0)}`, label: t('business.listingsStatAvgPrice')   },
  ];

  const filtered = listings.filter((l) => activeFilter === 'all' || l.type === activeFilter);

  if (isLoading) return <LoadingState />;

  return (
    <ScreenContainer padded={false}>
      <BusinessHeader
        title={t('business.listingsTitle')}
        rightIcon={<Feather name="plus" size={20} color={theme.colors.textSecondary} />}
        onRightPress={openAdd}
      />

      <View style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
          {/* Stats */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: H_PAD, gap: 10, paddingBottom: 4, marginBottom: theme.spacing.lg }}
          >
            {STATS.map((s) => (
              <BusinessStatCard key={s.label} icon={s.icon} color={s.color} value={s.value} label={s.label} width={160} />
            ))}
          </ScrollView>

          {/* Type filter (only when the store sells more than one type) */}
          {listings.length > 0 && allowedTypes.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: H_PAD, gap: 8, marginBottom: theme.spacing.lg }}
            >
              {([{ key: 'all' as const, label: t('business.listingsFilterAll') },
                 ...allowedTypes.map((ty) => ({ key: ty, label: t(TYPE_META[ty].labelKey) }))]).map((chip) => {
                const isActive = activeFilter === chip.key;
                return (
                  <Pressable
                    key={chip.key}
                    onPress={() => setActiveFilter(chip.key)}
                    style={[styles.chip, isActive ? { backgroundColor: theme.colors.primary } : { borderWidth: 1, borderColor: theme.colors.border }]}
                  >
                    <AppText variant="caption" style={{ color: isActive ? 'white' : theme.colors.textSecondary }}>
                      {chip.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {/* List */}
          {listings.length === 0 ? (
            <EmptyState title={t('business.listingsEmptyTitle')} description={t('business.listingsEmptyDescription')} />
          ) : filtered.length === 0 ? (
            <EmptyState title={t('business.listingsEmptyFilterTitle')} description={t('business.listingsEmptyFilterDescription')} />
          ) : (
            <View style={{ paddingHorizontal: H_PAD, gap: 10 }}>
              {filtered.map((l) => {
                const TypeIcon = TYPE_META[l.type].Icon;
                const thumb = l.media?.[0]?.url;
                return (
                  <Card key={l.id} onPress={() => openEdit(l)} padded={false}>
                    <View style={[styles.cardRow, !l.available && { opacity: 0.6 }]}>
                      {/* Product photo, or a plain type icon when there's none */}
                      {thumb ? (
                        <Image source={{ uri: thumb }} style={styles.thumb} />
                      ) : (
                        <View style={styles.thumbPlaceholder}>
                          <TypeIcon size={26} color={theme.colors.textTertiary} weight="duotone" />
                        </View>
                      )}

                      <View style={styles.infoCol}>
                        <AppText variant="h4" numberOfLines={1}>{l.name}</AppText>
                        <AppText variant="caption" color="secondary" numberOfLines={1} style={{ textTransform: 'capitalize' }}>
                          {t(TYPE_META[l.type].labelKey)}{l.category ? ` · ${l.category}` : ''}
                        </AppText>
                        {!l.available ? (
                          <AppText variant="caption" style={{ color: theme.colors.danger }}>{t('business.listingsSoldOut')}</AppText>
                        ) : l.stock != null ? (
                          <AppText variant="caption" color="tertiary">{t('business.listingsInStock', { count: l.stock })}</AppText>
                        ) : null}
                      </View>

                      <View style={styles.rightCol}>
                        <Badge label={`${l.currency} ${(l.priceCents / 100).toFixed(0)}`} tone="success" />
                        <View style={styles.actionBtns}>
                          <Pressable onPress={() => openEdit(l)} accessibilityRole="button" accessibilityLabel={t('business.listingsEditA11y', { name: l.name })} style={[styles.actionBtn, { borderColor: theme.colors.border }]} hitSlop={6}>
                            <Feather name="edit-2" size={13} color={theme.colors.primary} />
                          </Pressable>
                          <Pressable onPress={() => handleDelete(l)} accessibilityRole="button" accessibilityLabel={t('business.listingsDeleteA11y', { name: l.name })} style={[styles.actionBtn, { borderColor: theme.colors.border }]} hitSlop={6}>
                            <Feather name="trash-2" size={13} color={theme.colors.danger} />
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  </Card>
                );
              })}
            </View>
          )}
        </ScrollView>

        {/* FAB pill */}
        <View pointerEvents="box-none" style={styles.fabWrapper}>
          <Pressable onPress={openAdd} style={[styles.fabPill, { backgroundColor: theme.colors.primary }]}>
            <Feather name="plus" size={18} color="white" />
            <AppText variant="body" style={{ color: 'white', marginLeft: 8, fontWeight: '600' }}>
              {t('business.listingsAddButton')}
            </AppText>
          </Pressable>
        </View>
      </View>

      {/* Create / edit */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalVisible(false)}>
        <ScreenContainer padded={false} keyboardAvoiding>
          <View style={[styles.modalHeader, { borderBottomColor: theme.colors.border }]}>
            <AppText variant="h3">{editing ? t('business.listingsEditTitle') : t('business.listingsAddTitle')}</AppText>
            <Pressable onPress={() => setModalVisible(false)}>
              <Feather name="x" size={22} color={theme.colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, gap: 14 }} keyboardShouldPersistTaps="handled">
            {/* Photos first — products sell on their picture */}
            <View>
              <AppText variant="label" style={{ marginBottom: 6 }}>{t('business.listingsPhotos')}</AppText>
              <MediaGalleryEditor items={media} onChange={setMedia} upload={uploadBusinessChatMedia} />
            </View>

            <TextInputField label={t('business.listingsFieldName')} placeholder={t('business.listingsFieldNamePlaceholder')} value={form.name} onChangeText={(v) => setField('name', v)} error={errors.name} />

            {/* Type selector (only when the store sells more than one type) */}
            {allowedTypes.length > 1 ? (
            <View>
              <AppText variant="label" style={{ marginBottom: 6 }}>{t('business.listingsFieldType')}</AppText>
              <View style={styles.typeRow}>
                {[...new Set([...allowedTypes, form.type])].map((ty) => {
                  const active = form.type === ty;
                  const Icon = TYPE_META[ty].Icon;
                  return (
                    <Pressable
                      key={ty}
                      onPress={() => setField('type', ty)}
                      style={[
                        styles.typeTile,
                        active
                          ? { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft }
                          : { borderColor: theme.colors.border },
                      ]}
                    >
                      <Icon size={26} color={active ? theme.colors.primary : theme.colors.textSecondary} weight={active ? 'fill' : 'regular'} />
                      <AppText variant="caption" style={{ marginTop: 6, color: active ? theme.colors.primary : theme.colors.textSecondary, fontWeight: active ? '700' : '400' }}>
                        {t(TYPE_META[ty].labelKey)}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            ) : null}

            {/* Category (emergent + inline new) */}
            <View>
              <AppText variant="label" style={{ marginBottom: 6 }}>{t('business.listingsFieldCategory')}</AppText>
              <View style={styles.catWrap}>
                {[{ key: '', label: t('business.listingsNoCategory') },
                  ...[...new Set([...existingCategories, form.category].filter(Boolean))].map((c) => ({ key: c, label: c }))].map((opt) => {
                  const active = form.category === opt.key && !(addingCategory && newCategory.trim());
                  return (
                    <Pressable
                      key={opt.key || 'none'}
                      onPress={() => { setField('category', opt.key); setAddingCategory(false); setNewCategory(''); }}
                      style={[styles.catChip, active ? { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary } : { borderColor: theme.colors.border }]}
                    >
                      <AppText variant="caption" style={{ color: active ? 'white' : theme.colors.textSecondary, textTransform: 'capitalize' }}>{opt.label}</AppText>
                    </Pressable>
                  );
                })}
                {!addingCategory ? (
                  <Pressable onPress={() => setAddingCategory(true)} style={[styles.catChip, { borderColor: theme.colors.primary }]}>
                    <Feather name="plus" size={12} color={theme.colors.primary} />
                    <AppText variant="caption" style={{ color: theme.colors.primary, marginLeft: 4 }}>{t('business.listingsNewCategory')}</AppText>
                  </Pressable>
                ) : null}
              </View>
              {addingCategory ? (
                <View style={styles.newCatRow}>
                  <View style={{ flex: 1 }}>
                    <TextInputField placeholder={t('business.listingsNewCategoryPlaceholder')} value={newCategory} onChangeText={setNewCategory} autoFocus onSubmitEditing={commitNewCategory} />
                  </View>
                  <Pressable onPress={commitNewCategory} style={[styles.catAddBtn, { backgroundColor: theme.colors.primary, opacity: newCategory.trim() ? 1 : 0.5 }]} disabled={!newCategory.trim()}>
                    <AppText variant="caption" style={{ color: 'white', fontWeight: '700' }}>{t('business.listingsCategoryAdd')}</AppText>
                  </Pressable>
                </View>
              ) : null}
            </View>

            {/* Price + currency */}
            <View style={styles.priceRow}>
              <View style={{ flex: 1 }}>
                <TextInputField label={t('business.listingsFieldPrice')} placeholder="1500" keyboardType="decimal-pad" value={form.priceCents} onChangeText={(v) => setField('priceCents', v)} error={errors.priceCents} />
              </View>
              <View style={{ width: 120 }}>
                <SelectField label={t('business.listingsFieldCurrency')} options={CURRENCY_OPTIONS} value={form.currency} onChange={(v) => setField('currency', v)} />
              </View>
            </View>

            {/* Availability + stock */}
            <View style={[styles.availRow, { borderColor: theme.colors.border }]}>
              <View style={{ flex: 1 }}>
                <AppText variant="body" style={{ fontWeight: '600' }}>{t('business.listingsFieldAvailable')}</AppText>
                <AppText variant="caption" color="secondary">{t('business.listingsFieldAvailableHint')}</AppText>
              </View>
              <Switch
                value={form.available}
                onValueChange={(v) => setField('available', v)}
                trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
                thumbColor="#fff"
              />
            </View>
            <TextInputField label={t('business.listingsFieldStock')} placeholder={t('business.listingsFieldStockPlaceholder')} keyboardType="number-pad" value={form.stock} onChangeText={(v) => setField('stock', v)} />

            <TextAreaField label={t('business.listingsFieldDescription')} placeholder={t('business.listingsFieldDescriptionPlaceholder')} value={form.description} onChangeText={(v) => setField('description', v)} />

            {/* Flexible custom details */}
            <View>
              <AppText variant="label" style={{ marginBottom: 2 }}>{t('business.listingsDetails')}</AppText>
              <AppText variant="caption" color="secondary" style={{ marginBottom: 8 }}>{t('business.listingsDetailsHint')}</AppText>
              {attributes.map((a, i) => (
                <View key={i} style={styles.detailRow}>
                  <View style={{ flex: 1 }}>
                    <TextInputField placeholder={t('business.listingsDetailLabel')} value={a.label} onChangeText={(v) => setAttr(i, 'label', v)} />
                  </View>
                  <View style={{ flex: 1.3 }}>
                    <TextInputField placeholder={t('business.listingsDetailValue')} value={a.value} onChangeText={(v) => setAttr(i, 'value', v)} />
                  </View>
                  <Pressable onPress={() => removeAttr(i)} hitSlop={8} style={[styles.detailRemove, { borderColor: theme.colors.border }]}>
                    <Feather name="x" size={15} color={theme.colors.danger} />
                  </Pressable>
                </View>
              ))}
              <Pressable onPress={addAttr} style={[styles.addDetail, { borderColor: theme.colors.primary }]}>
                <Feather name="plus" size={15} color={theme.colors.primary} />
                <AppText variant="caption" style={{ color: theme.colors.primary, marginLeft: 6, fontWeight: '600' }}>{t('business.listingsAddDetail')}</AppText>
              </Pressable>
            </View>

            <View style={{ gap: 10, marginTop: 8 }}>
              <PrimaryButton label={editing ? t('business.listingsSaveChanges') : t('business.listingsAddButton')} fullWidth loading={isMutating} onPress={handleSubmit} />
              <SecondaryButton label={t('common.cancel')} fullWidth onPress={() => setModalVisible(false)} />
            </View>
          </ScrollView>
        </ScreenContainer>
      </Modal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  catWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  newCatRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  catAddBtn: { paddingHorizontal: 16, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  // Cards
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  thumb: { width: 56, height: 56, borderRadius: 14 },
  thumbPlaceholder: { width: 56, height: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  infoCol: { flex: 1, gap: 3 },
  rightCol: { alignItems: 'flex-end', gap: 6 },
  actionBtns: { flexDirection: 'row', gap: 4 },
  actionBtn: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  // Type selector
  typeRow: { flexDirection: 'row', gap: 10 },
  typeTile: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 16, borderWidth: 1.5 },
  // Price + availability
  priceRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  availRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 },
  // Details
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  detailRemove: { width: 38, height: 44, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  addDetail: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderStyle: 'dashed' },
  // FAB
  fabWrapper: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center', paddingBottom: 24 },
  fabPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 14, borderRadius: 999, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 8 },
  // Modal
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1 },
});
