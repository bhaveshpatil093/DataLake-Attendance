import React from 'react';
import { View, StyleSheet } from 'react-native';
import { theme } from '../utils/theme';

export default function Card({ 
  children, 
  dark = false, 
  style, 
  accessibilityRole, 
  accessibilityLabel, 
  accessibilityHint 
}) {
  return (
    <View 
      style={[
        styles.card, 
        dark && styles.cardDark,
        style
      ]}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.canvasWhite,
    padding: theme.spacing.xxxl, // 32px
    borderRadius: theme.radius.lg, // 12px
    borderWidth: 1,
    borderColor: theme.colors.hairline, // dfdfdf
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, // 6% opacity
    shadowRadius: 3,
    elevation: 2, // Android shadow equivalent
  },
  cardDark: {
    backgroundColor: theme.colors.canvasNight, // 1c1c1c
    // Note: React Native View does not inherit text color. 
    // Text components inside a dark Card should be explicitly styled with theme.colors.canvasWhite
  },
});
