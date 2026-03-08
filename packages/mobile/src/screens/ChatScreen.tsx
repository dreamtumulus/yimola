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
  Modal,
  ScrollView,
  TouchableWithoutFeedback,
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

// ─── Narrator Inline ──────────────────────────────────────────────────────────

const NarratorInline = ({ message, hostName }: { message: Message; hostName: string }) => (
  <View style={niStyles.container}>
    <View style={niStyles.dividerLine} />
    <View style={niStyles.content}>
      <View style={niStyles.bar} />
      <Text style={niStyles.text}>
        <Text style={niStyles.prefix}>{hostName} · </Text>
        {`「${message.content}」`}
      </Text>
    </View>
    <View style={niStyles.dividerLine} />
  </View>
);

const niStyles = StyleSheet.create({
  container: {
    marginVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
  },
  dividerLine: {
    width: '70%',
    height: 1,
    backgroundColor: `${Colors.accent}33`,
    marginVertical: Spacing.xs,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    maxWidth: '85%',
  },
  bar: {
    width: 3,
    borderRadius: 2,
    backgroundColor: Colors.primary,
    marginRight: Spacing.sm,
    marginTop: 2,
    alignSelf: 'stretch',
  },
  prefix: {
    color: Colors.secondary,
    fontWeight: Typography.fontWeights.semibold,
  },
  text: {
    flex: 1,
    fontSize: Typography.fontSizes.sm,
    color: Colors.narratorText,
    fontStyle: 'italic',
    lineHeight: 20,
    textAlign: 'center',
  },
});

// ─── Summon Bottom Sheet ──────────────────────────────────────────────────────

interface SummonSheetProps {
  visible: boolean;
  characters: ReturnType<typeof useChatStore.getState>['characters'];
  onSelect: (charId: string) => void;
  onClose: () => void;
}

const SummonSheet = ({ visible, characters, onSelect, onClose }: SummonSheetProps) => (
  <Modal
    visible={visible}
    transparent
    animationType="slide"
    onRequestClose={onClose}
  >
    <TouchableWithoutFeedback onPress={onClose}>
      <View style={ssStyles.overlay}>
        <TouchableWithoutFeedback>
          <View style={ssStyles.sheet}>
            <View style={ssStyles.handle} />
            <Text style={ssStyles.title}>召唤角色</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {characters.map((char) => {
                const hue = char.name.charCodeAt(0) % 60;
                const bg = `hsl(${260 + hue}, 65%, 45%)`;
                return (
                  <TouchableOpacity
                    key={char.id}
                    style={ssStyles.item}
                    onPress={() => onSelect(char.id)}
                    activeOpacity={0.8}
                  >
                    <View style={[ssStyles.avatar, { backgroundColor: bg }]}>
                      <Text style={ssStyles.avatarText}>{char.name.charAt(0)}</Text>
                    </View>
                    <View style={ssStyles.info}>
                      <Text style={ssStyles.name}>{char.name}</Text>
                      {char.personality ? (
                        <Text style={ssStyles.desc} numberOfLines={1}>{char.personality}</Text>
                      ) : null}
                    </View>
                    <Text style={ssStyles.arrow}>›</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity style={ssStyles.cancelBtn} onPress={onClose} activeOpacity={0.7}>
              <Text style={ssStyles.cancelText}>取消</Text>
            </TouchableOpacity>
          </View>
        </TouchableWithoutFeedback>
      </View>
    </TouchableWithoutFeedback>
  </Modal>
);

const ssStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.md,
    paddingBottom: Platform.OS === 'ios' ? 36 : Spacing.lg,
    maxHeight: '70%',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Colors.text,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
    gap: Spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: '#FFFFFF',
  },
  info: { flex: 1 },
  name: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.text,
  },
  desc: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.placeholder,
    marginTop: 2,
  },
  arrow: { fontSize: 22, color: Colors.border },
  cancelBtn: {
    marginTop: Spacing.md,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    backgroundColor: Colors.surfaceVariant,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cancelText: {
    fontSize: Typography.fontSizes.md,
    color: Colors.textSecondary,
    fontWeight: Typography.fontWeights.medium,
  },
});

// ─── Floating Host Avatar ─────────────────────────────────────────────────────

interface FloatingHostProps {
  hostName: string;
  narratorMessages: Message[];
  hasNewNarrator: boolean;
  onClearNew: () => void;
}

