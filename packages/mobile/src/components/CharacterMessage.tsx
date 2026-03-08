import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Spacing, Typography } from '../theme/purple';
import type { Message } from '../types';

interface Props {
  message: Message;
}

function getAvatarColor(name: string): string {
  const hue = (name.charCodeAt(0) + (name.charCodeAt(1) ?? 0)) % 60;
  return `hsl(${260 + hue}, 65%, 45%)`;
}

const CharacterMessage = memo(({ message }: Props) => {
  const isNarrator = message.role === 'narrator';

  if (isNarrator) {
    return (
      <View style={styles.narratorContainer}>
        <View style={styles.narratorBar} />
        <Text style={styles.narratorText}>「{message.content}」</Text>
      </View>
    );
  }

  const name = message.characterName ?? '角色';
  const initial = name.charAt(0);
  const avatarBg = getAvatarColor(name);

  return (
    <View style={styles.row}>
      {/* Avatar */}
      <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
        <Text style={styles.avatarText}>{initial}</Text>
      </View>

      {/* Bubble */}
      <View style={styles.bubbleWrapper}>
        <Text style={styles.characterName}>{name}</Text>
        <View style={styles.bubble}>
          <Text style={styles.messageText}>{message.content}</Text>
        </View>
        <Text style={styles.timestamp}>{formatTime(message.createdAt)}</Text>
      </View>
    </View>
  );
});

CharacterMessage.displayName = 'CharacterMessage';
export default CharacterMessage;

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.secondary,
    flexShrink: 0,
  },
  avatarText: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.bold,
    color: '#FFFFFF',
  },
  bubbleWrapper: {
    maxWidth: '74%',
    gap: 2,
  },
  characterName: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.secondary,
    fontWeight: Typography.fontWeights.semibold,
    marginBottom: 2,
    marginLeft: 2,
  },
  bubble: {
    backgroundColor: '#2E1D4E',
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  messageText: {
    fontSize: Typography.fontSizes.md,
    color: Colors.text,
    lineHeight: 22,
  },
  timestamp: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.placeholder,
    marginTop: 2,
    marginLeft: 2,
  },
  narratorContainer: {
    flexDirection: 'row',
    marginVertical: Spacing.sm,
    marginHorizontal: Spacing.lg,
    backgroundColor: Colors.narratorBubble,
    borderRadius: 8,
    overflow: 'hidden',
  },
  narratorBar: {
    width: 3,
    backgroundColor: Colors.accent,
  },
  narratorText: {
    flex: 1,
    fontSize: Typography.fontSizes.sm,
    color: Colors.narratorText,
    fontStyle: 'italic',
    lineHeight: 22,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
});
