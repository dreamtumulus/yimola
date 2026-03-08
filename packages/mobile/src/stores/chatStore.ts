import { create } from 'zustand';
import type { Message, Conversation, Character } from '../types';

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: Record<string, Message[]>;
  activeCharacter: Character | null;
  isTyping: boolean;
  typingCharacterName: string | null;

  setConversations: (conversations: Conversation[]) => void;
  addConversation: (conversation: Conversation) => void;
  setActiveConversation: (id: string | null) => void;

  setMessages: (conversationId: string, messages: Message[]) => void;
  addMessage: (conversationId: string, message: Message) => void;
  updateLastMessage: (conversationId: string, content: string) => void;

  setActiveCharacter: (character: Character | null) => void;
  setTyping: (isTyping: boolean, characterName?: string) => void;

  getActiveMessages: () => Message[];
  getActiveConversation: () => Conversation | undefined;
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messages: {},
  activeCharacter: null,
  isTyping: false,
  typingCharacterName: null,

  setConversations: (conversations) => set({ conversations }),

  addConversation: (conversation) =>
    set((state) => ({
      conversations: [conversation, ...state.conversations],
    })),

  setActiveConversation: (id) => set({ activeConversationId: id }),

  setMessages: (conversationId, messages) =>
    set((state) => ({
      messages: { ...state.messages, [conversationId]: messages },
    })),

  addMessage: (conversationId, message) =>
    set((state) => {
      const existing = state.messages[conversationId] ?? [];
      return {
        messages: {
          ...state.messages,
          [conversationId]: [...existing, message],
        },
      };
    }),

  updateLastMessage: (conversationId, content) =>
    set((state) => {
      const msgs = state.messages[conversationId];
      if (!msgs || msgs.length === 0) return state;
      const updated = [...msgs];
      updated[updated.length - 1] = {
        ...updated[updated.length - 1],
        content,
      };
      return { messages: { ...state.messages, [conversationId]: updated } };
    }),

  setActiveCharacter: (character) => set({ activeCharacter: character }),

  setTyping: (isTyping, characterName) =>
    set({ isTyping, typingCharacterName: characterName ?? null }),

  getActiveMessages: () => {
    const state = get();
    if (!state.activeConversationId) return [];
    return state.messages[state.activeConversationId] ?? [];
  },

  getActiveConversation: () => {
    const state = get();
    return state.conversations.find((c) => c.id === state.activeConversationId);
  },
}));
