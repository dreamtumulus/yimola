import { create } from 'zustand';
import type { Message, Conversation, Character, Scenario } from '../types';

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: Record<string, Message[]>;
  activeCharacter: Character | null;
  activeCharacterId: string | null;
  activeCharacterName: string | null;
  characters: Character[];
  isTyping: boolean;
  typingCharacterName: string | null;
  typingIndicators: Record<string, boolean>; // characterName -> isTyping
  activeScenario: Scenario | null;
  narratorMessage: string | null;

  setConversations: (conversations: Conversation[]) => void;
  addConversation: (conversation: Conversation) => void;
  setActiveConversation: (id: string | null) => void;

  setMessages: (conversationId: string, messages: Message[]) => void;
  addMessage: (conversationId: string, message: Message) => void;
  updateLastMessage: (conversationId: string, content: string) => void;

  setActiveCharacter: (character: Character | null) => void;
  setCharacters: (characters: Character[]) => void;
  setTyping: (isTyping: boolean, characterName?: string) => void;
  setTypingForCharacter: (characterName: string, isTyping: boolean) => void;
  setActiveScenario: (scenario: Scenario | null) => void;
  setNarratorMessage: (msg: string | null) => void;

  getActiveMessages: () => Message[];
  getActiveConversation: () => Conversation | undefined;
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messages: {},
  activeCharacter: null,
  activeCharacterId: null,
  activeCharacterName: null,
  characters: [],
  isTyping: false,
  typingCharacterName: null,
  typingIndicators: {},
  activeScenario: null,
  narratorMessage: null,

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

  setActiveCharacter: (character) => set({
    activeCharacter: character,
    activeCharacterId: character?.id ?? null,
    activeCharacterName: character?.name ?? null,
  }),

  setCharacters: (characters) => set({ characters }),

  setTyping: (isTyping, characterName) =>
    set({ isTyping, typingCharacterName: characterName ?? null }),

  setTypingForCharacter: (characterName, isTyping) =>
    set((state) => ({
      typingIndicators: { ...state.typingIndicators, [characterName]: isTyping },
      isTyping: isTyping || Object.values({ ...state.typingIndicators, [characterName]: isTyping }).some(Boolean),
      typingCharacterName: isTyping ? characterName : state.typingCharacterName,
    })),

  setActiveScenario: (scenario) => set({ activeScenario: scenario }),

  setNarratorMessage: (msg) => set({ narratorMessage: msg }),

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
