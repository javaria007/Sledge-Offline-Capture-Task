import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { colors } from '../theme';
import { Capture } from '../types';
import { Badge } from './Badge';
import { styles } from './CaptureItem.styles';

interface Props {
  item: Capture;
  onRetry: (id: string) => void;
}

function CaptureItemBase({ item, onRetry }: Props) {
  const tone = colors.state[item.state];
  const showImage = item.type === 'photo' && item.filePath;

  return (
    <View style={[styles.card, { borderLeftColor: tone.fg }]}>
      {showImage ? (
        <Image source={{ uri: item.filePath! }} style={styles.thumb} />
      ) : (
        <View style={[styles.thumb, styles.thumbPlaceholder]}>
          <Text style={styles.thumbIcon}>{item.type === 'voice' ? '🎙' : '🖼'}</Text>
        </View>
      )}

      <View style={styles.body}>
        <View style={styles.row}>
          <Text style={styles.title}>{item.type === 'photo' ? 'Photo' : 'Voice note'}</Text>
          <Badge label={item.state.toUpperCase()} bg={tone.bg} fg={tone.fg} />
        </View>
        <Text style={styles.meta}>
          {new Date(item.createdAt).toLocaleTimeString()} · attempts: {item.attempts}
        </Text>
        {item.state === 'error' && item.lastError ? (
          <Text style={styles.error}>{item.lastError}</Text>
        ) : null}
        {item.state === 'error' ? (
          <Pressable style={styles.retry} onPress={() => onRetry(item.id)}>
            <Text style={styles.retryText}>Retry now</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

// Re-render only when this item's data changed.
export const CaptureItem = React.memo(CaptureItemBase, (a, b) => a.item === b.item);
