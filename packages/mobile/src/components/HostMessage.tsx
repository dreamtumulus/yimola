import React, { memo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors, Spacing, Typography } from '../theme/purple';
import type { Message } from '../types';

interface ActionButton {
  label: string;
  onPress: () => void;
}

interface Props {
  message: Message;
  actionButtons?: ActionButton[];
}

const HostMessage = memo(({ message, actionButtons }: Props) => {
  // Parse host content: may contain commentary in （...）
  const { mainText, commentary } = parseHostContent(message.content);

  return (
    <View style={styles.row}>
      {/* Host avatar */}
      <View style={styles.avatar}>
        <Text style={styles.avatarSymbol}>✦</Text>
      </View>

      <View style={styles.bubbleWrapper}>
        <Text style={styles.hostLabel}>伊莫拉</Text>

        <View style={styles.bubbleOuter}><View style={styles.bubble}>
          {mainText ? (
            <Text style={styles.mainText}>{mainText}</Text>
          ) : null}
          {commentary ? (
            <Text style={styles.commentary}>（{commentary}）</Text>
          ) : null}
        </View></View>

        {/* Action buttons when host asks for confirmation */}
        {actionButtons && actionButtons.length > 0 && (
          <View style={styles.actionRow}>
            {actionButtons.map((btn, i) => (
              <TouchableOpacity
                key={i}
                style={[styles.actionBtn, i === 0 && styles.actionBtnPrimary]}
                onPress={btn.onPress}
                activeOpacity={0.8}
              >
                <Text style={[styles.actionBtnText, i === 0 && styles.actionBtnTextPrimary]}>
                  {btn.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Text style={styles.timestamp}>{formatTime(message.createdAt)}</Text>
      </View>
    </View>
  );
});

HostMessage.displayName = 'HostMessage';
export default HostMessage;

function parseHostContent(content: string): { mainText: string; commentary: string } {
  // Extract text in （...） as commentary
  const commentaryMatch = content.match(/（([^）]+)）/);
  if (commentaryMatch) {
    const commentary = commentaryMatch[1];
    const mainText = content.replace(`（${commentary}）`, '').trim();
    return { mainText, commentary };
  }
  return { mainText: content, commentary: '' };
}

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
    borderRadius: 18,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.secondary,
    flexShrink: 0,
  },
  avatarSymbol: {
    fontSize: 16,
    color: '#FFFFFF',
  },
  bubbleWrapper: {
    maxWidth: '78%',
    gap: 2,
  },
  hostLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.primary,
    fontWeight: Typography.fontWeights.bold,
    marginBottom: 2,
    marginLeft: 2,
    letterSpacing: 0.5,
  },
  bubbleOuter: {
    flexDirection: 'row',
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    overflow: 'hidden',
  },
  bubble: {
    flex: 1,
    backgroundColor: Colors.botBubble,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderWidth: 1,
    borderColor: Colors.border,
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
    gap: Spacing.xs,
  },
  mainText: {
    fontSize: Typography.fontSizes.md,
    color: Colors.text,
    lineHeight: 22,
  },
  commentary: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.placeholder,
    fontStyle: 'italic',
    lineHeight: 20,
    opacity: 0.85,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  actionBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm - 2,
    borderRadius: 10,
    backgroundColor: Colors.surfaceVariant,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actionBtnPrimary: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  actionBtnText: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.fontWeights.medium,
  },
  actionBtnTextPrimary: {
    color: '#FFFFFF',
    fontWeight: Typography.fontWeights.semibold,
  },
  timestamp: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.placeholder,
    marginTop: 2,
    marginLeft: 2,
  },
});
