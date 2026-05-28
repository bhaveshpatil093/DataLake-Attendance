import React from 'react';
import { Pressable, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { theme } from '../utils/theme';

export default function Button({
  label,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary', // 'primary' | 'outline' | 'dark' | 'link'
  style,
  accessibilityLabel,
  accessibilityHint,
}) {
  const getBackgroundStyle = (pressed) => {
    switch (variant) {
      case 'primary':
        return { backgroundColor: pressed && !loading ? theme.colors.primaryDeep : theme.colors.primaryEmerald };
      case 'outline':
        return { 
          backgroundColor: theme.colors.canvasWhite, 
          borderColor: theme.colors.hairlineStrong, 
          borderWidth: 1 
        };
      case 'dark':
        return { backgroundColor: theme.colors.canvasNight };
      case 'link':
        return { backgroundColor: 'transparent' };
      default:
        return {};
    }
  };

  const getTextStyle = (pressed) => {
    switch (variant) {
      case 'primary':
        return { color: theme.colors.ink }; // Never white text on green
      case 'outline':
        return { color: theme.colors.ink };
      case 'dark':
        return { color: theme.colors.canvasWhite };
      case 'link':
        return { 
          color: theme.colors.ink, 
          textDecorationLine: pressed && !loading ? 'underline' : 'none' 
        };
      default:
        return { color: theme.colors.ink };
    }
  };

  const getActivityIndicatorColor = () => {
    if (variant === 'dark') return theme.colors.canvasWhite;
    return theme.colors.ink;
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading }}
      style={({ pressed }) => [
        styles.buttonBase,
        getBackgroundStyle(pressed),
        disabled && styles.disabled,
        style,
      ]}
    >
      {({ pressed }) => (
        loading ? (
          <ActivityIndicator color={getActivityIndicatorColor()} size="small" />
        ) : (
          <Text style={[styles.textBase, getTextStyle(pressed)]}>
            {label}
          </Text>
        )
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  buttonBase: {
    paddingHorizontal: theme.spacing.xl, // 16px
    paddingVertical: theme.spacing.md,   // 8px
    borderRadius: theme.radius.sm,       // exactly 6px, never pill-shaped
    minHeight: 44,                       // minimum touch target 44x44
    minWidth: 44,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  textBase: {
    ...theme.typography.buttonLabel,     // Inter weight 500, size 14px
  },
  disabled: {
    opacity: 0.5,
  },
});

/*
USAGE EXAMPLE:

import Button from '../components/Button';

// Primary Button (Default)
<Button label="Submit" onPress={() => console.log('Pressed')} />

// Outline Button
<Button label="Cancel" variant="outline" onPress={() => {}} />

// Dark Button
<Button label="Proceed" variant="dark" onPress={() => {}} />

// Link Button
<Button label="Forgot Password?" variant="link" onPress={() => {}} />

// Loading Button
<Button label="Saving..." loading={true} />

// Disabled Button
<Button label="Not Allowed" disabled={true} />
*/
