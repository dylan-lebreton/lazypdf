import { useEffect, useRef, useState } from "react";
import {
  DndContext,
  closestCenter,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import useStore from "../store";
import {
  rotatePages,
  resizePages,
  watermarkPages,
  deletePages,
  reorderPage,
  resetPages,
  thumbnailUrl,
} from "../api";
import type { Page } from "../models/Page";
import { DIMENSION_PRESETS, getPresetLabel } from "../models/presets";
import useHasHover from "../hooks/useHasHover";

function applyOpResult(result: { pages: Array<{ id: string; width: number; height: number; version: number; size_bytes: number; content_type: string; position: number }>; can_undo: boolean; can_redo: boolean }) {
  const updates = result.pages.map((p) => ({
    id: p.id,
    changes: {
      width: p.width,
      height: p.height,
      version: p.version,
      sizeBytes: p.size_bytes,
      contentType: p.content_type,
      position: p.position,
    } as Partial<Page>,
  }));
  if (updates.length > 0) {
    useStore.getState().updatePagesFromResult(updates);
  }
  useStore.getState().setUndoRedo(result.can_undo, result.can_redo);
}

function useDimensionEditor(page: Page) {
  const aspect = page.width / page.height;
  const [editW, setEditW] = useState(String(Math.round(page.width)));
  const [editH, setEditH] = useState(String(Math.round(page.height)));
  const [lockRatio, setLockRatio] = useState(true);

  const syncFromPage = () => {
    setEditW(String(Math.round(page.width)));
    setEditH(String(Math.round(page.height)));
  };

  const handleWidthChange = (val: string) => {
    setEditW(val);
    if (lockRatio) {
      const n = Number(val);
      if (n > 0) setEditH(String(Math.round(n / aspect)));
    }
  };

  const handleHeightChange = (val: string) => {
    setEditH(val);
    if (lockRatio) {
      const n = Number(val);
      if (n > 0) setEditW(String(Math.round(n * aspect)));
    }
  };

  const applyPreset = (label: string) => {
    if (label === "Original") {
      setEditW(String(Math.round(page.originalWidth)));
      setEditH(String(Math.round(page.originalHeight)));
      return;
    }
    const preset = DIMENSION_PRESETS.find((p) => p.label === label);
    if (!preset || preset.w <= 0) return;
    const isPortrait = Number(editH) >= Number(editW);
    const w = isPortrait ? Math.min(preset.w, preset.h) : Math.max(preset.w, preset.h);
    const h = isPortrait ? Math.max(preset.w, preset.h) : Math.min(preset.w, preset.h);
    setEditW(String(w));
    setEditH(String(h));
  };

  const resolveValues = () => ({
    w: Math.max(1, Math.round(Number(editW) || page.width)),
    h: Math.max(1, Math.round(Number(editH) || page.height)),
  });

  const currentLabel = getPresetLabel(Number(editW), Number(editH), page.originalWidth, page.originalHeight);

  return {
    editW, editH, lockRatio, setLockRatio, currentLabel,
    handleWidthChange, handleHeightChange, applyPreset, resolveValues, syncFromPage,
  };
}

function LockRatioIcon({ locked, size = 12 }: { locked: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      {locked ? (
        <>
          <path d="M12 2 L12 8" />
          <path d="M12 16 L12 22" />
          <circle cx="12" cy="12" r="3" />
        </>
      ) : (
        <>
          <path d="M12 2 L12 9" />
          <path d="M12 15 L12 22" />
          <path d="M9 12 L15 12" />
        </>
      )}
    </svg>
  );
}

interface EditableDimensionsProps {
  page: Page;
  pageNumber: number;
  totalPages: number;
  onResize: (id: string, w: number, h: number) => void;
  onMove: (pageId: string, newPosition: number) => void;
}

function EditableDimensions({ page, pageNumber, totalPages, onResize, onMove }: EditableDimensionsProps) {
  const [editing, setEditing] = useState(false);
  const [editingPage, setEditingPage] = useState(false);
  const [editPageNum, setEditPageNum] = useState(String(pageNumber));
  const containerRef = useRef<HTMLDivElement>(null);
  const pageInputRef = useRef<HTMLInputElement>(null);
  const committedRef = useRef(false);
  const dim = useDimensionEditor(page);

  const startEdit = () => {
    committedRef.current = false;
    dim.syncFromPage();
    setEditing(true);
  };

  const commit = () => {
    if (committedRef.current) return;
    committedRef.current = true;
    const { w, h } = dim.resolveValues();
    if (w !== Math.round(page.width) || h !== Math.round(page.height)) {
      onResize(page.id, w, h);
    }
    setEditing(false);
  };

  const handleBlur = (e: React.FocusEvent) => {
    if (containerRef.current?.contains(e.relatedTarget as Node)) return;
    commit();
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") commit();
    if (e.key === "Escape") setEditing(false);
  };

  const handlePreset = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const label = e.target.value;
    if (label === "Personnalisé") return;
    if (label === "Original") {
      onResize(page.id, Math.round(page.originalWidth), Math.round(page.originalHeight));
    } else {
      const preset = DIMENSION_PRESETS.find((p) => p.label === label);
      if (!preset || preset.w <= 0) return;
      const isPortrait = page.height >= page.width;
      const w = isPortrait ? Math.min(preset.w, preset.h) : Math.max(preset.w, preset.h);
      const h = isPortrait ? Math.max(preset.w, preset.h) : Math.min(preset.w, preset.h);
      onResize(page.id, w, h);
    }
    setEditing(false);
  };

  const startEditPage = () => {
    setEditPageNum(String(pageNumber));
    setEditingPage(true);
    setTimeout(() => pageInputRef.current?.select(), 0);
  };

  const commitPage = () => {
    const target = Math.max(1, Math.min(totalPages, Number(editPageNum)));
    if (!isNaN(target) && target !== pageNumber) {
      onMove(page.id, target - 1);
    }
    setEditingPage(false);
  };

  const handlePageKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") commitPage();
    if (e.key === "Escape") setEditingPage(false);
  };

  if (!editing) {
    const label = getPresetLabel(page.width, page.height, page.originalWidth, page.originalHeight);
    return (
      <div
        className="flex items-center text-sm text-neutral-500 py-1 px-2 min-w-0 overflow-hidden"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <span className="flex-1 min-w-0" />
        <span
          className="truncate cursor-pointer hover:text-neutral-700 min-w-0"
          onClick={startEdit}
          title="Cliquer pour redimensionner"
        >
          {label} {Math.round(page.width)} × {Math.round(page.height)} px
        </span>
        <span className="flex-1 text-right shrink-0 pr-1">
          {editingPage ? (
            <span className="inline-flex items-center gap-0.5">
              <input
                ref={pageInputRef}
                type="number"
                min="1"
                max={totalPages}
                value={editPageNum}
                onChange={(e) => setEditPageNum(e.target.value)}
                onKeyDown={handlePageKey}
                onBlur={commitPage}
                className="w-10 px-0.5 text-center text-xs border border-neutral-300 rounded bg-white"
              />
              <span className="text-neutral-400 text-xs">/{totalPages}</span>
            </span>
          ) : (
            <span
              className="text-neutral-400 cursor-pointer hover:text-neutral-700"
              onClick={startEditPage}
              title="Cliquer pour déplacer"
            >
              {pageNumber}/{totalPages}
            </span>
          )}
        </span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex flex-wrap items-center justify-center gap-1 py-1 px-1 min-w-0 overflow-hidden"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <select
        className="text-xs border border-neutral-300 rounded bg-white px-0.5 cursor-pointer min-w-0 max-w-full"
        value={dim.currentLabel}
        onChange={handlePreset}
        onBlur={handleBlur}
        tabIndex={-1}
      >
        {DIMENSION_PRESETS.map((p) => (
          <option key={p.label} value={p.label}>
            {p.label}
          </option>
        ))}
      </select>
      <input
        type="number"
        value={dim.editW}
        onChange={(e) => dim.handleWidthChange(e.target.value)}
        onKeyDown={handleKey}
        onBlur={handleBlur}
        autoFocus
        className="w-14 min-w-0 px-0.5 text-center text-xs border border-neutral-300 rounded bg-white"
        min="1"
      />
      <button
        className={`cursor-pointer rounded shrink-0 ${dim.lockRatio ? "text-neutral-700" : "text-neutral-400"}`}
        onClick={() => dim.setLockRatio(!dim.lockRatio)}
        title={dim.lockRatio ? "Ratio verrouillé" : "Ratio déverrouillé"}
        onBlur={handleBlur}
        tabIndex={-1}
      >
        <LockRatioIcon locked={dim.lockRatio} />
      </button>
      <input
        type="number"
        value={dim.editH}
        onChange={(e) => dim.handleHeightChange(e.target.value)}
        onKeyDown={handleKey}
        onBlur={handleBlur}
        className="w-14 min-w-0 px-0.5 text-center text-xs border border-neutral-300 rounded bg-white"
        min="1"
      />
      <span className="text-xs text-neutral-500">px</span>
    </div>
  );
}

