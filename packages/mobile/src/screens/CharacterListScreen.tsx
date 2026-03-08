import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
  Alert,
  TextInput,
  Animated,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DrawerNavigationProp } from '@react-navigation/drawer';
import { StackNavigationProp } from '@react-navigation/stack';
import { useNavigation } from '@react-navigation/native';
import { Colors, Spacing, Typography } from '../theme/purple';
import { charactersApi, conversationsApi } from '../services/api';
import { useChatStore } from '../stores/chatStore';
import type { Character, DrawerParamList, RootStackParamList } from '../types';

interface Props {
  navigation: DrawerNavigationProp<DrawerParamList, 'Characters'>;
}

function CharacterCard({
  character,
  onPress,
  onDelete,
}: {
  character: Character;
  onPress: () => void;
  onDelete: () => void;
}) {
  const initials = character.name.slice(0, 2);
  const hue = character.name.charCodeAt(0) % 60;
  const avatarBg = `hsl(${260 + hue}, 65%, 45%)`;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      onLongPress={onDelete}
      activeOpacity={0.75}
      delayLongPress={500}
    >
      <View style={[styles.cardAvatar, { backgroundColor: avatarBg }]}>
        <Text style={styles.cardAvatarText}>{initials}</Text>
        {character.isBuiltin && (
          <View style={styles.builtinBadge}>
            <Text style={styles.builtinBadgeText}>内置</Text>
          </View>
        )}
        {/* Online status indicator */}
        <View style={[styles.statusDot, character.isOnline && styles.statusDotOnline]} />
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardName} numberOfLines={1}>{character.name}</Text>
        <Text style={styles.cardDesc} numberOfLines={2}>
          {character.description || character.personality || '暂无描述'}
        </Text>
        {character.personality && (
          <View style={styles.tagRow}>
            <View style={styles.tag}>
              <Text style={styles.tagText}>{character.personality.slice(0, 6)}</Text>
            </View>
          </View>
        )}
      </View>
      <View style={styles.cardArrow}>
        <Text style={styles.arrowText}>›</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function CharacterListScreen({ navigation }: Props) {
  const rootNav = useNavigation<StackNavigationProp<RootStackParamList>>();
  const [characters, setCharacters] = useState<Character[]>([]);
  const [filtered, setFiltered] = useState<Character[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const fabAnim = useRef(new Animated.Value(1)).current;

  const setActiveCharacter = useChatStore((s) => s.setActiveCharacter);
  const setCharactersInStore = useChatStore((s) => s.setCharacters);

  const loadCharacters = useCallback(async () => {
    try {
      const data = await charactersApi.list();
      setCharacters(data);
      setFiltered(data);
      setCharactersInStore(data);
    } catch (err: any) {
      Alert.alert('加载失败', err.message ?? '无法获取角色列表，请稍后重试');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadCharacters(); }, []);

  useEffect(() => {
    if (!search.trim()) {
      setFiltered(characters);
    } else {
      const q = search.toLowerCase();
      setFiltered(
        characters.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.description?.toLowerCase().includes(q) ||
            c.personality?.toLowerCase().includes(q),
        ),
      );
    }
  }, [search, characters]);

  const handleSelect = async (character: Character) => {
    setActiveCharacter(character);
    try {
      const conv = await conversationsApi.create({
        title: `与 ${character.name} 的对话`,
        characterId: character.id,
      });
      await conversationsApi.summon(conv.id, character.id);
      useChatStore.getState().addConversation(conv);
      useChatStore.getState().setActiveConversation(conv.id);
      navigation.navigate('Chat', { conversationId: conv.id });
    } catch {
      // Fallback: navigate without conversation
      navigation.navigate('Chat', { conversationId: undefined });
    }
  };

  const handleDelete = (character: Character) => {
    if (character.isBuiltin) {
      Alert.alert('提示', '内置角色不能删除');
      return;
    }
    Alert.alert(
      '删除角色',
      `确定要删除「${character.name}」吗？此操作不可撤销。`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            try {
              await charactersApi.delete(character.id);
              const updated = characters.filter((c) => c.id !== character.id);
              setCharacters(updated);
              setCharactersInStore(updated);
            } catch (err: any) {
              Alert.alert('删除失败', err.message ?? '请稍后重试');
            }
          },
        },
      ],
    );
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

  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: fabAnim } } }],
    { useNativeDriver: false },
  );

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
        <Text style={styles.headerTitle}>角色</Text>
        <TouchableOpacity
          style={styles.importBtn}
          onPress={handleImportCard}
          activeOpacity={0.7}
        >
          <Text style={styles.importIcon}>📥</Text>
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="搜索角色..."
          placeholderTextColor={Colors.placeholder}
          clearButtonMode="while-editing"
        />
      </View>

      {/* Content */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyEmoji}>{search ? '🔍' : '🎭'}</Text>
          <Text style={styles.emptyTitle}>
            {search ? '没有匹配的角色' : '暂无角色'}
          </Text>
          <Text style={styles.emptySubtitle}>
            {search ? '换个关键词试试' : '点击右下角 + 创建新角色，或点击右上角导入角色卡'}
          </Text>
          {!search && (
            <TouchableOpacity
              style={styles.emptyCreateBtn}
              onPress={() => rootNav.navigate('CharacterCreate')}
              activeOpacity={0.8}
            >
              <Text style={styles.emptyCreateBtnText}>创建角色</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <CharacterCard
              character={item}
              onPress={() => handleSelect(item)}
              onDelete={() => handleDelete(item)}
            />
          )}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        />
      )}

      {/* FAB — Create Character */}
      {!loading && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => rootNav.navigate('CharacterCreate')}
          activeOpacity={0.85}
        >
          <Text style={styles.fabIcon}>+</Text>
        </TouchableOpacity>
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
  importBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: Colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  importIcon: { fontSize: 18 },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  searchIcon: { fontSize: 16 },
  searchInput: {
    flex: 1,
    paddingVertical: Spacing.sm + 2,
    fontSize: Typography.fontSizes.md,
    color: Colors.text,
  },
  list: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, paddingBottom: 80 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 16,
    marginBottom: Spacing.sm,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
  },
  cardAvatar: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cardAvatarText: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: '#FFFFFF',
  },
  statusDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.border,
    borderWidth: 1.5,
    borderColor: Colors.surface,
  },
  statusDotOnline: {
    backgroundColor: Colors.success,
  },
  builtinBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: Colors.primary,
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderWidth: 1.5,
    borderColor: Colors.background,
  },
  builtinBadgeText: { fontSize: 8, color: '#FFFFFF', fontWeight: Typography.fontWeights.bold },
  cardBody: { flex: 1, gap: 2 },
  cardName: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.text,
  },
  cardDesc: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  tagRow: { flexDirection: 'row', gap: Spacing.xs, marginTop: 2 },
  tag: {
    backgroundColor: `${Colors.primary}22`,
    borderRadius: 6,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: `${Colors.primary}33`,
  },
  tagText: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.secondary,
  },
  cardArrow: { paddingLeft: Spacing.xs },
  arrowText: { fontSize: 22, color: Colors.border },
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
