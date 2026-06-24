import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';

export type SheetDetent = 'peek' | 'half' | 'full';

export interface MapListSheetHandle {
  snapTo: (detent: SheetDetent) => void;
}

interface MapListSheetProps {
  /** Grab-area content shown under the handle (e.g. a result count). Drags the sheet. */
  header: React.ReactNode;
  /** Scrollable body (the results list). */
  children: React.ReactNode;
  /** Visible height when collapsed (handle + header). */
  peekHeight?: number;
  /** Resting detent the sheet first opens at (default 'peek' = map showing). */
  initialDetent?: SheetDetent;
  /** Reports the resting detent so the caller can flip a Map/List toggle icon. */
  onDetentChange?: (detent: SheetDetent) => void;
}

const ANIM = { duration: 280, easing: Easing.out(Easing.cubic) };
const HALF_FRACTION = 0.46; // fraction of the area covered at the half detent

/**
 * A map-overlay sheet that rests at three heights (peek / half / full) and is
 * dragged by its header — the Google/Apple Maps pattern. The body scrolls
 * independently of the drag, so a long list never fights the sheet gesture.
 * (Distinct from the modal `BottomSheet`, which is single-position + dismissible.)
 */
export const MapListSheet = forwardRef<MapListSheetHandle, MapListSheetProps>(
  function MapListSheet({ header, children, peekHeight = 124, initialDetent = 'peek', onDetentChange }, ref) {
    const theme = useTheme();
    const ty = useSharedValue(2000); // off-screen until the area is measured
    const startY = useSharedValue(0);
    const areaH = useSharedValue(0);
    const ready = useRef(false);

    const report = (d: SheetDetent) => onDetentChange?.(d);

    const valueFor = (d: SheetDetent, h: number): number => {
      if (d === 'full') return 0;
      if (d === 'half') return Math.round(h * HALF_FRACTION);
      return Math.max(0, h - peekHeight);
    };

    useImperativeHandle(ref, () => ({
      snapTo: (d) => {
        ty.value = withTiming(valueFor(d, areaH.value), ANIM);
        report(d);
      },
    }));

    const onLayout = (e: LayoutChangeEvent) => {
      const h = e.nativeEvent.layout.height;
      if (h <= 0) return;
      areaH.value = h;
      if (!ready.current) {
        ready.current = true;
        ty.value = valueFor(initialDetent, h); // open at the requested detent
        report(initialDetent);
      }
    };

    const pan = Gesture.Pan()
      .onStart(() => {
        startY.value = ty.value;
      })
      .onUpdate((e) => {
        const peek = Math.max(0, areaH.value - peekHeight);
        ty.value = Math.min(Math.max(startY.value + e.translationY, 0), peek);
      })
      .onEnd((e) => {
        const peek = Math.max(0, areaH.value - peekHeight);
        const half = Math.round(areaH.value * HALF_FRACTION);
        const projected = ty.value + e.velocityY * 0.12;
        const stops: { v: number; d: SheetDetent }[] = [
          { v: 0, d: 'full' },
          { v: half, d: 'half' },
          { v: peek, d: 'peek' },
        ];
        let best = stops[0];
        for (const s of stops) {
          if (Math.abs(s.v - projected) < Math.abs(best.v - projected)) best = s;
        }
        ty.value = withTiming(best.v, ANIM);
        runOnJS(report)(best.d);
      });

    const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: ty.value }] }));

    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none" onLayout={onLayout}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.sheet,
            { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
            sheetStyle,
          ]}
        >
          <GestureDetector gesture={pan}>
            <View style={styles.grab}>
              <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
              {header}
            </View>
          </GestureDetector>
          <View style={styles.body}>{children}</View>
        </Animated.View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
    overflow: 'hidden',
  },
  grab: { paddingTop: 8, paddingBottom: 6 },
  handle: { width: 40, height: 4, borderRadius: 999, alignSelf: 'center', marginBottom: 8 },
  body: { flex: 1 },
});
