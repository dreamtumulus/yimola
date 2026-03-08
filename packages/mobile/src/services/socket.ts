import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../stores/authStore';
import { useChatStore } from '../stores/chatStore';
import type { Message, SocketMessage, SocketTypingEvent, SocketIntentEvent, QueuedMessage } from '../types';

const SOCKET_URL = __DEV__
  ? 'http://localhost:3000'
  : 'https://api.yimola.app';

const BACKOFF_BASE = 1000;
const BACKOFF_MAX = 30000;
const MAX_QUEUE_SIZE = 50;

class SocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private messageQueue: QueuedMessage[] = [];
  private manualDisconnect = false;

  connect(): void {
    if (this.socket?.connected) return;

    const token = useAuthStore.getState().token;
    this.manualDisconnect = false;

    this.socket = io(SOCKET_URL, {
      path: '/ws',
      auth: { token },
      transports: ['websocket'],
      reconnection: false, // We handle reconnection manually for exponential backoff
    });

    this.setupListeners();
  }

  disconnect(): void {
    this.manualDisconnect = true;
    this.socket?.disconnect();
    this.socket = null;
    this.reconnectAttempts = 0;
    this.messageQueue = [];
  }

  joinConversation(conversationId: string): void {
    this.socket?.emit('join:conversation', { conversationId });
  }

  leaveConversation(conversationId: string): void {
    this.socket?.emit('leave:conversation', { conversationId });
  }

  sendMessage(conversationId: string, content: string): void {
    if (this.socket?.connected) {
      this.socket.emit('message:send', { conversationId, content });
    } else {
      // Queue for when connection is restored
      if (this.messageQueue.length < MAX_QUEUE_SIZE) {
        this.messageQueue.push({ conversationId, content, timestamp: Date.now() });
      }
    }
  }

  summonCharacter(conversationId: string, characterId: string): void {
    this.socket?.emit('character:summon', { conversationId, characterId });
  }

  private flushQueue(): void {
    if (this.messageQueue.length === 0) return;
    const queue = [...this.messageQueue];
    this.messageQueue = [];
    queue.forEach(({ conversationId, content }) => {
      this.socket?.emit('message:send', { conversationId, content });
    });
  }

  private scheduleReconnect(): void {
    if (this.manualDisconnect) return;
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.warn('[Socket] Max reconnect attempts reached');
      return;
    }

    const delay = Math.min(BACKOFF_BASE * Math.pow(2, this.reconnectAttempts), BACKOFF_MAX);
    this.reconnectAttempts++;
    console.log(`[Socket] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);

    setTimeout(() => {
      if (!this.manualDisconnect) {
        this.connect();
      }
    }, delay);
  }

  private setupListeners(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('[Socket] Connected:', this.socket?.id);
      this.reconnectAttempts = 0;

      // Rejoin active conversation on reconnect
      const activeId = useChatStore.getState().activeConversationId;
      if (activeId) {
        this.joinConversation(activeId);
      }

      // Flush queued messages
      this.flushQueue();
    });

    this.socket.on('disconnect', (reason: string) => {
      console.log('[Socket] Disconnected:', reason);
      // Clear all typing indicators on disconnect
      useChatStore.getState().setTyping(false);
      if (reason !== 'io client disconnect') {
        this.scheduleReconnect();
      }
    });

    this.socket.on('connect_error', (err: Error) => {
      console.warn('[Socket] Connection error:', err.message);
      this.socket?.disconnect();
      this.scheduleReconnect();
    });

    // Incoming message (host bot or general)
    this.socket.on('message:new', (data: SocketMessage) => {
      const message: Message = {
        id: Date.now().toString(),
        conversationId: data.conversationId,
        role: data.role,
        content: data.content,
        characterName: data.characterName,
        isHost: data.isHost,
        hostCommentary: data.hostCommentary,
        createdAt: new Date().toISOString(),
      };
      useChatStore.getState().addMessage(data.conversationId, message);
    });

    // Character sub-agent response: 「主人，[角色名]说："..."」
    this.socket.on('character_response', (data: SocketMessage) => {
      const message: Message = {
        id: Date.now().toString(),
        conversationId: data.conversationId,
        role: 'assistant',
        content: data.content,
        characterName: data.characterName,
        isHost: false,
        createdAt: new Date().toISOString(),
      };
      useChatStore.getState().addMessage(data.conversationId, message);
      if (data.characterName) {
        useChatStore.getState().setTypingForCharacter(data.characterName, false);
      }
    });

    // Scenario narration: scene description in narrator style
    this.socket.on('scenario_narration', (data: { conversationId: string; content: string }) => {
      const message: Message = {
        id: Date.now().toString(),
        conversationId: data.conversationId,
        role: 'narrator',
        content: data.content,
        createdAt: new Date().toISOString(),
      };
      useChatStore.getState().addMessage(data.conversationId, message);
    });

    // Streaming chunk (appended to last message)
    this.socket.on('message:chunk', (data: { conversationId: string; chunk: string }) => {
      useChatStore.getState().updateLastMessage(data.conversationId, data.chunk);
    });

    // Typing indicator (generic or per character)
    this.socket.on('typing', (data: SocketTypingEvent) => {
      if (data.characterName) {
        useChatStore.getState().setTypingForCharacter(data.characterName, data.isTyping);
      } else {
        useChatStore.getState().setTyping(data.isTyping);
      }
    });

    // Host bot detected user intent (e.g., wants to create a character)
    this.socket.on('intent_detected', (data: SocketIntentEvent) => {
      console.log('[Socket] Intent detected:', data.intent, data.parameters);
      // Intent is surfaced via special system message
      const message: Message = {
        id: Date.now().toString(),
        conversationId: data.conversationId,
        role: 'system',
        content: `intent:${data.intent}`,
        createdAt: new Date().toISOString(),
      };
      useChatStore.getState().addMessage(data.conversationId, message);
    });

    // Error from server
    this.socket.on('error', (data: { message: string }) => {
      console.error('[Socket] Server error:', data.message);
    });
  }

  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  getQueueLength(): number {
    return this.messageQueue.length;
  }
}

export const socketService = new SocketService();
