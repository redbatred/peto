import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { FontAwesome5 } from '@expo/vector-icons';
import { format, startOfMonth } from 'date-fns';

import { useTheme } from '@/theme';
import { useBusinessCustomers } from './hooks/useBusinessCustomers';
import { BusinessHeader } from './components/BusinessHeader';
import { AddCustomerModal } from './components/AddCustomerModal';
import { BusinessStatCard } from './components/BusinessStatCard';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { Badge, type BadgeTone } from '@/components/feedback/Badge';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { SearchInput } from '@/components/inputs/SearchInput';
import { EmptyState } from '@/components/feedback/EmptyState';
import { LoadingState } from '@/components/feedback/LoadingState';
import type { BusinessCustomer, CustomerStatus } from '@/types';

const CUSTOMERS_ILLUSTRATION = require('../../../public/assets/customers.png');

const H_PAD = 20;

// ── Helpers ───────────────────────────────────────────────────────────────────

function customerInitials(name: string) {
  return name.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
}

type TFn = ReturnType<typeof useTranslation>['t'];

function petDescriptor(c: BusinessCustomer, t: TFn): string {
  if (c.pets.length === 0) return t('business.customersNoPets');
  if (c.pets.length >= 3) return t('business.customersMultiPetParent');
  const first = c.pets[0];
  const sp = first.species.charAt(0).toUpperCase() + first.species.slice(1);
  return t('business.customersSpeciesParent', { species: sp });
}

const STATUS_MAP: Record<CustomerStatus, { labelKey: string; tone: BadgeTone }> = {
  vip:       { labelKey: 'business.customerStatusVip',      tone: 'warning' },
  new:       { labelKey: 'business.customerStatusNew',      tone: 'primary' },
  active:    { labelKey: 'business.customerStatusActive',   tone: 'success' },
  follow_up: { labelKey: 'business.customerStatusFollowUp', tone: 'warning' },
  inactive:  { labelKey: 'business.customerStatusInactive', tone: 'neutral' },
};

// ── Filter chip definitions ───────────────────────────────────────────────────

type FeatherName = React.ComponentProps<typeof Feather>['name'];

const FILTER_CHIPS: Array<{
  key: string;
  labelKey: string;
  featherIcon?: FeatherName;
  fa5Icon?: string;
}> = [
  { key: 'all',      labelKey: 'business.customersFilterAll'                              },
  { key: 'vip',      labelKey: 'business.customersFilterVip',      fa5Icon: 'crown'      },
  { key: 'new',      labelKey: 'business.customersFilterNew',      featherIcon: 'star'   },
  { key: 'active',   labelKey: 'business.customersFilterRegular',  featherIcon: 'user'   },
  { key: 'inactive', labelKey: 'business.customersFilterInactive', featherIcon: 'bell-off' },
];

// ── Sub-components ────────────────────────────────────────────────────────────

function AvatarBadge({
  status,
  theme,
}: {
  status: CustomerStatus;
  theme: ReturnType<typeof useTheme>;
}) {
  if (status === 'vip') {
    return (
      <View style={[styles.avatarBadge, { backgroundColor: '#F59E0B' }]}>
        <FontAwesome5 name="crown" size={8} color="white" />
      </View>
    );
  }
  if (status === 'new') {
    return (
      <View style={[styles.avatarBadge, { backgroundColor: theme.colors.success }]}>
        <AppText style={{ color: 'white', fontSize: 7, fontWeight: '700' }}>NEW</AppText>
      </View>
    );
  }
  return (
    <View style={[styles.avatarBadge, { backgroundColor: theme.colors.primary }]}>
      <Feather name="check" size={8} color="white" />
    </View>
  );
}