interface ContextMenuState {
  pageId: string;
  x: number;
  y: number;
}

interface ResizeModalProps {
  page: Page;
  onResize: (id: string, w: number, h: number) => void;
  onClose: () => void;
}

function ResizeModal({ page, onResize, onClose }: ResizeModalProps) {
  const dim = useDimensionEditor(page);

  const handleApply = () => {
    const { w, h } = dim.resolveValues();
    if (w !== Math.round(page.width) || h !== Math.round(page.height)) {
      onResize(page.id, w, h);
    }
    onClose();
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleApply();
    if (e.key === "Escape") onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30" onMouseDown={onClose}>
      <div
        className="bg-white rounded-lg shadow-xl p-4 flex flex-col gap-3 min-w-[280px]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <p className="text-sm font-semibold text-neutral-700">Redimensionner la page</p>
        <select
          className="text-sm border border-neutral-300 rounded bg-white px-2 py-1 cursor-pointer"
          value={dim.currentLabel}
          onChange={(e) => dim.applyPreset(e.target.value)}
        >
          {DIMENSION_PRESETS.map((p) => (
            <option key={p.label} value={p.label}>
              {p.label}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={dim.editW}
            onChange={(e) => dim.handleWidthChange(e.target.value)}
            onKeyDown={handleKey}
            autoFocus
            className="flex-1 px-2 py-1 text-sm text-center border border-neutral-300 rounded bg-white"
            min="1"
          />
          <span className="text-sm text-neutral-400">×</span>
          <input
            type="number"
            value={dim.editH}
            onChange={(e) => dim.handleHeightChange(e.target.value)}
            onKeyDown={handleKey}
            className="flex-1 px-2 py-1 text-sm text-center border border-neutral-300 rounded bg-white"
            min="1"
          />
          <span className="text-sm text-neutral-500">px</span>
          <button
            className={`cursor-pointer rounded ${dim.lockRatio ? "text-neutral-700" : "text-neutral-400"}`}
            onClick={() => dim.setLockRatio(!dim.lockRatio)}
            title={dim.lockRatio ? "Ratio verrouillé" : "Ratio déverrouillé"}
          >
            <LockRatioIcon locked={dim.lockRatio} size={14} />
          </button>
        </div>
        <div className="flex gap-2 justify-end">
          <button
            className="px-3 py-1 text-sm rounded border border-neutral-300 text-neutral-600 hover:bg-white cursor-pointer"
            onClick={onClose}
          >
            Annuler
          </button>
          <button
            className="px-3 py-1 text-sm rounded bg-neutral-700 text-white hover:bg-neutral-600 cursor-pointer"
            onClick={handleApply}
          >
            Appliquer
          </button>
        </div>
      </div>
    </div>
  );
}

interface WatermarkModalProps {
  page: Page;
  onApply: (id: string, text: string) => void;
  onClose: () => void;
}

function WatermarkModal({ page, onApply, onClose }: WatermarkModalProps) {
  const [text, setText] = useState("");

  const handleApply = () => {
    if (!text.trim()) return;
    onApply(page.id, text.trim());
    onClose();
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleApply();
    if (e.key === "Escape") onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30" onMouseDown={onClose}>
      <div
        className="bg-white rounded-lg shadow-xl p-4 flex flex-col gap-3 min-w-[280px]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <p className="text-sm font-semibold text-neutral-700">Filigrane</p>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKey}
          autoFocus
          className="px-2 py-1 text-sm border border-neutral-300 rounded bg-white"
          placeholder="Texte du filigrane"
        />
        <div className="flex gap-2 justify-end">
          <button
            className="px-3 py-1 text-sm rounded border border-neutral-300 text-neutral-600 hover:bg-white cursor-pointer"
            onClick={onClose}
          >
            Annuler
          </button>
          <button
            className="px-3 py-1 text-sm rounded bg-neutral-700 text-white hover:bg-neutral-600 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={handleApply}
            disabled={!text.trim()}
          >
            Appliquer
          </button>
        </div>
      </div>
    </div>
  );
}

interface PageContextMenuProps {
  menu: ContextMenuState;
  page: Page;
  onRemove: (id: string) => void;
  onRotate: (id: string) => void;
  onReset: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onOpenResize: () => void;
  onOpenWatermark: () => void;
  onClose: () => void;
}

function PageContextMenu({
  menu,
  page,
  onRemove,
  onRotate,
  onReset,
  onToggleSelect,
  onOpenResize,
  onOpenWatermark,
  onClose,
}: PageContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: menu.x, y: menu.y });

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [onClose]);

  useEffect(() => {
    if (!ref.current) return;
    const { offsetWidth: w, offsetHeight: h } = ref.current;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setPos({
      x: Math.min(menu.x, vw - w - 8),
      y: Math.min(menu.y, vh - h - 8),
    });
  }, [menu.x, menu.y]);

  const itemClass =
    "px-3 py-1.5 text-sm text-neutral-700 hover:bg-neutral-100 cursor-pointer text-left w-full";

  return (
    <div
      ref={ref}
      className="fixed z-50 bg-white border border-neutral-200 rounded shadow-lg py-1 flex flex-col"
      style={{ left: pos.x, top: pos.y }}
      onClick={(e) => e.stopPropagation()}
    >
      <button className={itemClass} onClick={() => { onToggleSelect(menu.pageId); onClose(); }}>
        {page.selected ? "Désélectionner" : "Sélectionner"}
      </button>
      <button className={itemClass} onClick={() => { onRemove(menu.pageId); onClose(); }}>
        Supprimer
      </button>
      <button className={itemClass} onClick={() => { onRotate(menu.pageId); onClose(); }}>
        Rotation 90°
      </button>
      <button className={itemClass} onClick={() => { onReset(menu.pageId); onClose(); }}>
        Restaurer l'original
      </button>
      <button className={itemClass} onClick={() => { onOpenResize(); onClose(); }}>
        Redimensionner...
      </button>
      <button className={itemClass} onClick={() => { onOpenWatermark(); onClose(); }}>
        Filigrane...
      </button>
    </div>
  );
}

