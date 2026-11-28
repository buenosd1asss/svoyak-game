import { CategoryDTO, QuestionWithAnswer, RoomStateSnapshot } from '@svoyak/shared';

const API_BASE = import.meta.env.VITE_API_URL || '';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers || {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Ошибка сервера (${res.status})`);
  }
  return data as T;
}

export const api = {
  createRoom: () =>
    request<{ code: string; roomId: string; hostToken: string; state: RoomStateSnapshot }>(
      '/api/rooms',
      { method: 'POST' }
    ),

  checkRoom: (code: string) =>
    request<{ code: string; status: string; currentRound: number; playerCount: number }>(
      `/api/rooms/${encodeURIComponent(code.trim().toUpperCase())}`
    ),

  joinRoom: (code: string, name: string) =>
    request<{
      code: string;
      playerId: string;
      playerToken: string;
      playerName: string;
      state: RoomStateSnapshot;
    }>(`/api/rooms/${encodeURIComponent(code.trim().toUpperCase())}/join`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),

  listCategories: (includeQuestions = false) =>
    request<CategoryDTO[]>(`/api/categories?includeQuestions=${includeQuestions}`),

  createCategory: (payload: { name: string; description?: string | null }) =>
    request<CategoryDTO>('/api/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCategory: (id: string, payload: { name?: string; description?: string | null }) =>
    request<CategoryDTO>(`/api/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteCategory: (id: string) =>
    request<void>(`/api/categories/${id}`, { method: 'DELETE' }),

  listQuestions: (categoryId?: string) =>
    request<QuestionWithAnswer[]>(
      `/api/questions${categoryId ? `?categoryId=${encodeURIComponent(categoryId)}` : ''}`
    ),

  createQuestion: (payload: {
    categoryId: string;
    text: string;
    answer: string;
    value: number;
    difficulty: number;
    imageUrl?: string | null;
    explanation?: string | null;
    roundHint: number;
  }) =>
    request<QuestionWithAnswer>('/api/questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateQuestion: (
    id: string,
    payload: Partial<{
      categoryId: string;
      text: string;
      answer: string;
      value: number;
      difficulty: number;
      imageUrl: string | null;
      explanation: string | null;
      roundHint: number;
    }>
  ) =>
    request<QuestionWithAnswer>(`/api/questions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteQuestion: (id: string) =>
    request<void>(`/api/questions/${id}`, { method: 'DELETE' }),

  uploadImage: (file: File) => {
    const fd = new FormData();
    fd.append('image', file);
    return request<{ imageUrl: string; filename: string }>('/api/uploads/image', {
      method: 'POST',
      body: fd,
    });
  },

  deleteImage: (imageUrl: string) =>
    request<void>('/api/uploads/image', {
      method: 'DELETE',
      body: JSON.stringify({ imageUrl }),
    }),

  exportLibraryUrl: () => `${API_BASE}/api/questions/export`,

  importLibrary: (jsonData: unknown) =>
    request<{ importedCategories: number; importedQuestions: number }>('/api/questions/import', {
      method: 'POST',
      body: JSON.stringify(jsonData),
    }),
};