function PetBubbles({
  pets,
  theme,
}: {
  pets: BusinessCustomer['pets'];
  theme: ReturnType<typeof useTheme>;
}) {
  const visible = pets.slice(0, 3);
  const extra   = pets.length - visible.length;
  if (visible.length === 0) return null;
  return (
    <View style={styles.petBubbles}>
      {visible.map((pet, i) => (
        <View
          key={pet.id}
          style={[
            styles.petBubble,
            {
              backgroundColor: theme.colors.primarySoft,
              borderColor:     theme.colors.background,
              marginLeft:      i === 0 ? 0 : -10,
              zIndex:          visible.length - i,
            },
          ]}
        >
          {pet.photoUrl ? (
            <Image source={{ uri: pet.photoUrl }} style={styles.petBubbleImg} />
          ) : (
            <FontAwesome5 name="paw" size={13} color={theme.colors.primary} />
          )}
        </View>
      ))}
      {extra > 0 && (
        <View
          style={[
            styles.petBubble,
            {
              backgroundColor: theme.colors.surface,
              borderColor:     theme.colors.border,
              marginLeft:      -10,
            },
          ]}
        >
          <AppText style={{ fontSize: 9, color: theme.colors.textSecondary }}>+{extra}</AppText>
        </View>
      )}
    </View>
  );
}

