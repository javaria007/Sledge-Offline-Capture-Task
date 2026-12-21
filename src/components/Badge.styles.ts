import { StyleSheet } from 'react-native';
import { fontSize, fontWeight, radius, spacing } from '../theme';

export const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs - 1,
    borderRadius: radius.md,
  },
  text: { fontSize: fontSize.xs, fontWeight: fontWeight.bold },
});
