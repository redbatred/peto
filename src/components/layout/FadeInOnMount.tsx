import React, { useEffect } from 'react';
import { ViewProps } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';

interface FadeInOnMountProps extends ViewProps {
  /** Delay before the entrance starts, in ms. Stagger items by bumping this. */
  delay?: number;
  /** Entrance duration, in ms. */
  duration?: number;
  /** How far below its resting position the view starts, in px. */
  offsetY?: number;
  /** How far to the side the view starts, in px (positive = from the right). */
  offsetX?: number;
}

/**
 * Mount entrance (fade + slide) driven by an explicit shared value.
 *
 * The opacity fade is applied in DARK mode only. In LIGHT mode the view stays
 * fully opaque and merely slides into place. The reason: every card/button
 * carries a soft dark shadow in light mode. While a shadowed view is
 * semi-transparent mid-fade it no longer occludes its own rectangular drop
 * shadow, so the shadow bleeds through the rounded corners as a dark halo that
 * "comes in" with the element. Keeping the element opaque (slide-only) removes
 * the semi-transparent frames entirely, so no shadow ever shows. Dark mode keeps
 * the fade because its shadow tokens are negligible, so there is nothing to leak.
 *
 * Deliberately avoids Reanimated layout animations (`entering={...}`), which
 * composite offscreen and reintroduce the same shadow flash.
 */
export const FadeInOnMount: React.FC<FadeInOnMountProps> = ({
  delay = 0,
  duration = 400,
  offsetY = 16,
  offsetX = 0,
  style,
  children,
  ...rest
}) => {
  const theme = useTheme();
  const fadeOpacity = theme.mode === 'dark';
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withTiming(1, { duration, easing: Easing.out(Easing.cubic) }),
    );
  }, [delay, duration, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: fadeOpacity ? progress.value : 1,
    transform: [
      { translateY: (1 - progress.value) * offsetY },
      { translateX: (1 - progress.value) * offsetX },
    ],
  }));

  return (
    <Animated.View style={[style, animatedStyle]} {...rest}>
      {children}
    </Animated.View>
  );
};
