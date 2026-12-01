import { create } from 'zustand';
import {
  api,
  errorMessage,
  type ProductPayload,
} from '@/lib/api';
import type { Product } from '@/lib/types';

const PAGE_SIZE = 8;

interface ProductsState {
  items: Product[];
  page: number;
  limit: number;
  hasMore: boolean;
  loading: boolean;
  importing: boolean;
  search: string;
  error: string | null;
  notice: string | null;
  loadFirstPage: (search?: string) => Promise<void>;
  loadMore: () => Promise<void>;
  createProduct: (payload: ProductPayload) => Promise<boolean>;
  deleteProduct: (sku: string) => Promise<void>;
  importFromDummyJson: () => Promise<void>;
  clearFeedback: () => void;
}

export const useProductsStore = create<ProductsState>()((set, get) => ({
  items: [],
  page: 0,
  limit: PAGE_SIZE,
  hasMore: true,
  loading: false,
  importing: false,
  search: '',
  error: null,
  notice: null,

  async loadFirstPage(search) {
    const term = search ?? get().search;
    set({
      items: [],
      page: 0,
      hasMore: true,
      loading: true,
      error: null,
      notice: null,
      search: term,
    });

    try {
      const result = await api.products.list({
        page: 1,
        limit: get().limit,
        search: term || undefined,
      });
      set({
        items: result.data,
        page: 1,
        hasMore: result.meta.hasMore,
      });
    } catch (error) {
      set({ error: errorMessage(error), hasMore: false });
    } finally {
      set({ loading: false });
    }
  },

  async loadMore() {
    const state = get();
    if (state.loading || !state.hasMore) return;

    const nextPage = state.page + 1;
    set({ loading: true, error: null });

    try {
      const result = await api.products.list({
        page: nextPage,
        limit: state.limit,
        search: state.search || undefined,
      });
      set((current) => ({
        items: mergeUnique(current.items, result.data),
        page: nextPage,
        hasMore: result.meta.hasMore,
      }));
    } catch (error) {
      set({ error: errorMessage(error) });
    } finally {
      set({ loading: false });
    }
  },

  async createProduct(payload) {
    set({ error: null, notice: null });
    try {
      const product = await api.products.create(payload);
      set((current) => ({
        items: [product, ...current.items.filter((item) => item.sku !== product.sku)],
        notice: `Product "${product.sku}" created`,
      }));
      return true;
    } catch (error) {
      set({ error: errorMessage(error) });
      return false;
    }
  },

  async deleteProduct(sku) {
    set({ error: null, notice: null });
    try {
      await api.products.remove(sku);
      set((current) => ({
        items: current.items.filter((item) => item.sku !== sku),
        notice: `Product "${sku}" deleted`,
      }));
    } catch (error) {
      set({ error: errorMessage(error) });
    }
  },

  async importFromDummyJson() {
    set({ importing: true, error: null, notice: null });
    try {
      const result = await api.products.importFromDummyJson(100);
      await get().loadFirstPage();
      set({
        notice: `Imported ${result.inserted} product(s), skipped ${result.skipped} duplicate(s)`,
      });
    } catch (error) {
      set({ error: errorMessage(error) });
    } finally {
      set({ importing: false });
    }
  },

  clearFeedback() {
    set({ error: null, notice: null });
  },
}));

function mergeUnique(current: Product[], incoming: Product[]): Product[] {
  const seen = new Set(current.map((product) => product.sku));
  return [...current, ...incoming.filter((product) => !seen.has(product.sku))];
}