const FloatingHostAvatar = ({ hostName, narratorMessages, hasNewNarrator, onClearNew }: FloatingHostProps) => {
  const [expanded, setExpanded] = useState(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!hasNewNarrator) return;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.15, duration: 600, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [hasNewNarrator]);

  const handlePress = () => {
    if (!expanded) onClearNew();
    setExpanded((v) => !v);
  };

  return (
    <>
      {expanded && (
        <TouchableWithoutFeedback onPress={() => setExpanded(false)}>
          <View style={fhStyles.backdrop} />
        </TouchableWithoutFeedback>
      )}
      <View style={fhStyles.container} pointerEvents="box-none">
        {expanded && (
          <View style={fhStyles.bubble}>
            <Text style={fhStyles.bubbleTitle}>{hostName} 的旁白</Text>
            <ScrollView style={fhStyles.bubbleScroll} showsVerticalScrollIndicator={false}>
              {narratorMessages.length === 0 ? (
                <Text style={fhStyles.bubbleEmpty}>暂无旁白</Text>
              ) : (
                narratorMessages.slice(-10).reverse().map((msg) => (
                  <Text key={msg.id} style={fhStyles.bubbleMsg}>
                    「{msg.content}」
                  </Text>
                ))
              )}
            </ScrollView>
          </View>
        )}
        <TouchableOpacity
          style={fhStyles.avatarBtn}
          onPress={handlePress}
          activeOpacity={0.85}
        >
          <Animated.View style={[fhStyles.avatar, { transform: [{ scale: pulseAnim }] }]}>
            <Text style={fhStyles.avatarText}>✦</Text>
            {hasNewNarrator && !expanded && <View style={fhStyles.redDot} />}
          </Animated.View>
        </TouchableOpacity>
      </View>
    </>
  );
};

const fhStyles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 10,
  },
  container: {
    position: 'absolute',
    right: Spacing.md,
    bottom: 80,
    zIndex: 20,
    alignItems: 'flex-end',
    gap: Spacing.sm,
  },
  bubble: {
    width: 240,
    maxHeight: 200,
    backgroundColor: Colors.narratorBubble,
    borderRadius: 16,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: `${Colors.primary}44`,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  bubbleTitle: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.secondary,
    fontWeight: Typography.fontWeights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: Spacing.sm,
  },
  bubbleScroll: { maxHeight: 140 },
  bubbleEmpty: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.placeholder,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  bubbleMsg: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.narratorText,
    fontStyle: 'italic',
    lineHeight: 20,
    marginBottom: Spacing.sm,
    paddingBottom: Spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: `${Colors.border}55`,
  },
  avatarBtn: {},
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.secondary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
  },
  avatarText: { fontSize: 18, color: '#FFFFFF', fontWeight: Typography.fontWeights.bold },
  redDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.error,
    borderWidth: 1.5,
    borderColor: Colors.surface,
  },
});

// ─── Message Renderer ─────────────────────────────────────────────────────────

