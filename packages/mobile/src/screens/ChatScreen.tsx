import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Animated,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DrawerNavigationProp } from '@react-navigation/drawer';
import { StackNavigationProp } from '@react-navigation/stack';
import { useNavigation } from '@react-navigation/native';
import { Colors, Spacing, Typography } from '../theme/purple';
import MessageBubble from '../components/MessageBubble';
import CharacterMessage from '../components/CharacterMessage';
import HostMessage from '../components/HostMessage';
import { useChatStore } from '../stores/chatStore';
import { useAuthStore } from '../stores/authStore';
import { conversationsApi, charactersApi } from '../services/api';
import { socketService } from '../services/socket';
import type { Message, DrawerParamList, RootStackParamList } from '../types';

interface Props {
  navigation: DrawerNavigationProp<DrawerParamList, 'Chat'>;
}

// ─── Typing Indicator ────────────────────────────────────────────────────────

const TypingIndicator = ({ characterName }: { characterName?: string | null }) => {
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = (dot: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0, duration: 300, useNativeDriver: true }),
          Animated.delay(600 - delay),
        ]),
      );
    const a1 = anim(dot1, 0);
    const a2 = anim(dot2, 200);
    const a3 = anim(dot3, 400);
    a1.start(); a2.start(); a3.start();
    return () => { a1.stop(); a2.stop(); a3.stop(); };
  }, []);

  const dotStyle = (dot: Animated.Value) => ({
    opacity: dot,
    transform: [{ translateY: dot.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }],
  });

  return (
    <View style={tyStyles.container}>
      <View style={tyStyles.bubble}>
        <Animated.View style={[tyStyles.dot, dotStyle(dot1)]} />
        <Animated.View style={[tyStyles.dot, dotStyle(dot2)]} />
        <Animated.View style={[tyStyles.dot, dotStyle(dot3)]} />
        {characterName && (
          <Text style={tyStyles.label}>{characterName} 正在输入</Text>
        )}
      </View>
    </View>
  );
};

const tyStyles = StyleSheet.create({
  container: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, flexDirection: 'row' },
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.botBubble,
    borderRadius: 16,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.accent },
  label: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.placeholder,
    marginLeft: Spacing.xs,
    fontStyle: 'italic',
  },
});

// ─── Narrator Toast ───────────────────────────────────────────────────────────

const NarratorToast = ({ message }: { message: string | null }) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!message) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    Animated.timing(opacity, { toValue: 1, duration: 250, useNativeDriver: true }).start();
    timerRef.current = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 400, useNativeDriver: true }).start();
    }, 5000);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [message]);

  if (!message) return null;

  return (
    <Animated.View style={[ntStyles.toast, { opacity }]} pointerEvents="none">
      <View style={ntStyles.bar} />
      <Text style={ntStyles.text} numberOfLines={2}>「{message}」</Text>
    </Animated.View>
  );
};

