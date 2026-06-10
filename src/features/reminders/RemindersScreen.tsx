import React from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { format, isToday, isTomorrow, startOfDay } from 'date-fns';
import { PlusIcon } from 'phosphor-react-native';
import { useRouter, type Href } from 'expo-router';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { TopTabs, type TopTabItem } from '@/components/navigation/TopTabs';
import { Card } from '@/components/cards/Card';
import { ReminderCard } from '@/components/cards/ReminderCard';
import { FloatingActionButton } from '@/components/buttons/FloatingActionButton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { AppText } from '@/components/typography/AppText';
import { RemindersIcon } from '@/components/icons';
import { useTheme } from '@/theme';
import { useReminders } from '@/store/RemindersContext';
import { usePets } from '@/store/PetsContext';
import { useAuthStore } from '@/store/authStore';
import { GuestGate } from '@/components/feedback/GuestGate';
import { useDeleteReminder } from './hooks/useDeleteReminder';
import { useMarkReminderDone } from './hooks/useMarkReminderDone';
import type { Reminder } from '@/types';
import { DeleteReminderModal } from './components/DeleteReminderModal';

// ── Types ─────────────────────────────────────────────────────────────────────

type TabKey = 'active' | 'done';

interface DateGroup {
  dateLabel: string;
  items: Reminder[];
}

// ── Helpers ───────────────────────────────────────────────────────────────────

type TFn = (key: string) => string;

function bucketLabel(isoDate: string, t: TFn): string {
  const d = new Date(isoDate);
  if (isToday(d))    return t('common.today');
  if (isTomorrow(d)) return t('common.tomorrow');
  return format(d, 'EEE, d MMM');
}

function groupByDueAt(reminders: Reminder[], t: TFn): DateGroup[] {
  const buckets = new Map<string, Reminder[]>();
  for (const r of reminders) {
    const key = startOfDay(new Date(r.dueAt)).toISOString();
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.push(r);
    } else {
      buckets.set(key, [r]);
    }
  }
  return Array.from(buckets.entries()).map(([key, items]) => ({
    dateLabel: bucketLabel(key, t),
    items,
  }));
}

// ── Screen ────────────────────────────────────────────────────────────────────

