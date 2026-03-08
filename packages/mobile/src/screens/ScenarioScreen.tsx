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
  Modal,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DrawerNavigationProp } from '@react-navigation/drawer';
import { Colors, Spacing, Typography } from '../theme/purple';
import { scenariosApi, charactersApi } from '../services/api';
import { useChatStore } from '../stores/chatStore';
import type { Scenario, Character, DrawerParamList } from '../types';

interface Props {
  navigation: DrawerNavigationProp<DrawerParamList, 'Scenarios'>;
}

const STATUS_CONFIG = {
  active: { label: '进行中', color: Colors.success, bg: `${Colors.success}22` },
  paused: { label: '已暂停', color: Colors.accent, bg: `${Colors.accent}22` },
  completed: { label: '已完成', color: Colors.placeholder, bg: `${Colors.placeholder}22` },
};

// ─── Create Scenario Modal ────────────────────────────────────────────────────

interface CreateModalProps {
  visible: boolean;
  onClose: () => void;
  onCreated: (scenario: Scenario) => void;
}

function CreateScenarioModal({ visible, onClose, onCreated }: CreateModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [worldInfo, setWorldInfo] = useState('');
  const [availableChars, setAvailableChars] = useState<Character[]>([]);
  const [selectedCharIds, setSelectedCharIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingChars, setLoadingChars] = useState(true);

  useEffect(() => {
    if (visible) {
      setLoadingChars(true);
      charactersApi.list()
        .then(setAvailableChars)
        .catch(() => {})
        .finally(() => setLoadingChars(false));
    }
  }, [visible]);

  const toggleChar = (id: string) => {
    setSelectedCharIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleCreate = async () => {
    if (!title.trim()) {
      Alert.alert('提示', '请输入剧本标题');
      return;
    }
    setLoading(true);
    try {
      const scenario = await scenariosApi.create({
        title: title.trim(),
        description: description.trim(),
        characterIds: selectedCharIds,
        worldInfo: worldInfo.trim() || undefined,
      });
      onCreated(scenario);
      setTitle(''); setDescription(''); setWorldInfo(''); setSelectedCharIds([]);
      onClose();
    } catch (err: any) {
      Alert.alert('创建失败', err.message ?? '请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={mStyles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={mStyles.header}>
          <TouchableOpacity onPress={onClose} activeOpacity={0.7}>
            <Text style={mStyles.cancel}>取消</Text>
          </TouchableOpacity>
          <Text style={mStyles.title}>创建剧本</Text>
          <TouchableOpacity onPress={handleCreate} disabled={loading} activeOpacity={0.7}>
            {loading
              ? <ActivityIndicator size="small" color={Colors.secondary} />
              : <Text style={mStyles.confirm}>创建</Text>
            }
          </TouchableOpacity>
        </View>

        <ScrollView style={mStyles.scroll} showsVerticalScrollIndicator={false}>
          <View style={mStyles.form}>
            <Text style={mStyles.label}>剧本标题 *</Text>
            <TextInput
              style={mStyles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="例：天龙八部·江湖恩怨"
              placeholderTextColor={Colors.placeholder}
              maxLength={50}
            />

            <Text style={mStyles.label}>剧本描述</Text>
            <TextInput
              style={[mStyles.input, mStyles.textarea]}
              value={description}
              onChangeText={setDescription}
              placeholder="描述这个剧本的世界观、背景故事..."
              placeholderTextColor={Colors.placeholder}
              multiline
              numberOfLines={4}
              maxLength={500}
            />

            <Text style={mStyles.label}>参与角色</Text>
            {loadingChars ? (
              <ActivityIndicator color={Colors.primary} style={{ marginVertical: Spacing.md }} />
            ) : availableChars.length === 0 ? (
              <Text style={mStyles.hint}>暂无角色，请先创建角色</Text>
            ) : (
              <View style={mStyles.charGrid}>
                {availableChars.map((char) => {
                  const selected = selectedCharIds.includes(char.id);
                  const hue = char.name.charCodeAt(0) % 60;
                  return (
                    <TouchableOpacity
                      key={char.id}
                      style={[mStyles.charChip, selected && mStyles.charChipSelected]}
                      onPress={() => toggleChar(char.id)}
                      activeOpacity={0.75}
                    >
                      <View style={[mStyles.chipAvatar, { backgroundColor: `hsl(${260 + hue}, 65%, 45%)` }]}>
                        <Text style={mStyles.chipAvatarText}>{char.name.charAt(0)}</Text>
                      </View>
                      <Text style={[mStyles.chipName, selected && mStyles.chipNameSelected]}>
                        {char.name}
                      </Text>
                      {selected && <Text style={mStyles.chipCheck}>✓</Text>}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <Text style={mStyles.label}>世界书 / 背景设定</Text>
            <TextInput
              style={[mStyles.input, mStyles.textarea]}
              value={worldInfo}
              onChangeText={setWorldInfo}
              placeholder="世界设定、规则、历史背景..."
              placeholderTextColor={Colors.placeholder}
              multiline
              numberOfLines={4}
              maxLength={2000}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const mStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 54 : 44,
    paddingBottom: Spacing.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  cancel: { fontSize: Typography.fontSizes.md, color: Colors.textSecondary },
  title: { fontSize: Typography.fontSizes.lg, fontWeight: Typography.fontWeights.semibold, color: Colors.text },
  confirm: { fontSize: Typography.fontSizes.md, color: Colors.secondary, fontWeight: Typography.fontWeights.semibold },
  scroll: { flex: 1 },
  form: { padding: Spacing.md, gap: Spacing.xs },
  label: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.fontWeights.medium,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  input: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    fontSize: Typography.fontSizes.md,
    color: Colors.text,
  },
  textarea: { height: 96, textAlignVertical: 'top', paddingTop: Spacing.sm + 2 },
  hint: { fontSize: Typography.fontSizes.sm, color: Colors.placeholder, fontStyle: 'italic' },
  charGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  charChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 10,
    paddingVertical: Spacing.sm - 2,
    paddingHorizontal: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.xs,
  },
  charChipSelected: { borderColor: Colors.primary, backgroundColor: `${Colors.primary}22` },
  chipAvatar: { width: 22, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  chipAvatarText: { fontSize: Typography.fontSizes.xs, fontWeight: Typography.fontWeights.bold, color: '#FFFFFF' },
  chipName: { fontSize: Typography.fontSizes.sm, color: Colors.textSecondary },
  chipNameSelected: { color: Colors.secondary },
  chipCheck: { fontSize: Typography.fontSizes.xs, color: Colors.secondary, fontWeight: Typography.fontWeights.bold },
});

// ─── Scenario Card ────────────────────────────────────────────────────────────

function ScenarioCard({
  scenario,
  onPress,
  onStart,
  onDelete,
}: {
  scenario: Scenario;
  onPress: () => void;
  onStart: () => void;
  onDelete: () => void;
}) {
  const status = STATUS_CONFIG[scenario.status];
  const charNames = scenario.characters.map((c) => c.name).join('、');

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      onLongPress={onDelete}
      activeOpacity={0.75}
      delayLongPress={500}
    >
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

      {scenario.worldInfo && (
        <View style={styles.worldInfoRow}>
          <Text style={styles.worldInfoIcon}>🌍</Text>
          <Text style={styles.worldInfoText} numberOfLines={1}>有世界书设定</Text>
        </View>
      )}

      <View style={styles.cardFooter}>
        <Text style={styles.dateText}>
          {new Date(scenario.createdAt).toLocaleDateString('zh-CN')}
        </Text>
        {scenario.status !== 'completed' && (
          <TouchableOpacity
            style={[styles.startBtn, scenario.status === 'active' && styles.startBtnActive]}
            onPress={onStart}
            activeOpacity={0.8}
          >
            <Text style={[styles.startBtnText, scenario.status === 'active' && styles.startBtnTextActive]}>
              {scenario.status === 'active' ? '▶ 继续' : '▷ 开始'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ScenarioScreen({ navigation }: Props) {
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const setActiveScenario = useChatStore((s) => s.setActiveScenario);

  const load = useCallback(async () => {
    try {
      const data = await scenariosApi.list();
      setScenarios(data);
    } catch (err: any) {
      Alert.alert('加载失败', err.message ?? '无法获取剧本列表');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, []);

  const handleStart = async (scenario: Scenario) => {
    try {
      const updated = await scenariosApi.start(scenario.id);
      setScenarios((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setActiveScenario(updated);
      Alert.alert('剧本已开始', `「${scenario.title}」正式启动！`, [
        { text: '去聊天', onPress: () => navigation.navigate('Chat', { conversationId: undefined }) },
        { text: '好的', style: 'cancel' },
      ]);
    } catch (err: any) {
      Alert.alert('启动失败', err.message ?? '请稍后重试');
    }
  };

  const handleDelete = (scenario: Scenario) => {
    Alert.alert('删除剧本', `确定删除「${scenario.title}」吗？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            await scenariosApi.delete(scenario.id);
            setScenarios((prev) => prev.filter((s) => s.id !== scenario.id));
          } catch (err: any) {
            Alert.alert('删除失败', err.message ?? '请稍后重试');
          }
        },
      },
    ]);
  };

  const activeCount = scenarios.filter((s) => s.status === 'active').length;
  const completedCount = scenarios.filter((s) => s.status === 'completed').length;

  return (
    <View style={styles.root}>
      <StatusBar style="light" backgroundColor={Colors.background} />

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
          style={styles.importBtn}
          onPress={() => Alert.alert('导入角色卡', '请选择 SillyTavern V2 格式的角色卡文件（.json / .png）', [
            { text: '选择文件', onPress: () => Alert.alert('提示', '文件选择功能即将上线') },
            { text: '取消', style: 'cancel' },
          ])}
          activeOpacity={0.7}
        >
          <Text style={styles.importBtnText}>导入角色卡</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setShowCreate(true)}
          activeOpacity={0.7}
        >
          <Text style={styles.addIcon}>+</Text>
        </TouchableOpacity>
      </View>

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

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : scenarios.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyEmoji}>📖</Text>
          <Text style={styles.emptyTitle}>暂无剧本</Text>
          <Text style={styles.emptySubtitle}>创建剧本，让多个角色在同一个世界中相遇</Text>
          <TouchableOpacity
            style={styles.emptyCreateBtn}
            onPress={() => setShowCreate(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.emptyCreateBtnText}>创建剧本</Text>
          </TouchableOpacity>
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
              onDelete={() => handleDelete(item)}
            />
          )}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}

      {!loading && scenarios.length > 0 && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => setShowCreate(true)}
          activeOpacity={0.85}
        >
          <Text style={styles.fabIcon}>+</Text>
        </TouchableOpacity>
      )}

      <CreateScenarioModal
        visible={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={(s) => setScenarios((prev) => [s, ...prev])}
      />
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
  importBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs + 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.xs,
  },
  importBtnText: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.secondary,
    fontWeight: Typography.fontWeights.semibold,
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
  list: { padding: Spacing.md, paddingBottom: 80 },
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
  statusBadge: { borderRadius: 8, paddingHorizontal: Spacing.sm, paddingVertical: 3 },
  statusText: { fontSize: Typography.fontSizes.xs, fontWeight: Typography.fontWeights.semibold },
  cardDesc: { fontSize: Typography.fontSizes.sm, color: Colors.textSecondary, lineHeight: 20 },
  charRow: { flexDirection: 'row', alignItems: 'center' },
  charLabel: { fontSize: Typography.fontSizes.xs, color: Colors.placeholder },
  charNames: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Colors.accent,
    fontWeight: Typography.fontWeights.medium,
  },
  worldInfoRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  worldInfoIcon: { fontSize: 12 },
  worldInfoText: { fontSize: Typography.fontSizes.xs, color: Colors.placeholder, fontStyle: 'italic' },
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
  startBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  startBtnText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.textSecondary,
  },
  startBtnTextActive: { color: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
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
  emptyCreateBtn: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm + 2,
  },
  emptyCreateBtnText: {
    fontSize: Typography.fontSizes.md,
    color: '#FFFFFF',
    fontWeight: Typography.fontWeights.semibold,
  },
  fab: {
    position: 'absolute',
    right: Spacing.lg,
    bottom: Platform.OS === 'ios' ? 36 : Spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
  fabIcon: {
    fontSize: 28,
    color: '#FFFFFF',
    lineHeight: 32,
    fontWeight: Typography.fontWeights.bold,
  },
});
