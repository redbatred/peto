import React from 'react';
import {
  Image,
  ImageSourcePropType,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShieldCheckIcon } from 'phosphor-react-native';

import { AppText } from '@/components/typography/AppText';
import { LanguageSelector } from '@/components/flags/LanguageSelector';
import { useTheme } from '@/theme';

const LOGO_LIGHT = require('../../../../public/assets/sign-in-logo.png');
const LOGO_DARK = require('../../../../public/assets/sign-in-logo-dark.png');
const HERO_IMAGE = require('../../../../public/assets/sign-in-design.png');

interface AuthScreenLayoutProps {
  heading: string;
  subheading: string;
  /** Card body - form fields, primary action, footer, etc. */
  children: React.ReactNode;
  /** Rendered after the scaffold - for modals/overlays owned by the screen. */
  overlay?: React.ReactNode;
  /** Hero illustration height (px). */
  imageHeight?: number;
  /** How far the card slides up under the illustration (px). */
  overlap?: number;
  /** Fine-tune vertical offset of the hero over the card (px). */
  heroTop?: number;
}

/**
 * Shared scaffold for the sign-in / sign-up screens: branded background, logo,
 * a hero illustration overlapping an elevated card, and a trust badge.
 *
 * Fully theme-aware:
 *  - light mode keeps the brand mint background (`primarySoft`) + white card,
 *  - dark mode uses the themed background + card,
 *  - the status bar style flips with the theme.
 * Screens only supply their heading, copy, and card body - no layout duplication.
 */
export const AuthScreenLayout: React.FC<AuthScreenLayoutProps> = ({
  heading,
  subheading,
  children,
  overlay,
  imageHeight = 220,
  overlap = 85,
  heroTop = -38,
}) => {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const imageW = width * 0.82;
  const imageLeft = (width - imageW) / 2;
  const cardMarginTop = imageHeight - overlap;

  // light → brand mint (primarySoft resolves to #E6F7F4); dark → themed bg.
  const screenBg = theme.mode === 'dark' ? theme.colors.background : theme.colors.primarySoft;

  return (
    <View style={[styles.root, { backgroundColor: screenBg }]}>
      <StatusBar
        barStyle={theme.mode === 'dark' ? 'light-content' : 'dark-content'}
        backgroundColor={screenBg}
      />
      <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
        <View style={[styles.langCorner, { top: insets.top + 8 }]} pointerEvents="box-none">
          <LanguageSelector variant="compact" />
        </View>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior="padding"
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Logo */}
            <Animated.View
              entering={FadeInDown.delay(0).duration(500).springify()}
              style={styles.logoArea}
            >
              <Image
                source={theme.mode === 'dark' ? LOGO_DARK : LOGO_LIGHT}
                style={styles.logo}
                resizeMode="contain"
              />
            </Animated.View>

            {/* Illustration + card overlap region */}
            <View style={{ backgroundColor: screenBg }}>
              {/* Card - rendered first (lower z) */}
              <Animated.View
                entering={FadeInDown.delay(200).duration(500).springify()}
                style={[
                  styles.card,
                  { marginTop: cardMarginTop, backgroundColor: theme.colors.card, ...theme.shadows.lg },
                ]}
              >
                <AppText variant="h2" style={styles.heading}>{heading}</AppText>
                <AppText variant="bodySm" color="secondary" style={styles.subheading}>
                  {subheading}
                </AppText>

                {children}
              </Animated.View>

              {/* Illustration - rendered last so it paints over the card top */}
              <Animated.View
                entering={FadeInDown.delay(80).duration(600).springify()}
                style={[styles.heroWrapper, { top: heroTop, left: imageLeft, width: imageW, height: imageHeight }]}
                pointerEvents="none"
              >
                <Image source={HERO_IMAGE} style={{ width: imageW, height: imageHeight }} resizeMode="contain" />
              </Animated.View>
            </View>

            {overlay}

            {/* Trust badge */}
            <Animated.View
              entering={FadeInDown.delay(350).duration(500).springify()}
              style={styles.trustBadge}
            >
              <ShieldCheckIcon size={16} color={theme.colors.primary} weight="fill" />
              <AppText variant="caption" color="secondary">
                Trusted care. Secure records. Happier pets.
              </AppText>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  langCorner: {
    position: 'absolute',
    right: 16,
    zIndex: 20,
    alignItems: 'flex-end',
  },
  scrollContent: { flexGrow: 1 },
  logoArea: { alignItems: 'center', paddingBottom: 0 },
  logo: { width: 320, height: 100 },
  card: {
    marginHorizontal: 16,
    borderRadius: 28,
    paddingTop: 24,
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  heading: { marginBottom: 6 },
  subheading: { marginBottom: 28, lineHeight: 22 },
  heroWrapper: { position: 'absolute' },
  trustBadge: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 24,
    paddingHorizontal: 24,
  },
});
