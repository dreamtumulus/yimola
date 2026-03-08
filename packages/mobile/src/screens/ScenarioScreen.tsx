import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DrawerNavigationProp } from '@react-navigation/drawer';
import { Colors, Spacing, Typography } from '../theme/purple';
import { scenariosApi } from '../services/api';
import type { Scenario, DrawerParamList } from '../types';

interface Props {
  navigation: DrawerNavigationProp<DrawerParamList, 'Scenarios'>;
}

const STATUS_CONFIG = {
  active: { label: '进行中', color: Colors.success, bg: `${Colors.success}22` },
  paused: { label: '已暂停', color: Colors.accent, bg: `${Colors.accent}22` },
  completed: { label: '已完成', color: Colors.placeholder, bg: `${Colors.placeholder}22` },
};

function ScenarioCard({
  scenario,
  onPress,
  onStart,
}: {
  scenario: Scenario;
  onPress: () => void;
  onStart: () => void;
}) {
  const status = STATUS_CONFIG[scenario.status];
  const charNames = scenario.characters.map((c) => c.name).join('、');

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={1}>{scenario.title}</Text>
        <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
          <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
        </View>
      </View>

      <Text style={styles.cardDesc} numberOfLines={2}>{scenario.description}</Text>

      {scenario.characters.length > 0 && (
        <View style={styles.charRow}>
          <Text style={styles.charLabel}>角色：</Text>
          <Text style={styles.charNames} numberOfLines={1}>{charNames}</Text>
        </View>
      )}

      <View style={styles.cardFooter}>
        <Text style={styles.dateText}>
          {new Date(scenario.createdAt).toLocaleDateString('zh-CN')}
        </Text>
        {scenario.status !== 'completed' && (
          <TouchableOpacity
            style={[
              styles.startBtn,
              scenario.status === 'active' && styles.startBtnActive,
            ]}
            onPress={onStart}
            activeOpacity={0.8}
          >
            <Text style={styles.startBtnText}>
              {scenario.status === 'active' ? '继续' : '开始'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
}

export default function ScenarioScreen({ navigation }: Props) {
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await scenariosApi.list();
      setScenarios(data);
    } catch {
      Alert.alert('错误', '加载剧本失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, []);

  const handleStart = async (scenario: Scenario) => {
    try {
      await scenariosApi.start(scenario.id);
      Alert.alert('成功', `剧本「${scenario.title}」已开始，快去聊天吧！`);
      navigation.navigate('Chat', { conversationId: undefined });
    } catch {
      Alert.alert('错误', '启动剧本失败');
    }
  };

  const activeCount = scenarios.filter((s) => s.status === 'active').length;
  const completedCount = scenarios.filter((s) => s.status === 'completed').length;

  return (
    <View style={styles.root}>
      <StatusBar style="light" backgroundColor={Colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.menuBtn}
          onPress={() => navigation.openDrawer()}
          activeOpacity={0.7}
        >
          <Text style={styles.menuIcon}>☰</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>剧本演绎</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => Alert.alert('提示', '创建剧本功能即将上线')}
          activeOpacity={0.7}
        >
          <Text style={styles.addIcon}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Stats */}
      {scenarios.length > 0 && (
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statNum}>{scenarios.length}</Text>
            <Text style={styles.statLabel}>全部</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={[styles.statNum, { color: Colors.success }]}>{activeCount}</Text>
            <Text style={styles.statLabel}>进行中</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={[styles.statNum, { color: Colors.placeholder }]}>{completedCount}</Text>
            <Text style={styles.statLabel}>已完成</Text>
          </View>
        </View>
      )}

      {/* Content */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : scenarios.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyEmoji}>📖</Text>
          <Text style={styles.emptyTitle}>暂无剧本</Text>
          <Text style={styles.emptySubtitle}>
            点击右上角 + 创建你的第一个剧本演绎
          </Text>
        </View>
      ) : (
        <FlatList
          data={scenarios}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ScenarioCard
              scenario={item}
              onPress={() => {}}
              onStart={() => handleStart(item)}
            />
          )}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 54 : 44,
    paddingBottom: Spacing.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  menuBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIcon: { fontSize: 18, color: Colors.text },
  headerTitle: {
    flex: 1,
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Colors.text,
    marginLeft: Spacing.md,
  },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addIcon: { fontSize: 22, color: '#FFFFFF', lineHeight: 24 },
  stats: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.md,
    marginTop: Spacing.md,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    alignItems: 'center',
  },
  stat: { flex: 1, alignItems: 'center' },
  statNum: {
    fontSize: Typography.fontSizes.xxl,
    fontWeight: Typography.fontWeights.bold,
    color: Colors.text,
  },
  statLabel: { fontSize: Typography.fontSizes.xs, color: Colors.placeholder, marginTop: 2 },
  statDivider: { width: 1, height: 32, backgroundColor: Colors.border },
  list: { padding: Spacing.md },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  cardTitle: {
    flex: 1,
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.text,
  },
  statusBadge: {
    borderRadius: 8,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  statusText: { fontSize: Typography.fontSizes.xs, fontWeight: Typography.fontWeights.semibold },
  cardDesc: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  charRow: { flexDirection: 'row', alignItems: 'center' },
  charLabel: { fontSize: Typography.fontSizes.xs, color: Colors.placeholder },
  charNames: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Colors.accent,
    fontWeight: Typography.fontWeights.medium,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.xs,
  },
  dateText: { fontSize: Typography.fontSizes.xs, color: Colors.placeholder },
  startBtn: {
    backgroundColor: Colors.surfaceVariant,
    borderRadius: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  startBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  startBtnText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.text,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  emptyEmoji: { fontSize: 52 },
  emptyTitle: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.text,
  },
  emptySubtitle: {
    fontSize: Typography.fontSizes.md,
    color: Colors.placeholder,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
    lineHeight: 22,
  },
});