function renderMessage(item: Message, hostName: string) {
  if (item.role === 'system') {
    if (item.content.startsWith('intent:')) return null;
    return (
      <View style={msgStyles.systemContainer}>
        <Text style={msgStyles.systemText}>{item.content}</Text>
      </View>
    );
  }
  if (item.role === 'narrator') {
    return <NarratorInline message={item} hostName={hostName} />;
  }
  if (item.role === 'user') {
    return <MessageBubble message={item} />;
  }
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
  const [showSummonSheet, setShowSummonSheet] = useState(false);
  const [hasNewNarrator, setHasNewNarrator] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const messages = useChatStore((s) => s.getActiveMessages());
  const isTyping = useChatStore((s) => s.isTyping);
  const typingCharacterName = useChatStore((s) => s.typingCharacterName);
  const activeConversationId = useChatStore((s) => s.activeConversationId);
  const activeCharacter = useChatStore((s) => s.activeCharacter);
  const characters = useChatStore((s) => s.characters);
  const hostName = useChatStore((s) => s.hostName);
  const setMessages = useChatStore((s) => s.setMessages);
  const setActiveCharacter = useChatStore((s) => s.setActiveCharacter);
  const fetchHostName = useChatStore((s) => s.fetchHostName);

  const narratorMessages = messages.filter((m) => m.role === 'narrator');

  // Track new narrator messages
  const prevNarratorCountRef = useRef(0);
  useEffect(() => {
    if (narratorMessages.length > prevNarratorCountRef.current) {
      setHasNewNarrator(true);
    }
    prevNarratorCountRef.current = narratorMessages.length;
  }, [narratorMessages.length]);

  // Fetch hostName once
  useEffect(() => {
    fetchHostName();
  }, []);

  // Load conversation messages on mount / conversation change
  useEffect(() => {
    if (!activeConversationId) return;
    let cancelled = false;

    const load = async () => {
      try {
        const msgs = await conversationsApi.getMessages(activeConversationId);
        if (!cancelled) {
          setMessages(activeConversationId, msgs);

          // If no messages yet and activeCharacter has firstMessage, show it
          if (msgs.length === 0) {
            const char = useChatStore.getState().activeCharacter;
            if (char?.firstMessage) {
              useChatStore.getState().addMessage(activeConversationId, {
                id: `first-${Date.now()}`,
                conversationId: activeConversationId,
                role: 'assistant',
                content: char.firstMessage,
                characterName: char.name,
                isHost: false,
                createdAt: new Date().toISOString(),
              });
            }
          }
        }
      } catch {
        // New conversation — check for firstMessage
        const char = useChatStore.getState().activeCharacter;
        if (!cancelled && char?.firstMessage) {
          useChatStore.getState().addMessage(activeConversationId, {
            id: `first-${Date.now()}`,
            conversationId: activeConversationId,
            role: 'assistant',
            content: char.firstMessage,
            characterName: char.name,
            isHost: false,
            createdAt: new Date().toISOString(),
          });
        }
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
        const charName = useChatStore.getState().activeCharacter?.name ?? hostName;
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
            characterName: data.assistantMessage.characterName ?? hostName,
            isHost: true,
            createdAt: data.assistantMessage.createdAt,
          });
        }
      } catch (err: any) {
        Alert.alert('发送失败', err.message ?? '网络错误');
      }
    }
  }, [inputText, activeConversationId, hostName]);

  const handleSummonPress = () => {
    if (activeCharacter) {
      // Dismiss
      if (activeConversationId) {
        socketService.dismissCharacter(activeConversationId);
        conversationsApi.dismiss(activeConversationId).catch(() => {});
      }
      setActiveCharacter(null);
    } else {
      if (characters.length === 0) {
        Alert.alert('没有角色', '请先在「角色」页面创建或导入角色', [
          { text: '去创建', onPress: () => navigation.navigate('Characters') },
          { text: '取消', style: 'cancel' },
        ]);
        return;
      }
      setShowSummonSheet(true);
    }
  };

  const handleSelectCharacter = async (characterId: string) => {
    setShowSummonSheet(false);
    const char = characters.find((c) => c.id === characterId);
    if (!char) return;

    let convId = activeConversationId;

    if (!convId) {
      try {
        const conv = await conversationsApi.create({
          title: `与 ${char.name} 的对话`,
          characterId,
        });
        convId = conv.id;
        useChatStore.getState().setActiveConversation(convId);
        useChatStore.getState().addConversation(conv);
      } catch {
        Alert.alert('出错了', '无法创建对话');
        return;
      }
    }

    try {
      await conversationsApi.summon(convId, characterId);
    } catch {
      // Also try via socket
    }
    socketService.summonCharacter(convId, characterId);
    setActiveCharacter(char);
  };

  const renderItem = useCallback(
    ({ item }: { item: Message }) => renderMessage(item, hostName),
    [hostName],
  );

  const keyExtractor = useCallback((item: Message) => item.id, []);

  const characterTitle = activeCharacter ? `${hostName} · ${activeCharacter.name}` : hostName;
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

          {/* Floating host avatar — shown only when character is active */}
          {activeCharacter && (
            <FloatingHostAvatar
              hostName={hostName}
              narratorMessages={narratorMessages}
              hasNewNarrator={hasNewNarrator}
              onClearNew={() => setHasNewNarrator(false)}
            />
          )}
        </View>

        {/* Input Bar */}
        <View style={styles.inputArea}>
          <View style={styles.inputBar}>
            {/* Summon / dismiss button */}
            <TouchableOpacity
              style={[styles.summonBtn, activeCharacter && styles.summonBtnActive]}
              onPress={handleSummonPress}
              activeOpacity={0.7}
            >
              <Text style={styles.summonIcon}>{activeCharacter ? '❌' : '🎭'}</Text>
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

      {/* Summon bottom sheet */}
      <SummonSheet
        visible={showSummonSheet}
        characters={characters}
        onSelect={handleSelectCharacter}
        onClose={() => setShowSummonSheet(false)}
      />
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
  summonBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  summonBtnActive: {
    borderColor: Colors.error,
    backgroundColor: `${Colors.error}22`,
  },
  summonIcon: { fontSize: 18 },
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
