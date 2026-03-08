import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ScrollView,
  KeyboardAvoidingView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { StackNavigationProp } from '@react-navigation/stack';
import { Colors, Spacing, Typography } from '../theme/purple';
import { charactersApi } from '../services/api';
import { useChatStore } from '../stores/chatStore';
import type { RootStackParamList } from '../types';

interface Props {
  navigation: StackNavigationProp<RootStackParamList, 'CharacterCreate'>;
}

const PERSONALITY_TEMPLATES = [
  { label: '温柔', value: '温柔体贴，善解人意，说话轻声细语，总是关心他人的感受。' },
  { label: '霸道', value: '霸道强势，自信果断，习惯掌控一切，但内心深处渴望被理解。' },
  { label: '冷漠', value: '沉默寡言，不轻易表达情感，外冷内热，对真正重视的人会温柔。' },
  { label: '活泼', value: '开朗活泼，充满活力，爱笑爱闹，能给身边的人带来快乐。' },
  { label: '神秘', value: '行事神秘，来历不明，话语中总有深意，让人捉摸不透。' },
  { label: '腹黑', value: '表面温和，实则城府极深，善于谋略，笑里藏刀。' },
];

const AVATAR_COLORS = [
  '#7C3AED', '#6D28D9', '#5B21B6', '#4C1D95',
  '#8B5CF6', '#7C3AED', '#9F67FA', '#A78BFA',
  '#2563EB', '#1D4ED8', '#6366F1', '#4F46E5',
];

function getInitialColor(name: string): string {
  if (!name) return AVATAR_COLORS[0];
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
}

