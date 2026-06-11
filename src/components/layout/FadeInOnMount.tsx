import React, { useEffect } from 'react';
import { ViewProps } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

interface FadeInOnMountProps extends ViewProps {
  /** Delay before the entrance starts, in ms. Stagger sections by bumping this. */
  delay?: number;
  /** Entrance duration, in ms. */
  duration?: number;
  /** How far below its resting position the view starts, in px. */
  offsetY?: number;
}

/**
 * Fade + slide-up entrance driven by an explicit shared value.
 *
 * Deliberately does NOT use Reanimated layout animations (`entering={...}`).
 * Layout animations composite the view offscreen for one or more frames; on a
 * card that carries a shadow/elevation this paints the shadow against an empty
 * buffer, which flashes as a dark halo on first render in light mode (dark mode
 * hides it because the small shadow tokens are transparent there). Animating a
 * shared value in place avoids that snapshot entirely, so shadowed cards animate
 * in cleanly on both themes.
 */
export const FadeInOnMount: React.FC<FadeInOnMountProps> = ({
  delay = 0,
  duration = 400,
  offsetY = 16,
  style,
  children,
  ...rest
}) => {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withTiming(1, { duration, easing: Easing.out(Easing.cubic) }),
    );
  }, [delay, duration, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * offsetY }],
  }));

  return (
    <Animated.View style={[style, animatedStyle]} {...rest}>
      {children}
    </Animated.View>
  );
};
