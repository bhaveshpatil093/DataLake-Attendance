import React, { useState } from 'react';
import { View, TextInput as RNTextInput, Text, StyleSheet } from 'react-native';
import { theme } from '../utils/theme';

export default function TextInput({ label, style, containerStyle, error, onFocus, onBlur, ...props }) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={[styles.container, containerStyle]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <RNTextInput
        style={[
          styles.input,
          isFocused && styles.inputFocused,
          error && styles.inputError,
          style
        ]}
        placeholderTextColor={theme.colors.inkMute}
        onFocus={(e) => {
          setIsFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setIsFocused(false);
          onBlur?.(e);
        }}
        accessibilityLabel={label || props.placeholder || 'Text Input'}
        minHeight={44}
        {...props}
      />
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: theme.spacing.md,
  },
  label: {
    ...theme.typography.caption,
    color: theme.colors.inkMute,
    marginBottom: theme.spacing.sm,
  },
  input: {
    backgroundColor: theme.colors.canvasWhite,
    color: theme.colors.ink,
    ...theme.typography.body16,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.hairline,
    minHeight: 44,
  },
  inputFocused: {
    borderColor: theme.colors.primaryEmerald,
    borderWidth: 2,
    // Reduce padding by 1px to prevent the input height/width from jumping when the border thickens
    paddingVertical: theme.spacing.md - 1,
    paddingHorizontal: theme.spacing.lg - 1,
  },
});
