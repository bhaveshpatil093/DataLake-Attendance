import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../utils/theme';

export default function Pill({ label, variant = 'neutral', style }) {
  const isGreen = variant === 'green';
  const isAmber = variant === 'amber';
  const isRed = variant === 'red';
  
  let pillStyle = styles.pillNeutral;
  let textStyle = styles.textNeutral;

  if (isGreen) {
    pillStyle = styles.pillGreen;
    textStyle = styles.textGreen;
  } else if (isAmber) {
    pillStyle = styles.pillAmber;
    textStyle = styles.textAmber;
  } else if (isRed) {
    pillStyle = styles.pillRed;
    textStyle = styles.textRed;
  }

  return (
    <View style={[styles.pill, pillStyle, style]}>
      <Text style={[styles.text, textStyle]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingVertical: theme.spacing.xs, // 2px
    paddingHorizontal: theme.spacing.md, // 8px
    borderRadius: theme.radius.full, // 9999px
    alignSelf: 'flex-start', // Ensures the pill only takes up the width of its content
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillGreen: {
    backgroundColor: theme.colors.primaryEmerald,
  },
  pillAmber: {
    backgroundColor: theme.colors.amberLight, // amber-100
  },
  pillRed: {
    backgroundColor: theme.colors.dangerLight, // rose-100
  },
  pillNeutral: {
    backgroundColor: theme.colors.canvasSoft,
  },
  text: {
    ...theme.typography.micro, // 12px
  },
  textGreen: {
    color: theme.colors.ink,
  },
  textAmber: {
    color: theme.colors.amberFg, // amber-600
  },
  textRed: {
    color: theme.colors.danger, // rose-600
  },
  textNeutral: {
    color: theme.colors.ink,
  },
});