const ntStyles = StyleSheet.create({
  toast: {
    position: 'absolute',
    top: 8,
    left: Spacing.md,
    right: Spacing.md,
    flexDirection: 'row',
    backgroundColor: Colors.narratorBubble,
    borderRadius: 10,
    overflow: 'hidden',
    zIndex: 99,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  bar: { width: 3, backgroundColor: Colors.accent },
  text: {
    flex: 1,
    fontSize: Typography.fontSizes.sm,
    color: Colors.narratorText,
    fontStyle: 'italic',
    lineHeight: 20,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
});

// ─── Message Renderer ─────────────────────────────────────────────────────────

function renderMessage(item: Message) {
  if (item.role === 'system') {
    // Skip intent messages from display
    if (item.content.startsWith('intent:')) return null;
    return (
      <View style={msgStyles.systemContainer}>
        <Text style={msgStyles.systemText}>{item.content}</Text>
      </View>
    );
  }
  if (item.role === 'narrator') {
    return <CharacterMessage message={item} />;
  }
  if (item.role === 'user') {
    return <MessageBubble message={item} />;
  }
  // assistant role: host or character
  if (item.isHost || !item.characterName) {
    return <HostMessage message={item} />;
  }
  return <CharacterMessage message={item} />;
}

const msgStyles = StyleSheet.create({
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

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ChatScreen({ navigation }: Props) {
  const rootNav = useNavigation<StackNavigationProp<RootStackParamList>>();
  const [inputText, setInputText] = useState('');
  const flatListRef = useRef<FlatList>(null);

  const messages = useChatStore((s) => s.getActiveMessages());
  const isTyping = useChatStore((s) => s.isTyping);
  const typingCharacterName = useChatStore((s) => s.typingCharacterName);
  const activeConversationId = useChatStore((s) => s.activeConversationId);
  const activeCharacter = useChatStore((s) => s.activeCharacter);
  const characters = useChatStore((s) => s.characters);
  const setMessages = useChatStore((s) => s.setMessages);
  const narratorMessage = useChatStore((s) => s.narratorMessage);

  // Load conversation messages on mount / conversation change
  useEffect(() => {
    if (!activeConversationId) return;
    let cancelled = false;

    const load = async () => {
      try {
        const msgs = await conversationsApi.getMessages(activeConversationId);
        if (!cancelled) setMessages(activeConversationId, msgs);
      } catch {
        // new conversation, no messages yet
      }
    };

    load();
    socketService.joinConversation(activeConversationId);

    return () => {
      cancelled = true;
      socketService.leaveConversation(activeConversationId);
    };
  }, [activeConversationId]);

  // Auto-scroll on new message
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages.length, isTyping]);

  const handleSend = useCallback(async () => {
    const text = inputText.trim();
    if (!text) return;

    setInputText('');

    let convId = activeConversationId;

    // Auto-create conversation if none exists
    if (!convId) {
      try {
        const charName = useChatStore.getState().activeCharacter?.name ?? 'Yimola';
        const conv = await conversationsApi.create({
          title: `与 ${charName} 的对话`,
          characterId: useChatStore.getState().activeCharacter?.id,
        });
        convId = conv.id;
        useChatStore.getState().setActiveConversation(convId);
        useChatStore.getState().addConversation(conv);
      } catch (err: any) {
        Alert.alert('创建对话失败', err.message ?? '请重试');
        setInputText(text);
        return;
      }
    }

    // Add user message optimistically
    const optimisticMsg: Message = {
      id: `local-${Date.now()}`,
      conversationId: convId,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    useChatStore.getState().addMessage(convId, optimisticMsg);

    // Try socket first, fallback to HTTP
    if (socketService.isConnected()) {
      socketService.sendMessage(convId, text);
    } else {
      // HTTP fallback
      try {
        const res = await fetch('http://8.137.36.31:3001/api/chat/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${useAuthStore.getState().token}`,
          },
          body: JSON.stringify({ conversationId: convId, content: text }),
        });
        const data = await res.json();
        if (data.assistantMessage) {
          useChatStore.getState().addMessage(convId, {
            id: data.assistantMessage.id,
            conversationId: convId,
            role: 'assistant',
            content: data.assistantMessage.content,
            characterName: data.assistantMessage.characterName ?? 'Host',
            isHost: true,
            createdAt: data.assistantMessage.createdAt,
          });
        }
      } catch (err: any) {
        Alert.alert('发送失败', err.message ?? '网络错误');
      }
    }
  }, [inputText, activeConversationId]);

  const handleSummonCharacter = useCallback(() => {
    if (characters.length === 0) {
      Alert.alert('没有角色', '请先在「角色」页面创建或导入角色', [
        { text: '去创建', onPress: () => navigation.navigate('Characters') },
        { text: '取消', style: 'cancel' },
      ]);
      return;
    }
    Alert.alert(
      '召唤角色',
      '选择一个角色加入对话',
      [
        ...characters.slice(0, 5).map((c) => ({
          text: c.name,
          onPress: () => {
            if (activeConversationId) {
              socketService.summonCharacter(activeConversationId, c.id);
            }
          },
        })),
        { text: '取消', style: 'cancel' },
      ],
    );
  }, [characters, activeConversationId, navigation]);

  const renderItem = useCallback(
    ({ item }: { item: Message }) => renderMessage(item),
    [],
  );

  const keyExtractor = useCallback((item: Message) => item.id, []);

  const characterTitle = activeCharacter ? `伊莫拉 · ${activeCharacter.name}` : '伊莫拉';
  const headerAvatarChar = activeCharacter ? activeCharacter.name.charAt(0) : '✦';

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
        <View style={styles.headerCenter}>
          <View style={styles.headerAvatar}>
            <Text style={styles.headerAvatarText}>{headerAvatarChar}</Text>
          </View>
          <View>
            <Text style={styles.headerTitle}>{characterTitle}</Text>
            <Text style={[styles.headerSubtitle, isTyping && styles.headerSubtitleTyping]}>
              {isTyping
                ? (typingCharacterName ? `${typingCharacterName} 正在输入...` : '正在输入...')
                : '在线'}
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.moreBtn} activeOpacity={0.7}>
          <Text style={styles.moreIcon}>⋯</Text>
        </TouchableOpacity>
      </View>

      {/* Messages */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <View style={styles.messagesContainer}>
        <NarratorToast message={narratorMessage} />
        {messages.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>✦</Text>
            <Text style={styles.emptyTitle}>开始对话</Text>
            <Text style={styles.emptySubtitle}>
              {activeConversationId
                ? '发送消息，或使用下方快捷操作'
                : '从左侧菜单选择角色，或直接发送消息'}
            </Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderItem}
            keyExtractor={keyExtractor}
            contentContainerStyle={styles.messageList}
            showsVerticalScrollIndicator={false}
            ListFooterComponent={isTyping ? <TypingIndicator characterName={typingCharacterName} /> : null}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
          />
        )}
        </View>

        {/* Input Bar */}
        <View style={styles.inputArea}>
          <View style={styles.inputBar}>
            {/* Image attachment (placeholder) */}
            <TouchableOpacity
              style={styles.attachBtn}
              onPress={() => Alert.alert('图片附件', '图片功能即将上线')}
              activeOpacity={0.7}
            >
              <Text style={styles.attachIcon}>🖼</Text>
            </TouchableOpacity>

            <TextInput
              style={styles.input}
              value={inputText}
              onChangeText={setInputText}
              placeholder="发送消息..."
              placeholderTextColor={Colors.placeholder}
              multiline
              maxLength={2000}
              returnKeyType="send"
              onSubmitEditing={handleSend}
              blurOnSubmit={false}
            />

            {/* Voice input (placeholder) */}
            <TouchableOpacity
              style={styles.voiceBtn}
              onPress={() => Alert.alert('语音输入', '语音功能即将上线')}
              activeOpacity={0.7}
            >
              <Text style={styles.voiceIcon}>🎙</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.sendBtn,
                !inputText.trim() && styles.sendBtnDisabled,
              ]}
              onPress={handleSend}
              disabled={!inputText.trim()}
              activeOpacity={0.8}
            >
              <Text style={styles.sendIcon}>↑</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 54 : 44,
    paddingBottom: Spacing.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: Spacing.sm,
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
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.secondary,
  },
  headerAvatarText: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.bold,
    color: '#FFFFFF',
  },
  headerTitle: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.text,
  },
  headerSubtitle: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.success,
  },
  headerSubtitleTyping: {
    color: Colors.accent,
  },
  moreBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreIcon: {
    fontSize: 22,
    color: Colors.textSecondary,
    letterSpacing: -2,
  },
  messageList: {
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xxl,
    gap: Spacing.sm,
  },
  emptyEmoji: {
    fontSize: 52,
    color: Colors.primary,
  },
  emptyTitle: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.text,
  },
  emptySubtitle: {
    fontSize: Typography.fontSizes.md,
    color: Colors.placeholder,
    textAlign: 'center',
    lineHeight: 22,
  },
  messagesContainer: {
    flex: 1,
    position: 'relative',
  },
  inputArea: {
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingBottom: Platform.OS === 'ios' ? 28 : Spacing.sm,
    gap: Spacing.xs,
  },
  attachBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  attachIcon: { fontSize: 18 },
  input: {
    flex: 1,
    backgroundColor: Colors.inputBackground,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 20,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: Typography.fontSizes.md,
    color: Colors.text,
    maxHeight: 120,
  },
  voiceBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  voiceIcon: { fontSize: 18 },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 4,
  },
  sendBtnDisabled: {
    backgroundColor: Colors.surfaceVariant,
    shadowOpacity: 0,
    elevation: 0,
  },
  sendIcon: {
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: Typography.fontWeights.bold,
  },
});
