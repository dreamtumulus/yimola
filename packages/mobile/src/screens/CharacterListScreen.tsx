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
  TextInput,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DrawerNavigationProp } from '@react-navigation/drawer';
import { Colors, Spacing, Typography } from '../theme/purple';
import { charactersApi } from '../services/api';
import { useChatStore } from '../stores/chatStore';
import type { Character, DrawerParamList } from '../types';

interface Props {
  navigation: DrawerNavigationProp<DrawerParamList, 'Characters'>;
}

function CharacterCard({
  character,
  onPress,
}: {
  character: Character;
  onPress: () => void;
}) {
  const initials = character.name.slice(0, 2);
  const hue = character.name.charCodeAt(0) % 60;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
      <View style={[styles.cardAvatar, { backgroundColor: `hsl(${260 + hue}, 65%, 45%)` }]}>
        <Text style={styles.cardAvatarText}>{initials}</Text>
        {character.isBuiltin && (
          <View style={styles.builtinBadge}>
            <Text style={styles.builtinBadgeText}>内置</Text>
          </View>
        )}
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardName} numberOfLines={1}>{character.name}</Text>
        <Text style={styles.cardDesc} numberOfLines={2}>
          {character.description || character.personality || '暂无描述'}
        </Text>
      </View>
      <View style={styles.cardArrow}>
        <Text style={styles.arrowText}>›</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function CharacterListScreen({ navigation }: Props) {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [filtered, setFiltered] = useState<Character[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const setActiveCharacter = useChatStore((s) => s.setActiveCharacter);

  const loadCharacters = useCallback(async () => {
    try {
      const data = await charactersApi.list();
      setCharacters(data);
      setFiltered(data);
    } catch (err: any) {
      Alert.alert('错误', '加载角色列表失败');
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
            c.description?.toLowerCase().includes(q),
        ),
      );
    }
  }, [search, characters]);

  const handleSelect = (character: Character) => {
    setActiveCharacter(character);
    navigation.navigate('Chat', { conversationId: undefined });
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
        <Text style={styles.headerTitle}>角色</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => Alert.alert('提示', '导入角色卡功能即将上线')}
          activeOpacity={0.7}
        >
          <Text style={styles.addIcon}>+</Text>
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
            {search ? '换个关键词试试' : '点击右上角 + 导入 SillyTavern 角色卡'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <CharacterCard character={item} onPress={() => handleSelect(item)} />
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
  list: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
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
  builtinBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: Colors.primary,
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderWidth: 1.5,
    borderColor: Colors.background,
  },
  builtinBadgeText: { fontSize: 8, color: '#FFFFFF', fontWeight: Typography.fontWeights.bold },
  cardBody: { flex: 1 },
  cardName: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.text,
  },
  cardDesc: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  cardArrow: { paddingLeft: Spacing.xs },
  arrowText: { fontSize: 22, color: Colors.border },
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