interface SortableItemProps {
  page: Page;
  pageNumber: number;
  totalPages: number;
  w: number;
  h: number;
  isMobile?: boolean;
  onRemove: (id: string) => void;
  onResize: (id: string, w: number, h: number) => void;
  onRotate: (id: string) => void;
  onReset: (id: string) => void;
  onToggle: (id: string, e: React.MouseEvent) => void;
  onMove: (pageId: string, newPosition: number) => void;
  onContextMenu: (e: React.MouseEvent, pageId: string) => void;
}

function SortableItem({
  page,
  pageNumber,
  totalPages,
  w,
  h,
  isMobile = false,
  onRemove,
  onResize,
  onRotate,
  onReset,
  onToggle,
  onMove,
  onContextMenu,
}: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: page.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    // The page being dragged stays above the ones it passes over.
    zIndex: isDragging ? 10 : undefined,
    touchAction: "manipulation" as const,
  };

  const hasHover = useHasHover();
  const btnVisible = (isMobile || !hasHover) ? "opacity-100" : "opacity-0 group-hover:opacity-100";

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-page-id={page.id}
      className={`w-full min-w-0 overflow-hidden rounded ${page.selected ? "border-2 border-neutral-800 ring-1 ring-neutral-300" : "border border-neutral-200"}`}
      onContextMenu={(e) => onContextMenu(e, page.id)}
      {...attributes}
      {...listeners}
    >
      <div className="relative w-full" style={{ paddingBottom: "100%" }}>
        <div className="absolute inset-0 flex items-center justify-center group">
          <img
            src={thumbnailUrl(page.id, page.version)}
            alt={`Page ${page.sourceIndex + 1}`}
            loading="lazy"
            decoding="async"
            className="bg-white shadow rounded pointer-events-none"
            style={{ width: `${w}%`, height: `${h}%` }}
          />
          <div
            className={`absolute top-1 left-1 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors cursor-pointer ${
              page.selected
                ? "bg-neutral-800 border-neutral-800"
                : `border-white/70 bg-black/20 ${btnVisible}`
            }`}
            onClick={(e) => { e.stopPropagation(); onToggle(page.id, e); }}
          >
            {page.selected && (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12l5 5L19 7" />
              </svg>
            )}
          </div>
          <button
            className={`absolute top-1 right-1 w-6 h-6 rounded-full bg-black/40 text-white text-xs flex items-center justify-center ${btnVisible} cursor-pointer hover:bg-black/60`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onRemove(page.id); }}
            title="Supprimer la page"
          >
            ×
          </button>
          {isMobile ? (
            <button
              className={`absolute top-1 right-15 w-6 h-6 rounded-full bg-black/40 text-white flex items-center justify-center ${btnVisible} cursor-pointer hover:bg-black/60`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); onContextMenu(e, page.id); }}
              title="Plus d'options"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                <circle cx="6" cy="2" r="1.2" />
                <circle cx="6" cy="6" r="1.2" />
                <circle cx="6" cy="10" r="1.2" />
              </svg>
            </button>
          ) : (
            <button
              className={`absolute top-1 right-15 w-6 h-6 rounded-full bg-black/40 text-white flex items-center justify-center ${btnVisible} cursor-pointer hover:bg-black/60`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); onReset(page.id); }}
              title="Restaurer l'original"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 3" />
              </svg>
            </button>
          )}
          <button
            className={`absolute top-1 right-8 w-6 h-6 rounded-full bg-black/40 text-white flex items-center justify-center ${btnVisible} cursor-pointer hover:bg-black/60`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onRotate(page.id); }}
            title="Rotation 90°"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 2v6h-6" />
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L21 8" />
            </svg>
          </button>
        </div>
      </div>
      <EditableDimensions page={page} pageNumber={pageNumber} totalPages={totalPages} onResize={onResize} onMove={onMove} />
    </div>
  );
}

