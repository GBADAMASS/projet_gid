import { api } from './api';

export interface ArticleTypeField {
  id: string;
  key: string;
  label: string;
  fieldType: 'text' | 'number' | 'amount' | 'date' | 'boolean' | 'select' | 'geo' | 'file';
  required: boolean;
  options: string[] | null;
  position: number;
}

export interface ArticleTypeOut {
  id: string;
  code: string;
  label: string;
  category: string;
  uniqueItem: boolean;
  transferable: boolean;
  active: boolean;
  fields: ArticleTypeField[];
}

export interface FamilyOut {
  id: string;
  code: string;
  name: string;
  articleTypeCode: string;
  valuationMethod: string;
  exitStrategy: string;
}

export interface ArticleOut {
  id: string;
  code: string;
  name: string;
  description: string | null;
  articleTypeCode: string;
  familyId: string | null;
  status: string;
  salePrice: number;
  currency: string;
  tracking: 'aucun' | 'lot' | 'serie';
  uniqueItem: boolean;
  fields: Record<string, unknown> | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export const catalogApi = {
  articleTypes: () => api<ArticleTypeOut[]>('/central/article-types'),
  families: () => api<FamilyOut[]>('/catalog/families'),
  articles: (params?: { q?: string; status?: string }) => {
    const qs = new URLSearchParams({ size: '200' });
    if (params?.q) qs.set('q', params.q);
    if (params?.status) qs.set('status', params.status);
    return api<{ items: ArticleOut[]; total: number }>(`/catalog/articles?${qs.toString()}`);
  },
  createArticle: (body: {
    code: string;
    name: string;
    description?: string | null;
    articleTypeCode: string;
    familyId?: string | null;
    salePrice: number;
    tracking: 'aucun' | 'lot' | 'serie';
    fields?: Record<string, unknown> | null;
  }) => api<ArticleOut>('/catalog/articles', { method: 'POST', body }),
  updateArticle: (id: string, body: Record<string, unknown>) =>
    api<ArticleOut>(`/catalog/articles/${id}`, { method: 'PATCH', body }),
};
