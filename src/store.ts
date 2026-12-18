import { create } from "zustand";
import type { AppFile } from "./models/AppFile";
import type { Page } from "./models/Page";

const SETTINGS_KEY = "lazypdf-settings";

interface StoreState {
  files: AppFile[];
  pages: Page[];
  gridColumns: number;
  busy: boolean;
  canUndo: boolean;
  canRedo: boolean;
  ready: boolean;
  error: string | null;
}

interface StoreActions {
  // State hydration from server
  hydrate: (files: AppFile[], pages: Page[], canUndo: boolean, canRedo: boolean) => void;

  // File management
  addFile: (file: AppFile) => void;
  addPagesToFile: (fileId: string, pages: Page[]) => void;
  removeFile: (fileId: string) => void;
  updateFile: (fileId: string, updates: Partial<AppFile>) => void;
  reorderFiles: (fromIndex: number, toIndex: number) => void;

  // Page management (local state updates after server confirms)
  setPages: (pages: Page[]) => void;
  updatePage: (pageId: string, updates: Partial<Page>) => void;
  updatePagesFromResult: (results: Array<{ id: string; changes: Partial<Page> }>) => void;
  removePagesLocally: (pageIds: string[]) => void;

  // Selection
  toggleSelection: (pageId: string) => void;
  selectByIds: (ids: string[]) => void;
  selectAll: () => void;
  clearSelection: () => void;
  invertSelection: () => void;

  // File ID replacement (temp ID -> server ID)
  replaceFileId: (tempId: string, serverFile: { id: string; name: string }, pages: Page[]) => void;

  // UI
  setGridColumns: (cols: number) => void;
  setBusy: (busy: boolean) => void;
  setUndoRedo: (canUndo: boolean, canRedo: boolean) => void;
  setReady: (ready: boolean) => void;
  setError: (msg: string | null) => void;
  reset: () => void;
}

function loadSettings(): { gridColumns: number } {
  // Phones start on 2 columns, wider screens on 3.
  const defaults = { gridColumns: window.innerWidth < 768 ? 2 : 3 };
  try {
    const raw = sessionStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    return JSON.parse(raw);
  } catch {
    return defaults;
  }
}

const savedSettings = loadSettings();

const useStore = create<StoreState & StoreActions>()(
  (set, get) => ({
    files: [],
    pages: [],
    gridColumns: savedSettings.gridColumns,
    busy: false,
    canUndo: false,
    canRedo: false,
    ready: false,
    error: null,

    hydrate: (files, pages, canUndo, canRedo) =>
      set({ files, pages: pages.map((p) => ({ ...p, selected: false })), canUndo, canRedo, ready: true }),

    addFile: (file) =>
      set((state) => ({ files: [...state.files, file] })),

    addPagesToFile: (fileId, pages) => {
      const { files } = get();
      if (!files.some((f) => f.id === fileId)) return;
      set((state) => ({ pages: [...state.pages, ...pages] }));
    },

    removeFile: (fileId) =>
      set((state) => ({
        files: state.files.filter((f) => f.id !== fileId),
        pages: state.pages.filter((p) => p.fileId !== fileId),
      })),

    updateFile: (fileId, updates) =>
      set((state) => ({
        files: state.files.map((f) => (f.id === fileId ? { ...f, ...updates } : f)),
      })),

    reorderFiles: (fromIndex, toIndex) =>
      set((state) => {
        const newFiles = [...state.files];
        const [moved] = newFiles.splice(fromIndex, 1);
        newFiles.splice(toIndex, 0, moved);
        return { files: newFiles };
      }),

    setPages: (pages) =>
      set({ pages: pages.map((p) => ({ ...p, selected: get().pages.find((ep) => ep.id === p.id)?.selected ?? false })) }),

    updatePage: (pageId, updates) =>
      set((state) => ({
        pages: state.pages.map((p) => (p.id === pageId ? { ...p, ...updates } : p)),
      })),

    updatePagesFromResult: (results) =>
      set((state) => ({
        pages: state.pages.map((p) => {
          const u = results.find((r) => r.id === p.id);
          return u ? { ...p, ...u.changes } : p;
        }),
      })),

    replaceFileId: (tempId, serverFile, newPages) =>
      set((state) => ({
        files: state.files.map((f) =>
          f.id === tempId ? { ...f, id: serverFile.id, name: serverFile.name, loading: false } : f,
        ),
        pages: [...state.pages, ...newPages],
      })),

    removePagesLocally: (pageIds) =>
      set((state) => {
        const ids = new Set(pageIds);
        const newPages = state.pages.filter((p) => !ids.has(p.id));
        const fileIdsWithPages = new Set(newPages.map((p) => p.fileId));
        return {
          pages: newPages,
          files: state.files.filter((f) => fileIdsWithPages.has(f.id) || f.loading),
        };
      }),

    toggleSelection: (pageId) =>
      set((state) => ({
        pages: state.pages.map((p) =>
          p.id === pageId ? { ...p, selected: !p.selected } : p,
        ),
      })),

    selectByIds: (ids) => {
      const idSet = new Set(ids);
      set((state) => ({
        pages: state.pages.map((p) => ({ ...p, selected: idSet.has(p.id) })),
      }));
    },

    selectAll: () =>
      set((state) => ({
        pages: state.pages.map((p) => ({ ...p, selected: true })),
      })),

    clearSelection: () =>
      set((state) => ({
        pages: state.pages.map((p) => ({ ...p, selected: false })),
      })),

    invertSelection: () =>
      set((state) => ({
        pages: state.pages.map((p) => ({ ...p, selected: !p.selected })),
      })),

    setGridColumns: (cols) => set({ gridColumns: cols }),
    setBusy: (busy) => set({ busy }),
    setUndoRedo: (canUndo, canRedo) => set({ canUndo, canRedo }),
    setReady: (ready) => set({ ready }),
    setError: (msg) => set({ error: msg }),
    reset: () => set({ files: [], pages: [], canUndo: false, canRedo: false, error: null }),
  }),
);

// Persist grid columns only
useStore.subscribe((state) => {
  try {
    sessionStorage.setItem(SETTINGS_KEY, JSON.stringify({ gridColumns: state.gridColumns }));
  } catch {}
});

export default useStore;
