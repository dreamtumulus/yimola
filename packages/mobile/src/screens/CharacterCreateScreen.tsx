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

export default function CharacterCreateScreen({ navigation }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [personality, setPersonality] = useState('');
  const [scenario, setScenario] = useState('');
  const [firstMessage, setFirstMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiGenerated, setAiGenerated] = useState(false);

  const setCharactersInStore = useChatStore((s) => s.setCharacters);
  const storeChars = useChatStore((s) => s.characters);

  const handleAutoGenerate = async () => {
    if (!name.trim()) {
      Alert.alert('提示', '请先输入角色名称');
      return;
    }
    setAiLoading(true);
    setAiGenerated(false);
    try {
      const result = await charactersApi.autoComplete({
        name: name.trim(),
        description: description.trim() || undefined,
        personality: personality.trim() || undefined,
        scenario: scenario.trim() || undefined,
      });
      setDescription(result.description);
      setPersonality(result.personality);
      setScenario(result.scenario);
      setFirstMessage(result.firstMessage);
      setAiGenerated(true);
    } catch (err: any) {
      Alert.alert('生成失败', err.message ?? '请稍后重试');
    } finally {
      setAiLoading(false);
    }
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
      setCharactersInStore([character, ...storeChars]);
      Alert.alert('创建成功', `角色「${character.name}」已创建！`, [
        {
          text: '开始聊天', onPress: () => {
            useChatStore.getState().setActiveCharacter(character);
            navigation.goBack();
          },
        },
        {
          text: '继续创建', onPress: () => {
            setName(''); setDescription(''); setPersonality('');
            setScenario(''); setFirstMessage(''); setAiGenerated(false);
          },
        },
      ]);
    } catch (err: any) {
      Alert.alert('创建失败', err.message ?? '请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const avatarInitial = name.trim().charAt(0) || '?';
  const hue = name.trim() ? name.charCodeAt(0) % 60 : 0;
  const avatarColor = `hsl(${260 + hue}, 65%, 45%)`;
  const hasDetails = description || personality || scenario || firstMessage;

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
          style={[styles.createBtn, (loading || !name.trim()) && styles.createBtnDisabled]}
          onPress={handleCreate}
          disabled={loading || !name.trim()}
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
        </View>

        <View style={styles.form}>
          {/* Step 1: Name + AI button */}
          <View style={styles.nameRow}>
            <View style={styles.nameField}>
              <Text style={styles.label}>角色名称 *</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={(v) => { setName(v); setAiGenerated(false); }}
                placeholder="例：王语嫣、段誉..."
                placeholderTextColor={Colors.placeholder}
                maxLength={30}
              />
            </View>
          </View>

          {/* AI auto-generate button */}
          <TouchableOpacity
            style={[styles.aiBtn, (!name.trim() || aiLoading) && styles.aiBtnDisabled]}
            onPress={handleAutoGenerate}
            disabled={!name.trim() || aiLoading}
            activeOpacity={0.8}
          >
            {aiLoading ? (
              <>
                <ActivityIndicator size="small" color={Colors.secondary} />
                <Text style={styles.aiBtnText}>AI 正在构思角色设定...</Text>
              </>
            ) : (
              <>
                <Text style={styles.aiBtnIcon}>✨</Text>
                <Text style={styles.aiBtnText}>AI 自动生成</Text>
                {aiGenerated && <Text style={styles.aiGeneratedBadge}>已生成</Text>}
              </>
            )}
          </TouchableOpacity>

          {/* Fields — always visible but highlighted after AI generation */}
          <View style={styles.field}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>角色描述</Text>
              {aiGenerated && description ? <Text style={styles.aiHint}>AI 已生成，可修改</Text> : null}
            </View>
            <TextInput
              style={[styles.input, styles.textarea, aiGenerated && description ? styles.inputAiHighlight : null]}
              value={description}
              onChangeText={setDescription}
              placeholder="描述角色的外貌、身份、背景故事..."
              placeholderTextColor={Colors.placeholder}
              multiline
              numberOfLines={4}
              maxLength={600}
            />
          </View>

          <View style={styles.field}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>性格特点</Text>
              {aiGenerated && personality ? <Text style={styles.aiHint}>AI 已生成，可修改</Text> : null}
            </View>
            <TextInput
              style={[styles.input, styles.textarea, aiGenerated && personality ? styles.inputAiHighlight : null]}
              value={personality}
              onChangeText={setPersonality}
              placeholder="描述角色的性格、说话风格、行为模式..."
              placeholderTextColor={Colors.placeholder}
              multiline
              numberOfLines={3}
              maxLength={500}
            />
          </View>

          <View style={styles.field}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>角色场景</Text>
              {aiGenerated && scenario ? <Text style={styles.aiHint}>AI 已生成，可修改</Text> : null}
            </View>
            <TextInput
              style={[styles.input, styles.textarea, aiGenerated && scenario ? styles.inputAiHighlight : null]}
              value={scenario}
              onChangeText={setScenario}
              placeholder="描述角色所处的世界或特定场景..."
              placeholderTextColor={Colors.placeholder}
              multiline
              numberOfLines={3}
              maxLength={500}
            />
          </View>

          <View style={styles.field}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>开场白</Text>
              {aiGenerated && firstMessage ? <Text style={styles.aiHint}>AI 已生成，可修改</Text> : null}
            </View>
            <TextInput
              style={[styles.input, styles.textarea, aiGenerated && firstMessage ? styles.inputAiHighlight : null]}
              value={firstMessage}
              onChangeText={setFirstMessage}
              placeholder="角色与用户初次相遇时说的第一句话..."
              placeholderTextColor={Colors.placeholder}
              multiline
              numberOfLines={3}
              maxLength={300}
            />
          </View>

          {/* Preview */}
          {name.trim() && hasDetails && (
            <View style={styles.previewCard}>
              <Text style={styles.previewLabel}>预览</Text>
              <View style={styles.previewContent}>
                <View style={[styles.previewAvatar, { backgroundColor: avatarColor }]}>
                  <Text style={styles.previewAvatarText}>{avatarInitial}</Text>
                </View>
                <View style={styles.previewInfo}>
                  <Text style={styles.previewName}>{name}</Text>
                  {personality ? (
                    <Text style={styles.previewPersonality} numberOfLines={2}>{personality}</Text>
                  ) : null}
                </View>
              </View>
              {firstMessage ? (
                <View style={styles.previewMsg}>
                  <Text style={styles.previewMsgText} numberOfLines={3}>「{firstMessage}」</Text>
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
  cancelBtn: { paddingVertical: Spacing.xs, paddingRight: Spacing.sm },
  cancelText: { fontSize: Typography.fontSizes.md, color: Colors.textSecondary },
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
  createBtnDisabled: { opacity: 0.4 },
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
  avatarHint: { fontSize: Typography.fontSizes.xs, color: Colors.placeholder },
  form: { paddingHorizontal: Spacing.md, gap: Spacing.md },
  nameRow: { gap: Spacing.sm },
  nameField: { gap: Spacing.xs },
  field: { gap: Spacing.xs },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.fontWeights.medium,
  },
  aiHint: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.secondary,
    fontStyle: 'italic',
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
  inputAiHighlight: {
    borderColor: `${Colors.primary}66`,
    backgroundColor: `${Colors.primary}08`,
  },
  textarea: {
    height: 90,
    textAlignVertical: 'top',
    paddingTop: Spacing.sm + 2,
  },
  // AI button
  aiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: `${Colors.primary}22`,
    borderWidth: 1,
    borderColor: `${Colors.primary}55`,
    borderRadius: 14,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  aiBtnDisabled: { opacity: 0.4 },
  aiBtnIcon: { fontSize: 18 },
  aiBtnText: {
    fontSize: Typography.fontSizes.md,
    color: Colors.secondary,
    fontWeight: Typography.fontWeights.semibold,
  },
  aiGeneratedBadge: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.success,
    backgroundColor: `${Colors.success}22`,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: `${Colors.success}44`,
  },
  // Preview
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
  previewContent: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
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