export default function CharacterCreateScreen({ navigation }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [personality, setPersonality] = useState('');
  const [scenario, setScenario] = useState('');
  const [firstMessage, setFirstMessage] = useState('');
  const [selectedColor, setSelectedColor] = useState(AVATAR_COLORS[0]);
  const [loading, setLoading] = useState(false);

  const setCharactersInStore = useChatStore((s) => s.setCharacters);
  const storeChars = useChatStore((s) => s.characters);

  const handleTemplateSelect = (template: typeof PERSONALITY_TEMPLATES[0]) => {
    setPersonality(template.value);
  };

  const handleCreate = async () => {
    if (!name.trim()) {
      Alert.alert('提示', '请输入角色名称');
      return;
    }
    setLoading(true);
    try {
      const character = await charactersApi.create({
        name: name.trim(),
        description: description.trim(),
        personality: personality.trim(),
        scenario: scenario.trim(),
        firstMessage: firstMessage.trim(),
      });
      // Update local store
      setCharactersInStore([character, ...storeChars]);
      Alert.alert('创建成功', `角色「${character.name}」已创建！`, [
        { text: '开始聊天', onPress: () => {
          useChatStore.getState().setActiveCharacter(character);
          navigation.goBack();
        }},
        { text: '继续创建', onPress: () => {
          setName(''); setDescription(''); setPersonality('');
          setScenario(''); setFirstMessage('');
        }},
      ]);
    } catch (err: any) {
      Alert.alert('创建失败', err.message ?? '请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const handleImportCard = () => {
    Alert.alert(
      '导入 SillyTavern 角色卡',
      '通过分享功能将角色卡文件发送到 Yimola',
      [
        { text: '了解', style: 'cancel' },
      ],
    );
  };

  const avatarInitial = name.trim().charAt(0) || '?';
  const avatarColor = name.trim() ? getInitialColor(name.trim()) : selectedColor;

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="light" backgroundColor={Colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Text style={styles.cancelText}>取消</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>创建角色</Text>
        <TouchableOpacity
          style={[styles.createBtn, loading && styles.createBtnDisabled]}
          onPress={handleCreate}
          disabled={loading}
          activeOpacity={0.8}
        >
          {loading
            ? <ActivityIndicator size="small" color="#FFFFFF" />
            : <Text style={styles.createText}>创建</Text>
          }
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Avatar Preview */}
        <View style={styles.avatarSection}>
          <View style={[styles.avatar, { backgroundColor: avatarColor }]}>
            <Text style={styles.avatarText}>{avatarInitial}</Text>
          </View>
          <Text style={styles.avatarHint}>头像自动根据名称生成</Text>

          {/* Color picker */}
          <View style={styles.colorRow}>
            {AVATAR_COLORS.map((color) => (
              <TouchableOpacity
                key={color}
                style={[styles.colorDot, { backgroundColor: color }, selectedColor === color && styles.colorDotSelected]}
                onPress={() => setSelectedColor(color)}
                activeOpacity={0.8}
              />
            ))}
          </View>
        </View>

        <View style={styles.form}>
          {/* Name */}
          <View style={styles.field}>
            <Text style={styles.label}>角色名称 *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="例：王语嫣、段誉..."
              placeholderTextColor={Colors.placeholder}
              maxLength={30}
            />
          </View>

          {/* Description */}
          <View style={styles.field}>
            <Text style={styles.label}>角色描述</Text>
            <TextInput
              style={[styles.input, styles.textarea]}
              value={description}
              onChangeText={setDescription}
              placeholder="描述角色的外貌、身份、背景故事..."
              placeholderTextColor={Colors.placeholder}
              multiline
              numberOfLines={3}
              maxLength={500}
            />
          </View>

          {/* Personality */}
          <View style={styles.field}>
            <Text style={styles.label}>性格特点</Text>
            {/* Template chips */}
            <View style={styles.templateRow}>
              {PERSONALITY_TEMPLATES.map((tpl) => (
                <TouchableOpacity
                  key={tpl.label}
                  style={[
                    styles.templateChip,
                    personality === tpl.value && styles.templateChipActive,
                  ]}
                  onPress={() => handleTemplateSelect(tpl)}
                  activeOpacity={0.75}
                >
                  <Text style={[
                    styles.templateChipText,
                    personality === tpl.value && styles.templateChipTextActive,
                  ]}>
                    {tpl.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={[styles.input, styles.textarea]}
              value={personality}
              onChangeText={setPersonality}
              placeholder="描述角色的性格、说话风格、行为模式..."
              placeholderTextColor={Colors.placeholder}
              multiline
              numberOfLines={3}
              maxLength={500}
            />
          </View>

          {/* Scenario */}
          <View style={styles.field}>
            <Text style={styles.label}>角色场景</Text>
            <TextInput
              style={[styles.input, styles.textarea]}
              value={scenario}
              onChangeText={setScenario}
              placeholder="描述角色所处的世界或特定场景..."
              placeholderTextColor={Colors.placeholder}
              multiline
              numberOfLines={3}
              maxLength={500}
            />
          </View>

          {/* First Message */}
          <View style={styles.field}>
            <Text style={styles.label}>开场白</Text>
            <TextInput
              style={[styles.input, styles.textarea]}
              value={firstMessage}
              onChangeText={setFirstMessage}
              placeholder="角色与用户初次相遇时说的第一句话..."
              placeholderTextColor={Colors.placeholder}
              multiline
              numberOfLines={3}
              maxLength={300}
            />
          </View>

          {/* Import Card Option */}
          <TouchableOpacity
            style={styles.importBtn}
            onPress={handleImportCard}
            activeOpacity={0.75}
          >
            <Text style={styles.importIcon}>📥</Text>
            <View style={styles.importTextGroup}>
              <Text style={styles.importTitle}>导入 SillyTavern 角色卡</Text>
              <Text style={styles.importDesc}>支持 V2 格式 JSON / PNG</Text>
            </View>
            <Text style={styles.importArrow}>›</Text>
          </TouchableOpacity>

          {/* Preview Card */}
          {name.trim() && (
            <View style={styles.previewCard}>
              <Text style={styles.previewLabel}>预览</Text>
              <View style={styles.previewContent}>
                <View style={[styles.previewAvatar, { backgroundColor: avatarColor }]}>
                  <Text style={styles.previewAvatarText}>{avatarInitial}</Text>
                </View>
                <View style={styles.previewInfo}>
                  <Text style={styles.previewName}>{name}</Text>
                  {personality ? (
                    <Text style={styles.previewPersonality} numberOfLines={2}>
                      {personality}
                    </Text>
                  ) : null}
                </View>
              </View>
              {firstMessage ? (
                <View style={styles.previewMsg}>
                  <Text style={styles.previewMsgText} numberOfLines={3}>
                    「{firstMessage}」
                  </Text>
                </View>
              ) : null}
            </View>
          )}

          <View style={{ height: 40 }} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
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
  cancelBtn: {
    paddingVertical: Spacing.xs,
    paddingRight: Spacing.sm,
  },
  cancelText: {
    fontSize: Typography.fontSizes.md,
    color: Colors.textSecondary,
  },
  headerTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.text,
  },
  createBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm - 2,
    minWidth: 56,
    alignItems: 'center',
  },
  createBtnDisabled: { opacity: 0.6 },
  createText: {
    fontSize: Typography.fontSizes.md,
    color: '#FFFFFF',
    fontWeight: Typography.fontWeights.semibold,
  },
  scroll: { flex: 1 },
  avatarSection: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.sm,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: Colors.secondary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  avatarText: {
    fontSize: Typography.fontSizes.xxxl,
    fontWeight: Typography.fontWeights.bold,
    color: '#FFFFFF',
  },
  avatarHint: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.placeholder,
  },
  colorRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  colorDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorDotSelected: {
    borderColor: '#FFFFFF',
    transform: [{ scale: 1.15 }],
  },
  form: {
    paddingHorizontal: Spacing.md,
    gap: Spacing.md,
  },
  field: { gap: Spacing.xs },
  label: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.fontWeights.medium,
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
  textarea: {
    height: 90,
    textAlignVertical: 'top',
    paddingTop: Spacing.sm + 2,
  },
  templateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  templateChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  templateChipActive: {
    backgroundColor: `${Colors.primary}33`,
    borderColor: Colors.primary,
  },
  templateChipText: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.textSecondary,
  },
  templateChipTextActive: {
    color: Colors.secondary,
    fontWeight: Typography.fontWeights.semibold,
  },
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
  },
  importIcon: { fontSize: 24 },
  importTextGroup: { flex: 1 },
  importTitle: {
    fontSize: Typography.fontSizes.md,
    color: Colors.text,
    fontWeight: Typography.fontWeights.medium,
  },
  importDesc: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.placeholder,
    marginTop: 2,
  },
  importArrow: { fontSize: 22, color: Colors.border },
  previewCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.primary,
    gap: Spacing.md,
  },
  previewLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.secondary,
    fontWeight: Typography.fontWeights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  previewContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  previewAvatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewAvatarText: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: '#FFFFFF',
  },
  previewInfo: { flex: 1 },
  previewName: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.text,
  },
  previewPersonality: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  previewMsg: {
    backgroundColor: Colors.narratorBubble,
    borderRadius: 10,
    padding: Spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: Colors.secondary,
  },
  previewMsgText: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.narratorText,
    fontStyle: 'italic',
    lineHeight: 20,
  },
});
