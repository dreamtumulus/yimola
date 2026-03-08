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

  getById: async (id: string) => {
    const res = await client.get<ApiResponse<Character>>(`/api/characters/${id}`);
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

  create: async (data: { characterId?: string; title: string }) => {
    const res = await client.post<ApiResponse<Conversation>>('/api/conversations', data);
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

  getById: async (id: string) => {
    const res = await client.get<ApiResponse<Scenario>>(`/api/scenarios/${id}`);
    return res.data.data;
  },

  create: async (data: { title: string; description: string; characterIds: string[]; worldInfo?: string }) => {
    const res = await client.post<ApiResponse<Scenario>>('/api/scenarios', data);
    return res.data.data;
  },

  update: async (id: string, data: Partial<Scenario>) => {
    const res = await client.put<ApiResponse<Scenario>>(`/api/scenarios/${id}`, data);
    return res.data.data;
  },

  delete: async (id: string) => {
    await client.delete(`/api/scenarios/${id}`);
  },

  start: async (id: string) => {
    const res = await client.post<ApiResponse<Scenario>>(`/api/scenarios/${id}/start`);
    return res.data.data;
  },

  pause: async (id: string) => {
    const res = await client.post<ApiResponse<Scenario>>(`/api/scenarios/${id}/pause`);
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
