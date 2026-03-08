import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../stores/authStore';
import { useChatStore } from '../stores/chatStore';
import type { Message, SocketMessage, SocketTypingEvent } from '../types';

const SOCKET_URL = __DEV__
  ? 'http://localhost:3000'
  : 'https://api.yimola.app';

class SocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  connect(): void {
    if (this.socket?.connected) return;

    const token = useAuthStore.getState().token;

    this.socket = io(SOCKET_URL, {
      path: '/ws',
      auth: { token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: this.maxReconnectAttempts,
    });

    this.setupListeners();
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
    this.reconnectAttempts = 0;
  }

  joinConversation(conversationId: string): void {
    this.socket?.emit('join:conversation', { conversationId });
  }

  leaveConversation(conversationId: string): void {
    this.socket?.emit('leave:conversation', { conversationId });
  }

  sendMessage(conversationId: string, content: string): void {
    this.socket?.emit('message:send', { conversationId, content });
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
    });

    this.socket.on('disconnect', (reason: string) => {
      console.log('[Socket] Disconnected:', reason);
    });

    this.socket.on('connect_error', (err: Error) => {
      console.warn('[Socket] Connection error:', err.message);
      this.reconnectAttempts++;
    });

    // Incoming message
    this.socket.on('message:new', (data: SocketMessage) => {
      const message: Message = {
        id: Date.now().toString(),
        conversationId: data.conversationId,
        role: data.role,
        content: data.content,
        characterName: data.characterName,
        createdAt: new Date().toISOString(),
      };
      useChatStore.getState().addMessage(data.conversationId, message);
    });

    // Streaming chunk
    this.socket.on('message:chunk', (data: { conversationId: string; chunk: string }) => {
      useChatStore.getState().updateLastMessage(data.conversationId, data.chunk);
    });

    // Typing indicator
    this.socket.on('typing', (data: SocketTypingEvent) => {
      useChatStore.getState().setTyping(data.isTyping, data.characterName);
    });

    // Error from server
    this.socket.on('error', (data: { message: string }) => {
      console.error('[Socket] Server error:', data.message);
    });
  }

  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }
}

export const socketService = new SocketService();
