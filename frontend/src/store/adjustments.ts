import { create } from 'zustand';
import {
  api,
  errorMessage,
  type AdjustmentPatch,
  type AdjustmentPayload,
} from '@/lib/api';
import type { Adjustment } from '@/lib/types';

const PAGE_SIZE = 10;

interface AdjustmentsState {
  items: Adjustment[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  loading: boolean;
  error: string | null;
  notice: string | null;
  fetchPage: (page?: number) => Promise<void>;
  createAdjustment: (payload: AdjustmentPayload) => Promise<boolean>;
  updateAdjustment: (id: number, patch: AdjustmentPatch) => Promise<boolean>;
  deleteAdjustment: (id: number) => Promise<void>;
  clearFeedback: () => void;
}

export const useAdjustmentsStore = create<AdjustmentsState>()((set, get) => ({
  items: [],
  page: 1,
  limit: PAGE_SIZE,
  total: 0,
  totalPages: 1,
  loading: false,
  error: null,
  notice: null,

  async fetchPage(page) {
    const target = page ?? get().page;
    set({ loading: true, error: null });

    try {
      const result = await api.adjustments.list({
        page: target,
        limit: get().limit,
      });
      set({
        items: result.data,
        page: result.meta.page,
        total: result.meta.total,
        totalPages: result.meta.totalPages,
      });
    } catch (error) {
      set({ error: errorMessage(error) });
    } finally {
      set({ loading: false });
    }
  },

  async createAdjustment(payload) {
    set({ error: null, notice: null });
    try {
      await api.adjustments.create(payload);
      await get().fetchPage(1);
      set({ notice: `Adjustment for "${payload.sku}" recorded` });
      return true;
    } catch (error) {
      set({ error: errorMessage(error) });
      return false;
    }
  },

  async updateAdjustment(id, patch) {
    set({ error: null, notice: null });
    try {
      await api.adjustments.update(id, patch);
      await get().fetchPage();
      set({ notice: `Adjustment #${id} updated` });
      return true;
    } catch (error) {
      set({ error: errorMessage(error) });
      return false;
    }
  },

  async deleteAdjustment(id) {
    set({ error: null, notice: null });
    try {
      await api.adjustments.remove(id);
      const state = get();
      const nextPage = state.items.length === 1 && state.page > 1 ? state.page - 1 : state.page;
      await get().fetchPage(nextPage);
      set({ notice: `Adjustment #${id} deleted` });
    } catch (error) {
      set({ error: errorMessage(error) });
    }
  },

  clearFeedback() {
    set({ error: null, notice: null });
  },
}));
