import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DrawerNavigationProp } from '@react-navigation/drawer';
import { StackNavigationProp } from '@react-navigation/stack';
import { useNavigation } from '@react-navigation/native';
import { Colors, Spacing, Typography } from '../theme/purple';
import { useChatStore } from '../stores/chatStore';
import { charactersApi, conversationsApi, scenariosApi } from '../services/api';
import type { Character, Scenario, DrawerParamList, RootStackParamList } from '../types';

interface Props {
  navigation: DrawerNavigationProp<DrawerParamList, 'Home'>;
}

export default function HomeScreen({ navigation }: Props) {
  const rootNav = useNavigation<StackNavigationProp<RootStackParamList>>();

  const hostName = useChatStore((s) => s.hostName);
  const fetchHostName = useChatStore((s) => s.fetchHostName);
  const conversations = useChatStore((s) => s.conversations);
  const setActiveConversation = useChatStore((s) => s.setActiveConversation);
  const setActiveCharacter = useChatStore((s) => s.setActiveCharacter);
  const setCharactersInStore = useChatStore((s) => s.setCharacters);

  const [characters, setCharacters] = useState<Character[]>([]);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [loadingChars, setLoadingChars] = useState(true);
  const [loadingScenarios, setLoadingScenarios] = useState(true);
  const [summoning, setSummoning] = useState<string | null>(null);

  // last message preview from latest conversation
  const lastConv = conversations[0];
  const lastMsgPreview = lastConv?.lastMessage?.content
    ? lastConv.lastMessage.content.slice(0, 60) + (lastConv.lastMessage.content.length > 60 ? '...' : '')
    : '点击开始与大管家对话';

  useEffect(() => {
    fetchHostName();
    loadData();
  }, []);

  const loadData = useCallback(async () => {
    try {
      const chars = await charactersApi.list();
      setCharacters(chars);
      setCharactersInStore(chars);
    } catch {
      // ignore
    } finally {
      setLoadingChars(false);
    }
    try {
      const scenes = await scenariosApi.list();
      setScenarios(scenes);
    } catch {
      // ignore
    } finally {
      setLoadingScenarios(false);
    }
  }, []);

  const handleHostChat = () => {
    // Navigate to chat with no specific character (host mode)
    setActiveCharacter(null);
    if (lastConv) {
      setActiveConversation(lastConv.id);
      navigation.navigate('Chat', { conversationId: lastConv.id });
    } else {
      setActiveConversation(null);
      navigation.navigate('Chat', { conversationId: undefined });
    }
  };

  const handleCharacterTap = async (character: Character) => {
    setSummoning(character.id);
    try {
      const conv = await conversationsApi.create({
        title: `与 ${character.name} 的对话`,
        characterId: character.id,
      });
      await conversationsApi.summon(conv.id, character.id);
      useChatStore.getState().addConversation(conv);
      useChatStore.getState().setActiveConversation(conv.id);
      setActiveCharacter(character);
      navigation.navigate('Chat', { conversationId: conv.id });
    } catch (err: any) {
      Alert.alert('出错了', err.message ?? '无法开始对话');
    } finally {
      setSummoning(null);
    }
  };

  const handleImportCard = () => {
    Alert.alert(
      '导入角色卡',
      '支持 SillyTavern V2 格式（JSON / PNG）',
      [
        { text: '选择 JSON 文件', onPress: () => Alert.alert('提示', '请通过分享功能将 JSON 文件发送到 Yimola') },
        { text: '选择 PNG 图片', onPress: () => Alert.alert('提示', '请通过分享功能将角色卡 PNG 发送到 Yimola') },
        { text: '取消', style: 'cancel' },
      ],
    );
  };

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
        <Text style={styles.headerTitle}>首页</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>

        {/* ── Section 1: AI 大管家 ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🤖 AI 大管家</Text>
          <TouchableOpacity style={styles.hostCard} onPress={handleHostChat} activeOpacity={0.85}>
            <View style={styles.hostAvatarWrap}>
              <View style={styles.hostAvatar}>
                <Text style={styles.hostAvatarText}>✦</Text>
              </View>
              <View style={styles.onlineDot} />
            </View>
            <View style={styles.hostInfo}>
              <View style={styles.hostNameRow}>
                <Text style={styles.hostName}>{hostName}</Text>
                <View style={styles.onlineBadge}>
                  <Text style={styles.onlineBadgeText}>在线</Text>
                </View>
              </View>
              <Text style={styles.hostLastMsg} numberOfLines={2}>{lastMsgPreview}</Text>
            </View>
            <Text style={styles.cardArrow}>›</Text>
          </TouchableOpacity>
        </View>

        {/* ── Section 2: 我的角色 ── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>🎭 我的角色</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Characters')} activeOpacity={0.7}>
              <Text style={styles.sectionAction}>全部</Text>
            </TouchableOpacity>
          </View>

          {loadingChars ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={Colors.primary} />
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.charScroll}
            >
              {characters.map((char) => {
                const hue = char.name.charCodeAt(0) % 60;
                const bg = `hsl(${260 + hue}, 65%, 45%)`;
                const isLoading = summoning === char.id;
                return (
                  <TouchableOpacity
                    key={char.id}
                    style={styles.charCard}
                    onPress={() => handleCharacterTap(char)}
                    activeOpacity={0.8}
                    disabled={!!summoning}
                  >
                    <View style={[styles.charAvatar, { backgroundColor: bg }]}>
                      {isLoading
                        ? <ActivityIndicator size="small" color="#FFF" />
                        : <Text style={styles.charAvatarText}>{char.name.charAt(0)}</Text>
                      }
                    </View>
                    <Text style={styles.charName} numberOfLines={1}>{char.name}</Text>
                  </TouchableOpacity>
                );
              })}
              {/* '+' button */}
              <TouchableOpacity
                style={styles.charAddCard}
                onPress={() => rootNav.navigate('CharacterCreate')}
                activeOpacity={0.8}
              >
                <Text style={styles.charAddIcon}>+</Text>
                <Text style={styles.charAddLabel}>创建</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>

        {/* ── Section 3: 我的剧本 ── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>📖 我的剧本</Text>
            <TouchableOpacity onPress={handleImportCard} activeOpacity={0.7}>
              <Text style={styles.sectionAction}>导入角色卡</Text>
            </TouchableOpacity>
          </View>

          {loadingScenarios ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={Colors.primary} />
            </View>
          ) : scenarios.length === 0 ? (
            <View style={styles.emptyScenario}>
              <Text style={styles.emptyScenarioText}>暂无剧本，点击右上角「导入角色卡」开始</Text>
            </View>
          ) : (
            scenarios.map((scene) => (
              <TouchableOpacity
                key={scene.id}
                style={styles.scenarioItem}
                onPress={() => navigation.navigate('Scenarios')}
                activeOpacity={0.8}
              >
                <View style={styles.scenarioIcon}>
                  <Text style={styles.scenarioIconText}>📖</Text>
                </View>
                <View style={styles.scenarioInfo}>
                  <Text style={styles.scenarioTitle} numberOfLines={1}>{scene.title}</Text>
                  <Text style={styles.scenarioDesc} numberOfLines={1}>{scene.description}</Text>
                </View>
                <View style={[styles.scenarioStatus, scene.status === 'active' && styles.scenarioStatusActive]}>
                  <Text style={styles.scenarioStatusText}>
                    {scene.status === 'active' ? '进行中' : scene.status === 'paused' ? '暂停' : '已完成'}
                  </Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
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
    textAlign: 'center',
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingTop: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  section: { marginBottom: Spacing.xl },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  sectionAction: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.secondary,
    marginBottom: Spacing.sm,
  },
  // Host card
  hostCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: `${Colors.primary}44`,
    gap: Spacing.md,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  hostAvatarWrap: { position: 'relative' },
  hostAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.secondary,
  },
  hostAvatarText: {
    fontSize: 24,
    color: '#FFFFFF',
    fontWeight: Typography.fontWeights.bold,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.success,
    borderWidth: 2,
    borderColor: Colors.surface,
  },
  hostInfo: { flex: 1 },
  hostNameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: 4 },
  hostName: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Colors.text,
  },
  onlineBadge: {
    backgroundColor: `${Colors.success}22`,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: `${Colors.success}44`,
  },
  onlineBadgeText: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.success,
    fontWeight: Typography.fontWeights.medium,
  },
  hostLastMsg: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  cardArrow: { fontSize: 22, color: Colors.border },
  loadingRow: { paddingVertical: Spacing.lg, alignItems: 'center' },
  // Character scroll
  charScroll: {
    paddingVertical: Spacing.xs,
    gap: Spacing.sm,
  },
  charCard: {
    alignItems: 'center',
    gap: Spacing.xs,
    width: 72,
  },
  charAvatar: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  charAvatarText: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: '#FFFFFF',
  },
  charName: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.textSecondary,
    textAlign: 'center',
    maxWidth: 64,
  },
  charAddCard: {
    alignItems: 'center',
    gap: Spacing.xs,
    width: 72,
  },
  charAddIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: Colors.surfaceVariant,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    textAlign: 'center',
    textAlignVertical: 'center',
    fontSize: 28,
    color: Colors.placeholder,
    lineHeight: 56,
  },
  charAddLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.placeholder,
  },
  // Scenario list
  emptyScenario: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: Spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyScenarioText: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.placeholder,
    textAlign: 'center',
    lineHeight: 20,
  },
  scenarioItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
  },
  scenarioIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scenarioIconText: { fontSize: 20 },
  scenarioInfo: { flex: 1 },
  scenarioTitle: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.text,
  },
  scenarioDesc: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.placeholder,
    marginTop: 2,
  },
  scenarioStatus: {
    backgroundColor: Colors.surfaceVariant,
    borderRadius: 8,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  scenarioStatusActive: {
    backgroundColor: `${Colors.primary}22`,
    borderColor: `${Colors.primary}44`,
  },
  scenarioStatusText: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.textSecondary,
  },
});
