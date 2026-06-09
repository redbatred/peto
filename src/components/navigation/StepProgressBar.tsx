import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface StepConfig {
  /** Short label shown below the icon */
  label: string;
  /**
   * Called with the resolved icon color (white when active/done, muted when
   * inactive). Return any React node - typically a Feather or FontAwesome5 icon.
   */
  renderIcon: (color: string) => React.ReactNode;
}

interface StepProgressBarProps {
  steps: StepConfig[];
  /** 0-based index of the currently active step */
  currentStep: number;
}

// ── Component ─────────────────────────────────────────────────────────────────

export const StepProgressBar: React.FC<StepProgressBarProps> = ({
  steps,
  currentStep,
}) => {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      {steps.map((step, index) => {
        const isDone = index < currentStep;
        const isActive = index === currentStep;
        const isActiveOrDone = isDone || isActive;
        const isLast = index === steps.length - 1;

        const iconColor = isActiveOrDone
          ? theme.colors.textOnPrimary
          : theme.colors.textSecondary;

        return (
          <React.Fragment key={index}>
            {/* Step column: icon circle + number badge + label */}
            <View style={styles.stepCol}>
              {/* Icon circle */}
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: isActiveOrDone
                      ? theme.colors.primary
                      : theme.colors.surface,
                    borderWidth: isActiveOrDone ? 0 : 1.5,
                    borderColor: theme.colors.border,
                    borderRadius: theme.radii.pill,
                  },
                ]}
              >
                {step.renderIcon(iconColor)}
              </View>

              {/* Number badge */}
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: isActive
                      ? theme.colors.primary
                      : 'transparent',
                    borderWidth: isActive ? 0 : 1.5,
                    borderColor: theme.colors.border,
                    borderRadius: theme.radii.pill,
                  },
                ]}
              >
                <AppText
                  variant="caption"
                  style={{
                    color: isActive
                      ? theme.colors.textOnPrimary
                      : theme.colors.textSecondary,
                    fontSize: 10,
                    lineHeight: 14,
                    fontWeight: '700',
                  }}
                >
                  {index + 1}
                </AppText>
              </View>

              {/* Label */}
              <AppText
                variant="caption"
                align="center"
                numberOfLines={1}
                style={{
                  color: isActive
                    ? theme.colors.primary
                    : theme.colors.textSecondary,
                  fontWeight: isActive ? '600' : '400',
                  marginTop: 4,
                }}
              >
                {step.label}
              </AppText>
            </View>

            {/* Dashed connector between steps */}
            {!isLast && (
              <View
                style={[styles.connector, { borderColor: theme.colors.border }]}
              />
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 4,
  },
  stepCol: {
    alignItems: 'center',
    width: 64,
  },
  iconCircle: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  connector: {
    flex: 1,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    marginTop: 24,
  },
});
