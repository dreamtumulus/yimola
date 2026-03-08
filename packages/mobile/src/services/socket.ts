import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../stores/authStore';
import { useChatStore } from '../stores/chatStore';
import type { Message, QueuedMessage } from '../types';

const SOCKET_URL = __DEV__
  ? 'http://8.137.36.31:3001'
  : 'https://api.yimola.app';

const BACKOFF_BASE = 1000;
const BACKOFF_MAX = 30000;

class SocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private messageQueue: QueuedMessage[] = [];
  private manualDisconnect = false;

  connect(): void {
    if (this.socket?.connected) return;

    const token = useAuthStore.getState().token;
    if (!token) return;

    this.manualDisconnect = false;

    this.socket = io(SOCKET_URL, {
      path: '/socket.io',
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: false,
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
    this.socket?.emit('join_conversation', conversationId);
  }

  leaveConversation(conversationId: string): void {
    this.socket?.emit('leave_conversation', conversationId);
  }

  sendMessage(conversationId: string, content: string): void {
    if (this.socket?.connected) {
      this.socket.emit('send_message', { conversationId, content });
    } else {
      // Fallback: send via HTTP
      this.sendViaHttp(conversationId, content);
    }
  }

  summonCharacter(conversationId: string, characterId: string): void {
    this.socket?.emit('summon_character', { conversationId, characterId });
  }

  dismissCharacter(conversationId: string): void {
    this.socket?.emit('dismiss_character', { conversationId });
  }

  private async sendViaHttp(conversationId: string, content: string): Promise<void> {
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch(`${SOCKET_URL}/api/chat/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ conversationId, content }),
      });

      if (!res.ok) {
        console.error('[Socket] HTTP fallback failed:', res.status);
        return;
      }

      const data = await res.json();

      // Add assistant response to store
      if (data.assistantMessage) {
        const msg: Message = {
          id: data.assistantMessage.id,
          conversationId,
          role: 'assistant',
          content: data.assistantMessage.content,
          characterName: data.assistantMessage.characterName,
          isHost: true,
          createdAt: data.assistantMessage.createdAt,
        };
        useChatStore.getState().addMessage(conversationId, msg);
      }
    } catch (err) {
      console.error('[Socket] HTTP fallback error:', err);
    }
  }

  private scheduleReconnect(): void {
    if (this.manualDisconnect) return;
    if (this.reconnectAttempts >= this.maxReconnectAttempts) return;

    const delay = Math.min(BACKOFF_BASE * Math.pow(2, this.reconnectAttempts), BACKOFF_MAX);
    this.reconnectAttempts++;

    setTimeout(() => {
      if (!this.manualDisconnect) this.connect();
    }, delay);
  }

  private setupListeners(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('[Socket] Connected');
      this.reconnectAttempts = 0;

      const activeId = useChatStore.getState().activeConversationId;
      if (activeId) this.joinConversation(activeId);
    });

    this.socket.on('disconnect', (reason: string) => {
      console.log('[Socket] Disconnected:', reason);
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

    // Server sends full message result
    this.socket.on('message', (data: {
      conversationId: string;
      userMessage: Message;
      assistantMessage: Message;
    }) => {
      // Add assistant response
      const msg: Message = {
        id: data.assistantMessage.id ?? Date.now().toString(),
        conversationId: data.conversationId,
        role: data.assistantMessage.role ?? 'assistant',
        content: data.assistantMessage.content,
        characterName: data.assistantMessage.characterName,
        isHost: true,
        createdAt: data.assistantMessage.createdAt ?? new Date().toISOString(),
      };
      useChatStore.getState().addMessage(data.conversationId, msg);
      useChatStore.getState().setTyping(false);
    });

    // Character response
    this.socket.on('character_response', (data: {
      conversationId: string;
      message: Message;
    }) => {
      const msg: Message = {
        id: data.message.id ?? Date.now().toString(),
        conversationId: data.conversationId,
        role: 'assistant',
        content: data.message.content,
        characterName: data.message.characterName,
        isHost: false,
        createdAt: data.message.createdAt ?? new Date().toISOString(),
      };
      useChatStore.getState().addMessage(data.conversationId, msg);
    });

    // Scenario narration
    this.socket.on('scenario_narration', (data: {
      conversationId: string;
      narration: string;
    }) => {
      const msg: Message = {
        id: Date.now().toString(),
        conversationId: data.conversationId,
        role: 'narrator',
        content: data.narration,
        createdAt: new Date().toISOString(),
      };
      useChatStore.getState().addMessage(data.conversationId, msg);
    });

    // Typing indicators
    this.socket.on('host_typing', (data: { isTyping: boolean }) => {
      useChatStore.getState().setTyping(data.isTyping);
    });

    this.socket.on('character_typing', (data: {
      characterName: string;
      isTyping: boolean;
    }) => {
      useChatStore.getState().setTypingForCharacter(data.characterName, data.isTyping);
    });

    // Conversation history on join
    this.socket.on('conversation_history', (data: {
      conversationId: string;
      messages: Message[];
    }) => {
      useChatStore.getState().setMessages(data.conversationId, data.messages);
    });

    // Narrator comment — show as floating toast
    this.socket.on('narrator_comment', (data: {
      conversationId: string;
      comment: string;
    }) => {
      useChatStore.getState().setNarratorMessage(data.comment);
      // Also add to message list as narrator role
      useChatStore.getState().addMessage(data.conversationId, {
        id: Date.now().toString(),
        conversationId: data.conversationId,
        role: 'narrator',
        content: data.comment,
        createdAt: new Date().toISOString(),
      });
    });

    // Proactive message from host
    this.socket.on('proactive_message', (data: {
      conversationId: string;
      message: Message;
    }) => {
      const msg: Message = {
        id: data.message.id ?? Date.now().toString(),
        conversationId: data.conversationId,
        role: 'assistant',
        content: data.message.content,
        characterName: data.message.characterName,
        isHost: true,
        createdAt: data.message.createdAt ?? new Date().toISOString(),
      };
      useChatStore.getState().addMessage(data.conversationId, msg);
    });

    this.socket.on('error', (data: { message: string }) => {
      console.error('[Socket] Server error:', data.message);
    });
  }

  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }
}

export const socketService = new SocketService();