export const RemindersScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();

  const TABS: TopTabItem[] = [
    { key: 'active', label: t('care.tabActive') },
    { key: 'done',   label: t('care.tabDone')   },
  ];

  const EMPTY_COPY: Record<TabKey, { title: string; description: string }> = {
    active: {
      title: t('care.noActiveReminders'),
      description: t('care.noActiveRemindersDesc'),
    },
    done: {
      title: t('care.noCompletedReminders'),
      description: t('care.noCompletedRemindersDesc'),
    },
  };

  const { reminders, isLoading, isError, refetch } = useReminders();
  const { pets } = usePets();
  const { deleteReminder, isPending: deleting } = useDeleteReminder();
  const { markDone, pendingId } = useMarkReminderDone();
  const isGuest = useAuthStore((s) => s.isGuest);
  const [activeTab, setActiveTab] = React.useState<TabKey>('active');
  const [reminderToDelete, setReminderToDelete] = React.useState<Reminder | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const petById = React.useMemo(
    () => new Map(pets.map((p) => [p.id, p])),
    [pets],
  );

  const { overdueItems, upcomingGroups, doneItems } = React.useMemo(() => {
    const overdue = reminders
      .filter((r) => r.status === 'overdue')
      .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());

    const upcoming = reminders
      .filter((r) => r.status === 'upcoming')
      .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());

    const done = reminders
      .filter((r) => r.status === 'done')
      .sort((a, b) => new Date(b.dueAt).getTime() - new Date(a.dueAt).getTime());

    return {
      overdueItems: overdue,
      upcomingGroups: groupByDueAt(upcoming, t),
      doneItems: done,
    };
  }, [activeTab, reminders, t]);

  const isActiveEmpty = overdueItems.length === 0 && upcomingGroups.length === 0;
  const isDoneEmpty = doneItems.length === 0;

  const handleConfirmDelete = () => {
    if (!reminderToDelete) return;
    deleteReminder(reminderToDelete.id, {
      onSuccess: () => setReminderToDelete(null),
    });
  };

  // Continuous flat index for stagger
  let flatIndex = 0;

  // ── Render helpers ─────────────────────────────────────────────────────────

  const renderActive = () => {
    if (isActiveEmpty) {
      return (
        <View style={styles.emptyInner}>
          <EmptyState
            icon={<RemindersIcon size={32} variant={theme.mode} />}
            title={EMPTY_COPY.active.title}
            description={EMPTY_COPY.active.description}
          />
        </View>
      );
    }

    return (
      <>
        {/* Overdue section */}
        {overdueItems.length > 0 && (
          <View style={styles.section}>
            {/* Custom accent-coloured heading since SectionHeader has no style prop */}
            <View style={styles.sectionHeaderRow}>
              <AppText
                variant="h2"
                style={{ color: theme.colors.accent, marginBottom: theme.spacing.sm }}
              >
                {t('care.overdue')}
              </AppText>
            </View>
            <Card padded={false}>
              {overdueItems.map((r, idx) => {
                const delay = 80 + flatIndex * 50;
                flatIndex += 1;
                const isLast = idx === overdueItems.length - 1;
                return (
                  <Animated.View
                    key={r.id}
                    entering={FadeInDown.delay(delay).duration(400).springify()}
                  >
                    <ReminderCard
                      reminder={r}
                      listItem
                      last={isLast}
                      onPress={() => router.push(`/edit-reminder?id=${r.id}`)}
                      onDeletePress={!deleting ? () => setReminderToDelete(r) : undefined}
                      onDonePress={pendingId !== r.id ? () => markDone(r.id) : undefined}
                    />
                  </Animated.View>
                );
              })}
            </Card>
          </View>
        )}

        {/* Upcoming sections grouped by date */}
        {upcomingGroups.map((group) => (
          <View key={group.dateLabel} style={styles.section}>
            <SectionHeader title={group.dateLabel} />
            <Card padded={false}>
              {group.items.map((r, idx) => {
                const delay = 80 + flatIndex * 50;
                flatIndex += 1;
                const isLast = idx === group.items.length - 1;
                return (
                  <Animated.View
                    key={r.id}
                    entering={FadeInDown.delay(delay).duration(400).springify()}
                  >
                    <ReminderCard
                      reminder={r}
                      listItem
                      last={isLast}
                      onPress={() => router.push(`/edit-reminder?id=${r.id}`)}
                      onDeletePress={!deleting ? () => setReminderToDelete(r) : undefined}
                      onDonePress={pendingId !== r.id ? () => markDone(r.id) : undefined}
                    />
                  </Animated.View>
                );
              })}
            </Card>
          </View>
        ))}
      </>
    );
  };

  const renderDone = () => {
    if (isDoneEmpty) {
      return (
        <View style={styles.emptyInner}>
          <EmptyState
            icon={<RemindersIcon size={32} variant={theme.mode} />}
            title={EMPTY_COPY.done.title}
            description={EMPTY_COPY.done.description}
          />
        </View>
      );
    }

    return (
      <Card padded={false}>
        {doneItems.map((r, idx) => {
          const delay = 80 + idx * 50;
          const isLast = idx === doneItems.length - 1;
          return (
            <Animated.View
              key={r.id}
              entering={FadeInDown.delay(delay).duration(400).springify()}
            >
              <ReminderCard
                reminder={r}
                listItem
                last={isLast}
                onPress={() => router.push(`/edit-reminder?id=${r.id}`)}
              />
            </Animated.View>
          );
        })}
      </Card>
    );
  };

  // ── Main render ────────────────────────────────────────────────────────────

  if (isGuest) {
    return (
      <GuestGate
        title={t('tabs.care')}
        icon="bell"
        headline={t('care.guestHeadline')}
        message={t('care.guestMessage')}
      />
    );
  }

  if (isLoading) {
    return (
      <ScreenContainer padded={false}>
        <Header title={t('care.remindersTitle')} style={{ paddingHorizontal: theme.spacing.lg }} />
        <LoadingState />
      </ScreenContainer>
    );
  }

  if (isError) {
    return (
      <ScreenContainer padded={false}>
        <Header title={t('care.remindersTitle')} style={{ paddingHorizontal: theme.spacing.lg }} />
        <ErrorState onRetry={refetch} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer padded={false}>
      {/* Header */}
      <Animated.View entering={FadeInDown.delay(0).duration(400).springify()}>
        <Header
          title={t('care.remindersTitle')}
          style={{ paddingHorizontal: theme.spacing.lg }}
        />
      </Animated.View>

      {/* Tab bar */}
      <Animated.View
        entering={FadeInDown.delay(60).duration(400).springify()}
        style={[
          styles.tabsBar,
          {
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
      </Animated.View>

      {/* Scrollable content */}
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingHorizontal: theme.spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
          />
        }
      >
        <Animated.View
          key={activeTab}
          entering={FadeInDown.delay(0).duration(300).springify()}
        >
          {activeTab === 'active' ? renderActive() : renderDone()}
        </Animated.View>
      </ScrollView>

      {/* FAB */}
      <FloatingActionButton
        accessibilityLabel={t('care.addReminder')}
        icon={<PlusIcon size={26} color={theme.colors.textOnPrimary} weight="bold" />}
        onPress={() => router.push('/add-reminder' as unknown as Href)}
      />

      <DeleteReminderModal
        visible={!!reminderToDelete}
        reminderTitle={reminderToDelete?.title ?? ''}
        reminderKind={reminderToDelete?.kind ?? 'custom'}
        onKeep={() => setReminderToDelete(null)}
        onConfirm={handleConfirmDelete}
        isSubmitting={deleting}
      />
    </ScreenContainer>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  tabsBar: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  scroll: {
    paddingTop: 20,
    paddingBottom: 120,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emptyInner: {
    paddingTop: 40,
  },
});
