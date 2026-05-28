import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { theme } from '../utils/theme';

/**
 * Global app header. Shows the DataLake wordmark with emerald dot accent.
 * Supports an optional back button (showBack + onBack) and an optional right icon.
 */
export default function Header({ showBack, onBack, rightIcon, onRightPress }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.content}>
        {showBack ? (
          <TouchableOpacity
            onPress={onBack}
            style={styles.sideButton}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Feather name="arrow-left" size={24} color={theme.colors.ink} />
          </TouchableOpacity>
        ) : (
          // Placeholder so wordmark stays centred when there's no back button
          <View style={styles.sidePlaceholder} />
        )}

        <View style={styles.wordmarkRow}>
          <Text style={styles.wordmark}>DataLake</Text>
          <View style={styles.dot} />
        </View>

        {rightIcon && onRightPress ? (
          <TouchableOpacity
            onPress={onRightPress}
            style={styles.sideButton}
            accessibilityRole="button"
            accessibilityLabel={`Open ${rightIcon}`}
          >
            <Feather name={rightIcon} size={22} color={theme.colors.ink} />
          </TouchableOpacity>
        ) : (
          <View style={styles.sidePlaceholder} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.colors.canvasWhite,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.hairline,
  },
  content: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.xl,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmark: {
    fontFamily: 'Inter_500Medium',
    fontSize: 20,
    color: theme.colors.ink,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.primaryEmerald,
    marginLeft: 4,
    marginBottom: 6,
  },
  sideButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sidePlaceholder: {
    width: 36,
  },
});
