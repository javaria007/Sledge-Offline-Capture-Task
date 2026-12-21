import React from 'react';
import { Text, View } from 'react-native';
import { styles } from './Badge.styles';

/** Small coloured pill. Used for sync state and for ONLINE/OFFLINE. */
export function Badge({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: fg }]}>{label}</Text>
    </View>
  );
}