function CustomerCard({
  customer,
  onPress,
  theme,
  t,
}: {
  customer: BusinessCustomer;
  onPress: () => void;
  theme: ReturnType<typeof useTheme>;
  t: TFn;
}) {
  const badge = STATUS_MAP[customer.status] ?? { labelKey: '', tone: 'neutral' as BadgeTone };
  const badgeLabel = badge.labelKey ? t(badge.labelKey) : customer.status;

  return (
    <Card onPress={onPress} padded={false}>
      <View style={styles.cardRow}>
        {/* Avatar + status badge overlay */}
        <View style={{ position: 'relative' }}>
          <View style={[styles.avatar, { backgroundColor: theme.colors.primarySoft }]}>
            <AppText variant="h4" color="brand">{customerInitials(customer.fullName)}</AppText>
          </View>
          <AvatarBadge status={customer.status} theme={theme} />
        </View>

        {/* Center: name, descriptor, meta */}
        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <AppText variant="h4">{customer.fullName}</AppText>
            <Feather
              name="check-circle"
              size={13}
              color={theme.colors.primary}
              style={{ marginLeft: 4 }}
            />
          </View>

          <AppText variant="caption" color="secondary">
            {customer.pets.length} {customer.pets.length === 1 ? t('business.customersPet') : t('business.customersPets')} · {petDescriptor(customer, t)}
          </AppText>

          <View style={styles.metaRow}>
            {customer.nextBookingAt && (
              <>
                <Feather name="calendar" size={11} color={theme.colors.textSecondary} />
                <AppText variant="caption" color="secondary" style={{ marginLeft: 4, marginRight: 10 }}>
                  {t('business.customersNext')}: {format(new Date(customer.nextBookingAt), 'MMM d, yyyy')}
                </AppText>
              </>
            )}
            <Feather name="award" size={11} color={theme.colors.textSecondary} />
            <AppText variant="caption" color="secondary" style={{ marginLeft: 4 }}>
              {t('business.customersPoints', { count: customer.loyaltyPoints })}
            </AppText>
          </View>
        </View>

        {/* Right: pet bubbles, status badge, action buttons */}
        <View style={styles.rightCol}>
          <PetBubbles pets={customer.pets} theme={theme} />
          <Badge label={badgeLabel} tone={badge.tone} />
          <View style={styles.actionBtns}>
            {customer.phone ? (
              <Pressable
                onPress={() => Linking.openURL(`tel:${customer.phone}`)}
                style={[styles.actionBtn, { borderColor: theme.colors.border }]}
                hitSlop={6}
              >
                <Feather name="phone" size={13} color={theme.colors.primary} />
              </Pressable>
            ) : (
              <View style={[styles.actionBtn, { borderColor: theme.colors.border, opacity: 0.35 }]}>
                <Feather name="phone" size={13} color={theme.colors.textSecondary} />
              </View>
            )}
            <Pressable
              onPress={() => Linking.openURL(`mailto:${customer.email}`)}
              style={[styles.actionBtn, { borderColor: theme.colors.border }]}
              hitSlop={6}
            >
              <Feather name="message-circle" size={13} color={theme.colors.primary} />
            </Pressable>
          </View>
        </View>
      </View>
    </Card>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────

export const BusinessCustomersScreen: React.FC = () => {
  const { t }  = useTranslation();
  const theme  = useTheme();
  const router = useRouter();

  const [query,        setQuery]        = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [refreshing,   setRefreshing]   = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  const { customers, isLoading, refetch } = useBusinessCustomers();

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  // ── Stats ──────────────────────────────────────────────────────────────────
  const thisMonthStart = startOfMonth(new Date());
  const totalCustomers = customers.length;
  const activeClients  = customers.filter((c) => c.nextBookingAt).length;
  const newThisMonth   = customers.filter((c) => new Date(c.firstBookingAt) >= thisMonthStart).length;
  const retentionRate  = customers.length
    ? Math.round((customers.filter((c) => c.totalBookings > 1).length / customers.length) * 100)
    : 0;

  const STATS: Array<{ icon: FeatherName; toneColor: string; value: string; label: string }> = [
    { icon: 'users',        toneColor: theme.colors.primary, value: `${totalCustomers}`, label: t('business.customersStatTotal')     },
    { icon: 'user-check',   toneColor: theme.colors.success, value: `${activeClients}`,  label: t('business.customersStatActive')    },
    { icon: 'star',         toneColor: theme.colors.warning, value: `${newThisMonth}`,   label: t('business.customersStatNewMonth')  },
    { icon: 'trending-up',  toneColor: theme.colors.primary, value: `${retentionRate}%`, label: t('business.customersStatRetention') },
  ];

  // ── Filtering ──────────────────────────────────────────────────────────────
  const filtered = customers
    .filter((c) => {
      const matchesSearch =
        c.fullName.toLowerCase().includes(query.toLowerCase()) ||
        c.email.toLowerCase().includes(query.toLowerCase());
      const matchesFilter =
        activeFilter === 'all'                                                        ||
        (activeFilter === 'vip'      && c.status === 'vip')                          ||
        (activeFilter === 'new'      && c.status === 'new')                          ||
        (activeFilter === 'active'   && (c.status === 'active' || c.status === 'follow_up')) ||
        (activeFilter === 'inactive' && c.status === 'inactive');
      return matchesSearch && matchesFilter;
    })
    .sort((a, b) => new Date(b.lastBooking).getTime() - new Date(a.lastBooking).getTime());

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <ScreenContainer padded={false}>
      <BusinessHeader title={t('business.customersTitle')} />

      <View style={{ flex: 1 }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.primary}
            />
          }
          contentContainerStyle={{ paddingBottom: 100 }}
        >
          {/* ── Hero Banner ──────────────────────────────────────────────── */}
          <Card
            padded={false}
            style={{
              marginHorizontal: H_PAD,
              marginBottom: theme.spacing.lg,
              backgroundColor: theme.colors.primarySoft,
              overflow: 'hidden',
            }}
          >
            <View style={styles.heroBanner}>
              {/* Illustration behind the text (absolute, so growing it never
                  squeezes the copy). */}
              <Image
                source={CUSTOMERS_ILLUSTRATION}
                style={styles.heroIllustration}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
              <View style={styles.heroText}>
                <AppText variant="h2" color="brand">
                  {t('business.customersHeroTitle')}
                </AppText>
                <AppText variant="bodySm" color="secondary" style={{ marginTop: 6 }}>
                  {t('business.customersHeroSubtitle')}
                </AppText>
              </View>
            </View>
          </Card>

          {/* ── Stats Row ────────────────────────────────────────────────── */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: H_PAD,
              gap: 10,
              paddingBottom: 4,
              marginBottom: theme.spacing.lg,
              alignItems: 'flex-start',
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

          {/* ── Search + Filter ───────────────────────────────────────────── */}
          <View style={styles.searchRow}>
            <SearchInput
              placeholder={t('business.customersSearchPlaceholder')}
              value={query}
              onChangeText={setQuery}
              style={{ flex: 1 }}
            />
            <Pressable
              style={[
                styles.filterBtn,
                { borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
              ]}
              hitSlop={6}
            >
              <Feather name="sliders" size={15} color={theme.colors.textPrimary} />
              <AppText variant="bodySm" style={{ marginLeft: 6 }}>{t('business.customersFilter')}</AppText>
            </Pressable>
          </View>

          {/* ── Filter chips ─────────────────────────────────────────────── */}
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
                  {chip.fa5Icon && (
                    <FontAwesome5
                      name={chip.fa5Icon}
                      size={11}
                      color={isActive ? 'white' : theme.colors.textSecondary}
                    />
                  )}
                  {chip.featherIcon && (
                    <Feather
                      name={chip.featherIcon}
                      size={12}
                      color={isActive ? 'white' : theme.colors.textSecondary}
                    />
                  )}
                  <AppText
                    variant="caption"
                    style={{
                      color: isActive ? 'white' : theme.colors.textSecondary,
                      marginLeft: (chip.fa5Icon || chip.featherIcon) ? 5 : 0,
                    }}
                  >
                    {t(chip.labelKey)}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* ── Customer list ─────────────────────────────────────────────── */}
          {isLoading ? (
            <LoadingState />
          ) : filtered.length === 0 ? (
            <EmptyState
              title={t('business.customersEmptyTitle')}
              description={
                query
                  ? t('business.customersNoResults', { query })
                  : t('business.customersEmptyDescription')
              }
            />
          ) : (
            <View style={{ paddingHorizontal: H_PAD, gap: 10 }}>
              {filtered.map((c) => (
                <CustomerCard
                  key={c.id}
                  customer={c}
                  onPress={() => router.push(`/(business)/customer/${c.id}` as any)}
                  theme={theme}
                  t={t}
                />
              ))}
            </View>
          )}
        </ScrollView>

        {/* ── Add Customer pill FAB ────────────────────────────────────────── */}
        <View pointerEvents="box-none" style={styles.fabWrapper}>
          <Pressable
            onPress={() => setModalVisible(true)}
            style={[styles.fabPill, { backgroundColor: theme.colors.primary }]}
          >
            <Feather name="plus" size={18} color="white" />
            <AppText variant="body" style={{ color: 'white', marginLeft: 8, fontWeight: '600' }}>
              {t('business.customersAddCustomer')}
            </AppText>
          </Pressable>
        </View>
      </View>

      {/* ── Add Customer Modal (reusable) ──────────────────────────────────── */}
      <AddCustomerModal visible={modalVisible} onClose={() => setModalVisible(false)} />
    </ScreenContainer>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  heroBanner:   { position: 'relative', justifyContent: 'center', padding: 20, minHeight: 158 },
  heroIllustration: { position: 'absolute', right: -14, bottom: -30, width: 224, height: 178, zIndex: 0 },
  heroText:     { zIndex: 1, alignSelf: 'flex-start' },
  statCard:     { width: 160, paddingTop: 12, paddingBottom: 12, paddingHorizontal: 12 },
  statRow:      { flexDirection: 'row', alignItems: 'center' },
  statIconBox:  { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  searchRow:    { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: H_PAD, marginBottom: 12 },
  filterBtn: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: 999, borderWidth: 1,
  },
  chip: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 999,
  },
  cardRow:      { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14 },
  avatar:       { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  avatarBadge: {
    position: 'absolute', bottom: -2, right: -2,
    width: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: 'white',
  },
  infoCol:      { flex: 1, gap: 3 },
  nameRow:      { flexDirection: 'row', alignItems: 'center' },
  metaRow:      { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 2 },
  rightCol:     { alignItems: 'flex-end', gap: 6 },
  petBubbles:   { flexDirection: 'row', alignItems: 'center' },
  petBubble:    { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  petBubbleImg: { width: 26, height: 26, borderRadius: 13 },
  actionBtns:   { flexDirection: 'row', gap: 4 },
  actionBtn:    { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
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
  modalRoot:    { flex: 1 },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', padding: 16, borderBottomWidth: 1,
  },
});
