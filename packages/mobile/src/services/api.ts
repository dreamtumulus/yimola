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
  ? 'http://8.137.36.31:3001'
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

// Handle 401 globally + map errors to Chinese messages
client.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    if (error.response?.status === 401) {
      await useAuthStore.getState().clearAuth();
    }
    return Promise.reject(formatError(error));
  },
);

function formatError(error: AxiosError): Error {
  if (!error.response) {
    if (error.code === 'ECONNABORTED') return new Error('请求超时，请检查网络连接');
    return new Error('网络连接失败，请检查网络设置');
  }
  const status = error.response.status;
  const serverMsg = (error.response.data as ApiResponse<unknown>)?.error;
  const map: Record<number, string> = {
    400: serverMsg ?? '请求参数错误',
    401: '登录已过期，请重新登录',
    403: '没有权限执行此操作',
    404: '资源不存在',
    409: serverMsg ?? '数据冲突，请刷新后重试',
    422: serverMsg ?? '输入数据格式错误',
    429: '操作太频繁，请稍后再试',
    500: '服务器内部错误，请稍后重试',
    502: '服务暂时不可用，请稍后重试',
    503: '服务维护中，请稍后重试',
  };
  return new Error(map[status] ?? `请求失败（${status}）`);
}

// ─── Auth ────────────────────────────────────────────────────────────────────

export const authApi = {
  register: async (email: string, password: string, displayName: string) => {
    const res = await client.post<{ token: string; user: User }>(
      '/api/auth/register',
      { email, password, displayName },
    );
    return { user: res.data.user, token: res.data.token };
  },

  login: async (email: string, password: string) => {
    const res = await client.post<{ token: string; user: User }>(
      '/api/auth/login',
      { email, password },
    );
    return { user: res.data.user, token: res.data.token };
  },

  me: async () => {
    const res = await client.get<{ user: User }>('/api/auth/me');
    return res.data.user;
  },
};

// ─── Characters ──────────────────────────────────────────────────────────────

export const charactersApi = {
  list: async () => {
    const res = await client.get<{ characters: Character[] }>('/api/characters');
    return res.data.characters;
  },

  getById: async (id: string) => {
    const res = await client.get<{ character: Character }>(`/api/characters/${id}`);
    return res.data.character;
  },

  create: async (data: Partial<Character>) => {
    const res = await client.post<{ character: Character }>('/api/characters', data);
    return res.data.character;
  },

  update: async (id: string, data: Partial<Character>) => {
    const res = await client.put<{ character: Character }>(`/api/characters/${id}`, data);
    return res.data.character;
  },

  delete: async (id: string) => {
    await client.delete(`/api/characters/${id}`);
  },

  importCard: async (formData: FormData) => {
    const res = await client.post<{ character: Character }>(
      '/api/characters/import',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return res.data.character;
  },

  autoComplete: async (data: { name: string; description?: string; personality?: string; scenario?: string }) => {
    const res = await client.post<{
      description: string;
      personality: string;
      scenario: string;
      firstMessage: string;
    }>('/api/characters/auto-complete', data);
    return res.data;
  },
};

// ─── Conversations ────────────────────────────────────────────────────────────

export const conversationsApi = {
  list: async () => {
    const res = await client.get<{ conversations: Conversation[] }>('/api/conversations');
    return res.data.conversations ?? [];
  },

  create: async (data: { characterId?: string; title: string }) => {
    const res = await client.post<{ conversation: Conversation }>('/api/conversations', data);
    return res.data.conversation;
  },

  getMessages: async (conversationId: string) => {
    const res = await client.get<{ messages: Message[] }>(
      `/api/conversations/${conversationId}/messages`,
    );
    return res.data.messages ?? [];
  },

  summon: async (conversationId: string, characterId: string) => {
    const res = await client.post<{ conversation: Conversation }>(
      `/api/conversations/${conversationId}/summon`,
      { characterId },
    );
    return res.data.conversation;
  },

  dismiss: async (conversationId: string) => {
    const res = await client.post<{ conversation: Conversation }>(
      `/api/conversations/${conversationId}/dismiss`,
    );
    return res.data.conversation;
  },
};

// ─── Settings ────────────────────────────────────────────────────────────────

export const settingsApi = {
  getHostSoul: async () => {
    const res = await client.get<{ soulText: string; hostName: string }>('/api/settings/host-soul');
    return res.data;
  },

  updateHostSoul: async (data: { soulText?: string; hostName?: string }) => {
    const res = await client.put<{ soulText: string; hostName: string }>('/api/settings/host-soul', data);
    return res.data;
  },
};

// ─── Scenarios ────────────────────────────────────────────────────────────────

export const scenariosApi = {
  list: async () => {
    const res = await client.get<{ scenarios: Scenario[] }>('/api/scenarios');
    return res.data.scenarios ?? [];
  },

  getById: async (id: string) => {
    const res = await client.get<{ scenario: Scenario }>(`/api/scenarios/${id}`);
    return res.data.scenario;
  },

  create: async (data: { title: string; description: string; characterIds: string[]; worldInfo?: string }) => {
    const res = await client.post<{ scenario: Scenario }>('/api/scenarios', data);
    return res.data.scenario;
  },

  update: async (id: string, data: Partial<Scenario>) => {
    const res = await client.put<{ scenario: Scenario }>(`/api/scenarios/${id}`, data);
    return res.data.scenario;
  },

  delete: async (id: string) => {
    await client.delete(`/api/scenarios/${id}`);
  },

  start: async (id: string) => {
    const res = await client.post<{ scenario: Scenario }>(`/api/scenarios/${id}/start`);
    return res.data.scenario;
  },

  pause: async (id: string) => {
    const res = await client.post<{ scenario: Scenario }>(`/api/scenarios/${id}/pause`);
    return res.data.scenario;
  },

  action: async (id: string, action: string) => {
    const res = await client.post<{ message: Message }>(
      `/api/scenarios/${id}/action`,
      { action },
    );
    return res.data;
  },
};

export default client;
