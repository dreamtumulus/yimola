import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Alert,
} from 'react-native';
import { Colors, Spacing, Typography } from '../theme/purple';

interface QuickAction {
  icon: string;
  label: string;
  onPress: () => void;
  color?: string;
}

interface Props {
  onCreateCharacter: () => void;
  onSummonCharacter: () => void;
  onStartScenario: () => void;
  onImportCard: () => void;
}

const QuickActions: React.FC<Props> = ({
  onCreateCharacter,
  onSummonCharacter,
  onStartScenario,
  onImportCard,
}) => {
  const [expanded, setExpanded] = useState(false);
  const animation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(animation, {
      toValue: expanded ? 1 : 0,
      useNativeDriver: true,
      tension: 80,
      friction: 10,
    }).start();
  }, [expanded]);

  const actions: QuickAction[] = [
    {
      icon: '🎭',
      label: '创建角色',
      onPress: () => { setExpanded(false); onCreateCharacter(); },
      color: Colors.primary,
    },
    {
      icon: '✨',
      label: '召唤角色',
      onPress: () => { setExpanded(false); onSummonCharacter(); },
      color: '#5B21B6',
    },
    {
      icon: '📖',
      label: '开始剧本',
      onPress: () => { setExpanded(false); onStartScenario(); },
      color: '#6D28D9',
    },
    {
      icon: '📥',
      label: '导入角色卡',
      onPress: () => { setExpanded(false); onImportCard(); },
      color: '#4C1D95',
    },
  ];

  return (
    <View style={styles.container}>
      {/* Action items — rendered above the trigger button */}
      {expanded && (
        <View style={styles.actionsContainer}>
          {actions.map((action, index) => {
            const itemAnim = animation.interpolate({
              inputRange: [0, 1],
              outputRange: [20, 0],
            });
            return (
              <Animated.View
                key={action.label}
                style={[
                  styles.actionItemWrapper,
                  {
                    opacity: animation,
                    transform: [{ translateY: itemAnim }],
                  },
                ]}
              >
                <TouchableOpacity
                  style={styles.actionItem}
                  onPress={action.onPress}
                  activeOpacity={0.8}
                >
                  <Text style={styles.actionLabel}>{action.label}</Text>
                  <View style={[styles.actionIcon, { backgroundColor: action.color }]}>
                    <Text style={styles.actionIconText}>{action.icon}</Text>
                  </View>
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </View>
      )}

      {/* Trigger button */}
      <TouchableOpacity
        style={[styles.triggerBtn, expanded && styles.triggerBtnActive]}
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.8}
      >
        <Animated.Text
          style={[
            styles.triggerIcon,
            {
              transform: [{
                rotate: animation.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', '45deg'],
                }),
              }],
            },
          ]}
        >
          +
        </Animated.Text>
      </TouchableOpacity>

      {/* Backdrop to close */}
      {expanded && (
        <TouchableOpacity
          style={styles.backdrop}
          onPress={() => setExpanded(false)}
          activeOpacity={1}
        />
      )}
    </View>
  );
};

export default QuickActions;

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: -1000,
    left: -1000,
    right: -1000,
    bottom: -1000,
    zIndex: -1,
  },
  actionsContainer: {
    position: 'absolute',
    bottom: 52,
    right: 0,
    gap: Spacing.sm,
    zIndex: 10,
  },
  actionItemWrapper: {
    alignItems: 'flex-end',
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    paddingVertical: Spacing.sm,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  actionLabel: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.text,
    fontWeight: Typography.fontWeights.medium,
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconText: {
    fontSize: 18,
  },
  triggerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  triggerBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  triggerIcon: {
    fontSize: 24,
    color: Colors.text,
    lineHeight: 28,
    fontWeight: Typography.fontWeights.bold,
  },
});
