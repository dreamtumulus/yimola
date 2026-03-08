export interface User {
  id: string;
  email: string;
  displayName: string;
  avatar?: string;
  createdAt: string;
}

export interface Character {
  id: string;
  name: string;
  description: string;
  personality: string;
  scenario: string;
  firstMessage: string;
  avatar?: string;
  isBuiltin: boolean;
  isOnline?: boolean;
  cardData?: SillyTavernCard;
}

export interface SillyTavernCard {
  name: string;
  description: string;
  personality: string;
  scenario: string;
  first_mes: string;
  mes_example: string;
  creator_notes?: string;
  tags?: string[];
}

export type MessageRole = 'user' | 'assistant' | 'system' | 'narrator';

export interface Message {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  characterName?: string;
  isHost?: boolean;
  hostCommentary?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  userId: string;
  characterId?: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastMessage?: Message;
}

export interface Scenario {
  id: string;
  userId: string;
  title: string;
  description: string;
  characters: Character[];
  status: 'active' | 'paused' | 'completed';
  worldInfo?: string;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
  error?: string;
}

// Navigation types
export type RootStackParamList = {
  Login: undefined;
  Main: undefined;
  CharacterCreate: undefined;
  CharacterDetail: { characterId: string };
  ScenarioCreate: undefined;
};

export type DrawerParamList = {
  Home: undefined;
  Chat: { conversationId?: string };
  Characters: undefined;
  Scenarios: undefined;
  Settings: undefined;
};

// Socket event types
export interface SocketMessage {
  conversationId: string;
  content: string;
  role: MessageRole;
  characterName?: string;
  isHost?: boolean;
  hostCommentary?: string;
}

export interface SocketTypingEvent {
  conversationId: string;
  characterName?: string;
  isTyping: boolean;
}

export interface SocketIntentEvent {
  conversationId: string;
  intent: string;
  parameters?: Record<string, unknown>;
}

export interface QueuedMessage {
  conversationId: string;
  content: string;
  timestamp: number;
}
