import React from 'react';
import {
  View,
  Image,
  StyleSheet,
  FlatList,
  Pressable,
  useWindowDimensions,
  ListRenderItemInfo,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import { secureStorage } from '@/lib/secureStorage';
import { useTheme } from '@/theme';
import type { AppTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { HealthRecordsIcon, RemindersIcon } from '@/components/icons';

const LOGO_LIGHT = require('../../../public/assets/sign-in-logo.png');
const LOGO_DARK = require('../../../public/assets/sign-in-logo-dark.png');

// ── Slide definition ──────────────────────────────────────────────────────────

// Slide 1 uses the real logo image; slides 2-3 use a tinted icon bubble.
type SlideHero =
  | { type: 'logo' }
  | { type: 'icon'; icon: (theme: AppTheme) => React.ReactNode; bg: (theme: AppTheme) => string };

interface Slide {
  key: string;
  hero: SlideHero;
  title: string;
  description: string;
}

const buildSlides = (t: TFunction): Slide[] => [
  {
    key: 'welcome',
    hero: { type: 'logo' },
    title: t('misc.onboardingTitle1'),
    description: t('misc.onboardingDesc1'),
  },
  {
    key: 'records',
    hero: {
      type: 'icon',
      icon: (th) => <HealthRecordsIcon size={52} variant={th.mode} />,
      bg: (th) => th.colors.secondarySoft,
    },
    title: t('misc.onboardingTitle2'),
    description: t('misc.onboardingDesc2'),
  },
  {
    key: 'reminders',
    hero: {
      type: 'icon',
      icon: (th) => <RemindersIcon size={52} variant={th.mode} />,
      bg: (th) => th.colors.accentSoft,
    },
    title: t('misc.onboardingTitle3'),
    description: t('misc.onboardingDesc3'),
  },
];

const ONBOARDING_KEY = 'peto_onboarding_seen';

// ── Slide item ────────────────────────────────────────────────────────────────

interface SlideItemProps {
  slide: Slide;
  width: number;
}

const SlideItem: React.FC<SlideItemProps> = ({ slide, width }) => {
  const theme = useTheme();
  const styles = makeStyles(theme);

  const hero =
    slide.hero.type === 'logo' ? (
      <Image source={theme.mode === 'dark' ? LOGO_DARK : LOGO_LIGHT} style={styles.logoImage} resizeMode="contain" />
    ) : (
      <View style={[styles.heroBubble, { backgroundColor: slide.hero.bg(theme) }]}>
        {slide.hero.icon(theme)}
      </View>
    );

  return (
    <Animated.View entering={FadeInDown.duration(480).springify()} style={[styles.slide, { width }]}>
      {hero}
      <AppText variant="h1" style={styles.title}>
        {slide.title}
      </AppText>
      <AppText variant="body" color="secondary" style={styles.description}>
        {slide.description}
      </AppText>
    </Animated.View>
  );
};

// ── Main screen ───────────────────────────────────────────────────────────────

export function OnboardingScreen() {
  const theme = useTheme();
  const styles = makeStyles(theme);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { t } = useTranslation();

  const SLIDES = React.useMemo(() => buildSlides(t), [t]);

  const [activeIndex, setActiveIndex] = React.useState(0);
  const listRef = React.useRef<FlatList<Slide>>(null);

  const isLastSlide = activeIndex === SLIDES.length - 1;

  const markSeen = async () => {
    await secureStorage.setItem(ONBOARDING_KEY, 'true');
  };

  const handleContinue = () => {
    if (isLastSlide) {
      markSeen().then(() => router.replace('/sign-up'));
    } else {
      const next = activeIndex + 1;
      setActiveIndex(next);
      listRef.current?.scrollToIndex({ index: next, animated: true });
    }
  };

  const handleSignIn = () => {
    markSeen().then(() => router.replace('/sign-in'));
  };

  const renderItem = ({ item }: ListRenderItemInfo<Slide>) => (
    <SlideItem slide={item} width={width} />
  );

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {/* Slides */}
      <FlatList
        ref={listRef}
        data={SLIDES}
        renderItem={renderItem}
        keyExtractor={(s) => s.key}
        horizontal
        pagingEnabled
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        style={styles.list}
      />

      {/* Progress dots */}
      <View style={styles.dots}>
        {SLIDES.map((s, i) => (
          <View
            key={s.key}
            style={[
              styles.dot,
              i === activeIndex
                ? { width: 20, backgroundColor: theme.colors.primary }
                : { width: 8, backgroundColor: theme.colors.border },
            ]}
          />
        ))}
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <PrimaryButton
          label={isLastSlide ? t('misc.getStarted') : t('common.continue')}
          onPress={handleContinue}
          fullWidth
        />
        <Pressable onPress={handleSignIn} style={styles.signInBtn} hitSlop={12}>
          <AppText variant="body" color="secondary" style={styles.signInText}>
            {t('auth.haveAccount')}{' '}
            <AppText variant="body" style={{ color: theme.colors.primary }}>
              {t('auth.signIn')}
            </AppText>
          </AppText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

function makeStyles(theme: AppTheme) {
  const { spacing, radii } = theme;
  return StyleSheet.create({
    root: {
      flex: 1,
    },
    list: {
      flex: 1,
    },
    slide: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
    },
    logoImage: {
      width: 260,
      height: 120,
    },
    heroBubble: {
      width: 110,
      height: 110,
      borderRadius: radii.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      marginTop: spacing.xxxl,
      textAlign: 'center',
    },
    description: {
      marginTop: spacing.md,
      textAlign: 'center',
      paddingHorizontal: spacing.xl,
    },
    dots: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: spacing.xs,
      marginBottom: spacing.xl,
    },
    dot: {
      height: 8,
      borderRadius: 4,
    },
    footer: {
      paddingHorizontal: spacing.xl,
      paddingBottom: 36,
      gap: spacing.sm,
    },
    signInBtn: {
      alignItems: 'center',
      paddingVertical: spacing.xs,
    },
    signInText: {
      textAlign: 'center',
    },
  });
}
