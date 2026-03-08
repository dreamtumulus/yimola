import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Spacing, Typography } from '../theme/purple';
import type { Message } from '../types';

interface Props {
  message: Message;
}

const MessageBubble = memo(({ message }: Props) => {
  const isUser = message.role === 'user';
  const isNarrator = message.role === 'narrator';
  const isSystem = message.role === 'system';

  if (isSystem) {
    return (
      <View style={styles.systemContainer}>
        <Text style={styles.systemText}>{message.content}</Text>
      </View>
    );
  }

  if (isNarrator) {
    return (
      <View style={styles.narratorContainer}>
        <Text style={styles.narratorText}>「{message.content}」</Text>
      </View>
    );
  }

  return (
    <View style={[styles.row, isUser ? styles.rowRight : styles.rowLeft]}>
      {!isUser && (
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {message.characterName ? message.characterName.charAt(0) : 'A'}
          </Text>
        </View>
      )}
      <View style={styles.bubbleWrapper}>
        {!isUser && message.characterName && (
          <Text style={styles.characterName}>{message.characterName}</Text>
        )}
        <View style={[styles.bubble, isUser ? styles.userBubble : styles.botBubble]}>
          <Text style={[styles.messageText, isUser ? styles.userText : styles.botText]}>
            {message.content}
          </Text>
        </View>
        <Text style={styles.timestamp}>
          {formatTime(message.createdAt)}
        </Text>
      </View>
      {isUser && (
        <View style={[styles.avatar, styles.userAvatar]}>
          <Text style={styles.avatarText}>You</Text>
        </View>
      )}
    </View>
  );
});

MessageBubble.displayName = 'MessageBubble';
export default MessageBubble;

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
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
  rowLeft: {
    justifyContent: 'flex-start',
  },
  rowRight: {
    justifyContent: 'flex-end',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  userAvatar: {
    backgroundColor: Colors.primary,
  },
  avatarText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.bold,
    color: Colors.text,
  },
  bubbleWrapper: {
    maxWidth: '72%',
    gap: 2,
  },
  characterName: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.accent,
    fontWeight: Typography.fontWeights.semibold,
    marginBottom: 2,
    marginLeft: Spacing.xs,
  },
  bubble: {
    borderRadius: 18,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  userBubble: {
    backgroundColor: Colors.userBubble,
    borderBottomRightRadius: 4,
  },
  botBubble: {
    backgroundColor: Colors.botBubble,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  messageText: {
    fontSize: Typography.fontSizes.md,
    lineHeight: 22,
  },
  userText: {
    color: '#FFFFFF',
  },
  botText: {
    color: Colors.text,
  },
  timestamp: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.placeholder,
    marginTop: 2,
    marginHorizontal: Spacing.xs,
  },
  narratorContainer: {
    marginVertical: Spacing.sm,
    marginHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: Colors.accent,
    backgroundColor: Colors.narratorBubble,
    borderRadius: 4,
  },
  narratorText: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.narratorText,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  systemContainer: {
    alignItems: 'center',
    marginVertical: Spacing.sm,
    paddingHorizontal: Spacing.xl,
  },
  systemText: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.placeholder,
    textAlign: 'center',
  },
});
