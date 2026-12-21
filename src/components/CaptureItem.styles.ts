import { StyleSheet } from 'react-native';
import { colors, fontSize, fontWeight, radius, shadow, sizes, spacing } from '../theme';

export const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.md,
    borderLeftWidth: 4, // colour = sync state, readable at a glance
    ...shadow,
  },
  thumb: {
    width: sizes.thumb,
    height: sizes.thumb,
    borderRadius: radius.md,
    backgroundColor: colors.placeholder,
  },
  thumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  body: { flex: 1, justifyContent: 'center', gap: spacing.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  right: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { fontSize: fontSize.lg, fontWeight: fontWeight.medium, color: colors.text },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  meta: { fontSize: fontSize.sm, color: colors.textMuted },
  error: { fontSize: fontSize.sm, color: colors.danger },
  retry: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    backgroundColor: colors.danger,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 2,
    borderRadius: radius.pill,
    marginTop: spacing.xs,
  },
  retryText: { color: colors.onPrimary, fontSize: fontSize.sm, fontWeight: fontWeight.medium },
});