interface MarqueeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function ThumbnailGrid({ isMobile = false }: { isMobile?: boolean }) {
  const pages = useStore((s) => s.pages);
  const gridColumns = useStore((s) => s.gridColumns);
  const effectiveColumns = gridColumns;
  const toggleSelection = useStore((s) => s.toggleSelection);
  const selectByIds = useStore((s) => s.selectByIds);
  const busy = useStore((s) => s.busy);
  const setBusy = useStore((s) => s.setBusy);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [resizePageId, setResizePageId] = useState<string | null>(null);
  const [watermarkPageId, setWatermarkPageId] = useState<string | null>(null);

  const [showOverlay, setShowOverlay] = useState(false);
  const overlayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (busy) {
      overlayTimerRef.current = setTimeout(() => setShowOverlay(true), 300);
    } else {
      if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
      setShowOverlay(false);
    }
    return () => { if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current); };
  }, [busy]);

  const sectionRef = useRef<HTMLElement>(null);
  const lastClickedRef = useRef<string | null>(null);
  const marqueeStartRef = useRef<{ x: number; y: number } | null>(null);
  const marqueeCtrlRef = useRef(false);
  const marqueeRectRef = useRef<MarqueeRect | null>(null);
  const scrollIntervalRef = useRef<number | null>(null);
  const lastMouseXRef = useRef(0);
  const lastMouseYRef = useRef(0);
  const [marqueeRect, setMarqueeRect] = useState<MarqueeRect | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  );

  // --- Selection handlers ---

  const handleToggle = (pageId: string, e: React.MouseEvent) => {
    const { pages: currentPages } = useStore.getState();

    if (e.shiftKey && lastClickedRef.current) {
      const lastIdx = currentPages.findIndex((p) => p.id === lastClickedRef.current);
      const curIdx = currentPages.findIndex((p) => p.id === pageId);
      if (lastIdx >= 0 && curIdx >= 0) {
        const from = Math.min(lastIdx, curIdx);
        const to = Math.max(lastIdx, curIdx);
        const rangeIds = currentPages.slice(from, to + 1).map((p) => p.id);
        if (e.ctrlKey || e.metaKey) {
          const current = new Set(currentPages.filter((p) => p.selected).map((p) => p.id));
          rangeIds.forEach((id) => current.add(id));
          selectByIds([...current]);
        } else {
          selectByIds(rangeIds);
        }
      }
      return;
    }

    toggleSelection(pageId);
    lastClickedRef.current = pageId;
  };

  // --- Marquee selection ---

  const computeMarqueeSelection = () => {
    const rect = marqueeRectRef.current;
    const sect = sectionRef.current;
    if (!rect || !sect) return;

    // rect is already in scroll-space (content coordinates)
    const sRect = sect.getBoundingClientRect();
    const scrollTop = sect.scrollTop;

    const items = sect.querySelectorAll<HTMLElement>("[data-page-id]");
    const intersecting: string[] = [];

    items.forEach((item) => {
      const iRect = item.getBoundingClientRect();
      const ix = iRect.left - sRect.left;
      const iy = iRect.top - sRect.top + scrollTop;
      if (
        rect.x < ix + iRect.width &&
        rect.x + rect.w > ix &&
        rect.y < iy + iRect.height &&
        rect.y + rect.h > iy
      ) {
        const pid = item.getAttribute("data-page-id");
        if (pid) intersecting.push(pid);
      }
    });

    const store = useStore.getState();
    if (marqueeCtrlRef.current) {
      const current = new Set(store.pages.filter((p) => p.selected).map((p) => p.id));
      intersecting.forEach((id) => current.add(id));
      store.selectByIds([...current]);
    } else {
      store.selectByIds(intersecting);
    }
  };

  const handleSectionMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("[data-page-id], button, input, select")) return;
    const sect = sectionRef.current;
    if (!sect) return;

    const sRect = sect.getBoundingClientRect();
    marqueeStartRef.current = { x: e.clientX - sRect.left, y: e.clientY - sRect.top + sect.scrollTop };
    marqueeCtrlRef.current = e.ctrlKey || e.metaKey;
    e.preventDefault();
  };

  useEffect(() => {
    const SCROLL_ZONE = 40;
    const SCROLL_SPEED = 12;

    const recomputeRect = (clientX: number, clientY: number) => {
      if (!marqueeStartRef.current || !sectionRef.current) return;
      const sect = sectionRef.current;
      const sRect = sect.getBoundingClientRect();

      // Clamp mouse to section bounds so the rect doesn't jump
      // when the cursor leaves (e.g. goes to the footer) and returns
      const clampedX = Math.max(0, Math.min(clientX - sRect.left, sRect.width));
      const clampedY = Math.max(0, Math.min(clientY - sRect.top, sRect.height));

      // Convert to scroll-space
      const x = clampedX;
      const y = clampedY + sect.scrollTop;

      const sx = marqueeStartRef.current.x;
      const sy = marqueeStartRef.current.y;
      const dx = x - sx;
      const dy = y - sy;

      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        const newRect = {
          x: Math.min(sx, x),
          y: Math.min(sy, y),
          w: Math.abs(dx),
          h: Math.abs(dy),
        };
        marqueeRectRef.current = newRect;
        setMarqueeRect(newRect);
      }
    };

    const handleMove = (e: MouseEvent) => {
      if (!marqueeStartRef.current || !sectionRef.current) return;
      lastMouseXRef.current = e.clientX;
      lastMouseYRef.current = e.clientY;

      const sect = sectionRef.current;
      const sRect = sect.getBoundingClientRect();
      const relY = e.clientY - sRect.top;

      // Auto-scroll: start/continue when cursor is near or past edges
      if (scrollIntervalRef.current) {
        clearInterval(scrollIntervalRef.current);
        scrollIntervalRef.current = null;
      }

      if (relY < SCROLL_ZONE) {
        const intensity = Math.min(1, Math.max(0.2, 1 - relY / SCROLL_ZONE));
        scrollIntervalRef.current = window.setInterval(() => {
          if (!sectionRef.current) return;
          sectionRef.current.scrollTop -= Math.ceil(SCROLL_SPEED * intensity);
          recomputeRect(lastMouseXRef.current, lastMouseYRef.current);
        }, 16);
      } else if (relY > sRect.height - SCROLL_ZONE) {
        const intensity = Math.min(1, Math.max(0.2, 1 - (sRect.height - relY) / SCROLL_ZONE));
        scrollIntervalRef.current = window.setInterval(() => {
          if (!sectionRef.current) return;
          sectionRef.current.scrollTop += Math.ceil(SCROLL_SPEED * intensity);
          recomputeRect(lastMouseXRef.current, lastMouseYRef.current);
        }, 16);
      }

      recomputeRect(e.clientX, e.clientY);
    };

    const handleUp = () => {
      if (scrollIntervalRef.current) {
        clearInterval(scrollIntervalRef.current);
        scrollIntervalRef.current = null;
      }
      if (!marqueeStartRef.current) return;
      if (marqueeRectRef.current) {
        computeMarqueeSelection();
      } else {
        // Simple click on empty space (no drag) -> clear selection
        useStore.getState().clearSelection();
      }
      marqueeStartRef.current = null;
      marqueeRectRef.current = null;
      setMarqueeRect(null);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
      if (scrollIntervalRef.current) clearInterval(scrollIntervalRef.current);
    };
  }, []);

  const handleResize = async (pageId: string, w: number, h: number) => {
    setBusy(true);
    try {
      const result = await resizePages([pageId], w, h);
      applyOpResult(result);
    } catch (err) {
      useStore.getState().setError(err instanceof Error ? err.message : "Une erreur est survenue");
    } finally {
      setBusy(false);
    }
  };

  const handleRotate = async (pageId: string) => {
    setBusy(true);
    try {
      const result = await rotatePages([pageId], 90);
      applyOpResult(result);
    } catch (err) {
      useStore.getState().setError(err instanceof Error ? err.message : "Une erreur est survenue");
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (pageId: string) => {
    setBusy(true);
    try {
      const result = await resetPages([pageId]);
      applyOpResult(result);
    } catch (err) {
      useStore.getState().setError(err instanceof Error ? err.message : "Une erreur est survenue");
    } finally {
      setBusy(false);
    }
  };

  const handleWatermark = async (pageId: string, text: string) => {
    setBusy(true);
    try {
      const result = await watermarkPages([pageId], text);
      applyOpResult(result);
    } catch (err) {
      useStore.getState().setError(err instanceof Error ? err.message : "Une erreur est survenue");
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (pageId: string) => {
    setBusy(true);
    try {
      const result = await deletePages([pageId]);
      useStore.getState().removePagesLocally([pageId]);
      useStore.getState().setUndoRedo(result.can_undo, result.can_redo);
    } catch (err) {
      useStore.getState().setError(err instanceof Error ? err.message : "Une erreur est survenue");
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (pageId: string, newPosition: number) => {
    // Reorder on screen right away. Waiting for the engine's answer first
    // made the dropped page slide back to where it came from, then jump.
    const before = useStore.getState().pages;
    const from = before.findIndex((p) => p.id === pageId);
    if (from < 0) return;
    const moved = [...before];
    const [page] = moved.splice(from, 1);
    moved.splice(Math.max(0, Math.min(moved.length, newPosition)), 0, page);
    useStore.getState().setPages(moved);
    try {
      const result = await reorderPage(pageId, newPosition);
      // Re-sort pages based on returned positions
      const posMap = new Map(result.pages.map((p) => [p.id, p.position]));
      const sorted = [...useStore.getState().pages].sort(
        (a, b) => (posMap.get(a.id) ?? a.position) - (posMap.get(b.id) ?? b.position)
      );
      useStore.getState().setPages(sorted);
      useStore.getState().setUndoRedo(result.can_undo, result.can_redo);
    } catch (err) {
      useStore.getState().setPages(before);
      useStore.getState().setError(err instanceof Error ? err.message : "Une erreur est survenue");
    }
  };

  const handleContextMenu = (e: React.MouseEvent, pageId: string) => {
    e.preventDefault();
    setContextMenu({ pageId, x: e.clientX, y: e.clientY });
  };

  if (pages.length === 0) {
    return (
      <section className="relative flex-1 overflow-y-auto p-4 flex items-center justify-center bg-white">
        {showOverlay ? (
          <div className="flex flex-col items-center gap-3">
            <span className="w-8 h-8 border-3 border-neutral-300 border-t-neutral-600 rounded-full animate-spin" />
          </div>
        ) : (
          <p className="text-neutral-400 text-base">Aucune page</p>
        )}
      </section>
    );
  }

  const maxDim = pages.reduce((max, p) => Math.max(max, p.width, p.height), 0);

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const toIndex = pages.findIndex((p) => p.id === over.id);
    await handleMove(active.id as string, toIndex);
  };

  return (
    <section
      ref={sectionRef}
      className={`relative flex-1 overflow-y-auto overflow-x-hidden p-4 bg-white${isMobile ? " select-none overscroll-none" : ""}`}
      onMouseDown={handleSectionMouseDown}
    >
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={pages.map((p) => p.id)}
          strategy={rectSortingStrategy}
        >
          <div
            className="grid gap-4 min-w-0"
            style={{ gridTemplateColumns: `repeat(${effectiveColumns}, minmax(0, 1fr))` }}
          >
            {pages.map((page, index) => {
              const w = (page.width / maxDim) * 100;
              const h = (page.height / maxDim) * 100;
              return (
                <SortableItem
                  key={page.id}
                  page={page}
                  pageNumber={index + 1}
                  totalPages={pages.length}
                  w={w}
                  h={h}
                  isMobile={isMobile}
                  onRemove={handleRemove}
                  onResize={handleResize}
                  onRotate={handleRotate}
                  onReset={handleReset}
                  onToggle={handleToggle}
                  onMove={handleMove}
                  onContextMenu={handleContextMenu}
                />
              );
            })}
          </div>
        </SortableContext>
      </DndContext>
      {contextMenu && (() => {
        const menuPage = pages.find((p) => p.id === contextMenu.pageId);
        if (!menuPage) return null;
        return (
          <PageContextMenu
            menu={contextMenu}
            page={menuPage}
            onRemove={handleRemove}
            onRotate={handleRotate}
            onReset={handleReset}
            onToggleSelect={toggleSelection}
            onOpenResize={() => setResizePageId(contextMenu.pageId)}
            onOpenWatermark={() => setWatermarkPageId(contextMenu.pageId)}
            onClose={() => setContextMenu(null)}
          />
        );
      })()}
      {resizePageId && (() => {
        const rp = pages.find((p) => p.id === resizePageId);
        if (!rp) return null;
        return (
          <ResizeModal
            page={rp}
            onResize={handleResize}
            onClose={() => setResizePageId(null)}
          />
        );
      })()}
      {showOverlay && (
        <div className="absolute inset-0 z-20 bg-white/70 flex items-center justify-center pointer-events-none">
          <span className="w-10 h-10 border-3 border-neutral-300 border-t-neutral-600 rounded-full animate-spin" />
        </div>
      )}
      {marqueeRect && (
        <div
          className="absolute border border-blue-400 bg-blue-200/20 pointer-events-none z-10"
          style={{
            left: marqueeRect.x,
            top: marqueeRect.y,
            width: marqueeRect.w,
            height: marqueeRect.h,
          }}
        />
      )}
      {watermarkPageId && (() => {
        const wp = pages.find((p) => p.id === watermarkPageId);
        if (!wp) return null;
        return (
          <WatermarkModal
            page={wp}
            onApply={handleWatermark}
            onClose={() => setWatermarkPageId(null)}
          />
        );
      })()}
    </section>
  );
}

export default ThumbnailGrid;
