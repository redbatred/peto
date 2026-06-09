import React, { useRef, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/typography/AppText';

const DISMISS_DISTANCE = 130;
const DISMISS_VELOCITY = 1000;
const DRAG_RANGE = 260;
const MAX_SCALE = 3;

interface Props {
  images: string[];
  initialIndex?: number;
  onClose: () => void;
}

/** One pinch/double-tap/pan zoomable page. Reports zoom state so the pager and
 * the dismiss gesture can stand down while a photo is zoomed in. */
const ZoomablePage: React.FC<{
  uri: string;
  width: number;
  zoomed: boolean;
  onZoomChange: (z: boolean) => void;
  onTap: () => void;
}> = ({ uri, width, zoomed, onZoomChange, onTap }) => {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);

  const reset = () => {
    'worklet';
    scale.value = withTiming(1);
    savedScale.value = 1;
    tx.value = withTiming(0);
    ty.value = withTiming(0);
    savedTx.value = 0;
    savedTy.value = 0;
    runOnJS(onZoomChange)(false);
  };

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      scale.value = Math.min(MAX_SCALE, Math.max(1, savedScale.value * e.scale));
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      if (scale.value <= 1.02) reset();
      else runOnJS(onZoomChange)(true);
    });

  const panZoom = Gesture.Pan()
    .enabled(zoomed)
    .onUpdate((e) => {
      tx.value = savedTx.value + e.translationX;
      ty.value = savedTy.value + e.translationY;
    })
    .onEnd(() => {
      savedTx.value = tx.value;
      savedTy.value = ty.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDistance(14)
    .onEnd(() => {
      if (scale.value > 1.02) reset();
      else {
        scale.value = withTiming(2.5);
        savedScale.value = 2.5;
        runOnJS(onZoomChange)(true);
      }
    });

  // A real tap only: a horizontal swipe between photos moves far past this, so
  // it never counts as a tap (which would otherwise close the viewer).
  const singleTap = Gesture.Tap()
    .numberOfTaps(1)
    .maxDistance(12)
    .onEnd(() => runOnJS(onTap)());

  const gesture = Gesture.Race(
    Gesture.Simultaneous(pinch, panZoom),
    Gesture.Exclusive(doubleTap, singleTap),
  );

  const imgStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View style={[styles.page, { width }]}>
        <Animated.Image source={{ uri }} style={[styles.image, imgStyle]} resizeMode="contain" />
      </View>
    </GestureDetector>
  );
};

/**
 * Fullscreen photo gallery: swipe horizontally between images (WhatsApp album
 * style), pinch or double-tap to zoom, and drag down to dismiss. While a photo
 * is zoomed, paging and the dismiss gesture pause so you can pan around it.
 */
export const MediaGalleryViewerModal: React.FC<Props> = ({ images, initialIndex = 0, onClose }) => {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const ty = useSharedValue(0);
  const [index, setIndex] = useState(initialIndex);
  const [zoomed, setZoomed] = useState(false);

  const pagerGesture = useRef(Gesture.Native()).current;

  const pan = Gesture.Pan()
    .enabled(!zoomed)
    .activeOffsetY([-18, 18])
    .simultaneousWithExternalGesture(pagerGesture)
    .onUpdate((e) => {
      if (Math.abs(e.translationY) > Math.abs(e.translationX)) ty.value = e.translationY;
    })
    .onEnd((e) => {
      // Only a vertical-dominant drag may dismiss, so a horizontal swipe between
      // photos (even a slightly diagonal flick) never closes the viewer.
      const verticalDominant = Math.abs(e.translationY) > Math.abs(e.translationX);
      const past = Math.abs(e.translationY) > DISMISS_DISTANCE || Math.abs(e.velocityY) > DISMISS_VELOCITY;
      if (verticalDominant && past) {
        const dir = e.translationY >= 0 ? 1 : -1;
        ty.value = withTiming(dir * 1200, { duration: 220 }, (finished) => {
          if (finished) runOnJS(onClose)();
        });
      } else {
        ty.value = withTiming(0, { duration: 160 });
      }
    });

  const backdropStyle = useAnimatedStyle(() => {
    const d = Math.min(Math.abs(ty.value), DRAG_RANGE);
    return { opacity: 1 - (d / DRAG_RANGE) * 0.9 };
  });
  const contentStyle = useAnimatedStyle(() => {
    const d = Math.min(Math.abs(ty.value), DRAG_RANGE);
    return { transform: [{ translateY: ty.value }, { scale: 1 - (d / DRAG_RANGE) * 0.14 }] };
  });

  const safeInitial = Math.min(Math.max(initialIndex, 0), Math.max(images.length - 1, 0));

  return (
    <Modal transparent visible statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]} pointerEvents="none" />

        <GestureDetector gesture={pan}>
          <Animated.View style={[styles.fill, contentStyle]}>
            <GestureDetector gesture={pagerGesture}>
              <FlatList
                data={images}
                keyExtractor={(u, i) => `${i}-${u}`}
                horizontal
                pagingEnabled
                scrollEnabled={!zoomed}
                showsHorizontalScrollIndicator={false}
                initialScrollIndex={safeInitial}
                getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
                onMomentumScrollEnd={(e) =>
                  setIndex(Math.round(e.nativeEvent.contentOffset.x / width))
                }
                renderItem={({ item }) => (
                  <ZoomablePage
                    uri={item}
                    width={width}
                    zoomed={zoomed}
                    onZoomChange={setZoomed}
                    onTap={onClose}
                  />
                )}
              />
            </GestureDetector>
          </Animated.View>
        </GestureDetector>

        <View style={[styles.topBar, { top: insets.top + 8 }]} pointerEvents="box-none">
          {images.length > 1 ? (
            <View style={styles.counter}>
              <AppText variant="caption" style={styles.counterText}>
                {index + 1} / {images.length}
              </AppText>
            </View>
          ) : (
            <View />
          )}
          <Pressable onPress={onClose} hitSlop={12} style={styles.close} accessibilityRole="button" accessibilityLabel="Close">
            <Feather name="x" size={24} color="#fff" />
          </Pressable>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  backdrop: { backgroundColor: '#000' },
  page: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  counter: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  counterText: { color: '#fff', fontWeight: '600' },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
