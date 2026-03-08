import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '../stores/authStore';
import type {
  User,
  Character,
  Conversation,
  Message,
  Scenario,
  AuthTokens,
  ApiResponse,
} from '../types';

const BASE_URL = __DEV__
  ? 'http://localhost:3000'
  : 'https://api.yimola.app';

const client: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach auth token to every request
client.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = useAuthStore.getState().token;
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Handle 401 globally
client.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    if (error.response?.status === 401) {
      await useAuthStore.getState().clearAuth();
    }
    return Promise.reject(error);
  },
);

// ─── Auth ────────────────────────────────────────────────────────────────────

export const authApi = {
  register: async (email: string, password: string, displayName: string) => {
    const res = await client.post<ApiResponse<{ user: User; tokens: AuthTokens }>>(
      '/api/auth/register',
      { email, password, displayName },
    );
    return res.data.data;
  },

  login: async (email: string, password: string) => {
    const res = await client.post<ApiResponse<{ user: User; tokens: AuthTokens }>>(
      '/api/auth/login',
      { email, password },
    );
    return res.data.data;
  },

  me: async () => {
    const res = await client.get<ApiResponse<User>>('/api/auth/me');
    return res.data.data;
  },
};

// ─── Characters ──────────────────────────────────────────────────────────────

export const charactersApi = {
  list: async () => {
    const res = await client.get<ApiResponse<Character[]>>('/api/characters');
    return res.data.data;
  },

  create: async (data: Partial<Character>) => {
    const res = await client.post<ApiResponse<Character>>('/api/characters', data);
    return res.data.data;
  },

  update: async (id: string, data: Partial<Character>) => {
    const res = await client.put<ApiResponse<Character>>(`/api/characters/${id}`, data);
    return res.data.data;
  },

  delete: async (id: string) => {
    await client.delete(`/api/characters/${id}`);
  },

  importCard: async (formData: FormData) => {
    const res = await client.post<ApiResponse<Character>>(
      '/api/characters/import',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return res.data.data;
  },
};

// ─── Conversations ────────────────────────────────────────────────────────────

export const conversationsApi = {
  list: async () => {
    const res = await client.get<ApiResponse<Conversation[]>>('/api/conversations');
    return res.data.data;
  },

  getMessages: async (conversationId: string) => {
    const res = await client.get<ApiResponse<Message[]>>(
      `/api/conversations/${conversationId}/messages`,
    );
    return res.data.data;
  },
};

// ─── Scenarios ────────────────────────────────────────────────────────────────

export const scenariosApi = {
  list: async () => {
    const res = await client.get<ApiResponse<Scenario[]>>('/api/scenarios');
    return res.data.data;
  },

  create: async (data: Partial<Scenario>) => {
    const res = await client.post<ApiResponse<Scenario>>('/api/scenarios', data);
    return res.data.data;
  },

  start: async (id: string) => {
    const res = await client.post<ApiResponse<Scenario>>(`/api/scenarios/${id}/start`);
    return res.data.data;
  },

  action: async (id: string, action: string) => {
    const res = await client.post<ApiResponse<{ message: Message }>>(
      `/api/scenarios/${id}/action`,
      { action },
    );
    return res.data.data;
  },
};

export default client;
