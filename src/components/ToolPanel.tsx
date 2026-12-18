import { useState } from "react";
import useStore from "../store";
import {
  rotatePages,
  resizePages,
  watermarkPages,
  compressPages,
  deletePages,
  exportFile,
  getState,
} from "../api";
import type { Page } from "../models/Page";
import { PRESETS } from "../models/presets";

async function syncStateFromServer() {
  try {
    const state = await getState();
    const { hydrate } = useStore.getState();
    hydrate(
      state.files.map((f) => ({ id: f.id, name: f.name, loading: false })),
      state.pages.map((p): Page => ({
        id: p.id,
        fileId: p.file_id,
        sourceIndex: p.source_index,
        contentType: p.content_type,
        width: p.width,
        height: p.height,
        originalWidth: p.original_width,
        originalHeight: p.original_height,
        sizeBytes: p.size_bytes,
        version: p.version,
        position: p.position,
        selected: false,
      })),
      state.can_undo,
      state.can_redo,
    );
  } catch {}
}

function applyOpResult(result: { pages: Array<{ id: string; content_type: string; width: number; height: number; size_bytes: number; version: number; position: number }>; can_undo: boolean; can_redo: boolean }) {
  const { updatePagesFromResult, setUndoRedo } = useStore.getState();
  updatePagesFromResult(
    result.pages.map((p) => ({
      id: p.id,
      changes: {
        contentType: p.content_type,
        width: p.width,
        height: p.height,
        sizeBytes: p.size_bytes,
        version: p.version,
        position: p.position,
      },
    })),
  );
  setUndoRedo(result.can_undo, result.can_redo);
}

function ToolPanel({ mobileSection }: { mobileSection?: "tools" | "export" }) {
  const gridColumns = useStore((s) => s.gridColumns);
  const setGridColumns = useStore((s) => s.setGridColumns);
  const pages = useStore((s) => s.pages);
  const removePagesLocally = useStore((s) => s.removePagesLocally);
  const setBusy = useStore((s) => s.setBusy);
  const setUndoRedo = useStore((s) => s.setUndoRedo);
  const busy = useStore((s) => s.busy);
  const selectAll = useStore((s) => s.selectAll);
  const clearSelection = useStore((s) => s.clearSelection);
  const invertSelection = useStore((s) => s.invertSelection);

  const [filename, setFilename] = useState("result");
  const [format, setFormat] = useState("pdf");
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [watermarkText, setWatermarkText] = useState("");
  const defaultPreset = PRESETS.find((p) => p.label === "A4") ?? PRESETS[0];
  const [resizePreset, setResizePreset] = useState(defaultPreset.label);
  const [resizeW, setResizeW] = useState(String(defaultPreset.w));
  const [resizeH, setResizeH] = useState(String(defaultPreset.h));
  const [targetSizeMB, setTargetSizeMB] = useState("5");
  const [columnsText, setColumnsText] = useState(String(gridColumns));
  const [columnsNotice, setColumnsNotice] = useState<string | null>(null);

  const isMultiPage = pages.length > 1;
  const isEmpty = pages.length === 0;
  const filenameInvalid = filename.trim() === "";

  const singleFormats = [
    { value: "pdf", label: ".pdf" },
    { value: "png", label: ".png" },
    { value: "jpg", label: ".jpg" },
  ];

  const multiFormats = [
    { value: "pdf", label: ".pdf" },
    { value: "zip-png", label: ".zip (png)" },
    { value: "zip-jpg", label: ".zip (jpg)" },
  ];

  const formats = isMultiPage ? multiFormats : singleFormats;

  const selectedPages = pages.filter((p) => p.selected);
  const hasSelection = selectedPages.length > 0;

  const handlePresetChange = (label: string) => {
    const preset = PRESETS.find((p) => p.label === label);
    if (!preset) return;
    setResizePreset(label);
    setResizeW(String(preset.w));
    setResizeH(String(preset.h));
  };

  const handleBatchResize = async () => {
    const w = Number(resizeW);
    const h = Number(resizeH);
    if (isEmpty || busy || w <= 0 || h <= 0) return;
    const targetPages = hasSelection ? selectedPages : pages;
    setBusy(true);
    try {
      const result = await resizePages(targetPages.map((p) => p.id), w, h);
      applyOpResult(result);
    } catch (err) {
      useStore.getState().setError(err instanceof Error ? err.message : "Une erreur est survenue");
      await syncStateFromServer();
    } finally {
      setBusy(false);
    }
  };

  const handleBatchDelete = async () => {
    if (!hasSelection || busy) return;
    setBusy(true);
    try {
      const result = await deletePages(selectedPages.map((p) => p.id));
      removePagesLocally(selectedPages.map((p) => p.id));
      setUndoRedo(result.can_undo, result.can_redo);
    } catch (err) {
      useStore.getState().setError(err instanceof Error ? err.message : "Une erreur est survenue");
      await syncStateFromServer();
    } finally {
      setBusy(false);
    }
  };

  const handleKeepSelected = async () => {
    if (!hasSelection || busy) return;
    const toDelete = pages.filter((p) => !p.selected);
    if (toDelete.length === 0) return;
    setBusy(true);
    try {
      const ids = toDelete.map((p) => p.id);
      const result = await deletePages(ids);
      removePagesLocally(ids);
      setUndoRedo(result.can_undo, result.can_redo);
    } catch (err) {
      useStore.getState().setError(err instanceof Error ? err.message : "Une erreur est survenue");
      await syncStateFromServer();
    } finally {
      setBusy(false);
    }
  };

  const handleBatchRotate = async (angle: number) => {
    if (isEmpty || busy) return;
    const targetPages = hasSelection ? selectedPages : pages;
    setBusy(true);
    try {
      const result = await rotatePages(targetPages.map((p) => p.id), angle);
      applyOpResult(result);
    } catch (err) {
      useStore.getState().setError(err instanceof Error ? err.message : "Une erreur est survenue");
      await syncStateFromServer();
    } finally {
      setBusy(false);
    }
  };

  const handleBatchWatermark = async () => {
    if (isEmpty || busy || !watermarkText.trim()) return;
    const targetPages = hasSelection ? selectedPages : pages;
    setBusy(true);
    try {
      const result = await watermarkPages(targetPages.map((p) => p.id), watermarkText.trim());
      applyOpResult(result);
    } catch (err) {
      useStore.getState().setError(err instanceof Error ? err.message : "Une erreur est survenue");
      await syncStateFromServer();
    } finally {
      setBusy(false);
    }
  };

  const compressTargetPages = hasSelection ? selectedPages : pages;
  const estimatedBytes = compressTargetPages.reduce(
    (sum, p) => sum + p.sizeBytes,
    0,
  );

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} o`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  };

  const targetBytes = Number(targetSizeMB) * 1024 * 1024;
  const alreadyUnderTarget = targetBytes > 0 && estimatedBytes <= targetBytes;

  const handleBatchCompress = async () => {
    if (isEmpty || busy || targetBytes <= 0 || alreadyUnderTarget) return;
    setBusy(true);
    try {
      const result = await compressPages(compressTargetPages.map((p) => p.id), Math.round(targetBytes));
      applyOpResult(result);
    } catch (err) {
      useStore.getState().setError(err instanceof Error ? err.message : "Une erreur est survenue");
      await syncStateFromServer();
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    if (filenameInvalid || isEmpty || busy || exporting) return;
    setError(null);
    // Export is read-only server-side: no global `busy` here, so the rest
    // of the UI stays interactive while the file is generated/downloaded.
    setExporting(true);

    const allSelected = selectedPages.length === pages.length;
    const pageIds = hasSelection && !allSelected ? selectedPages.map((p) => p.id) : undefined;

    try {
      await exportFile(format, filename.trim(), pageIds);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de l'export");
    } finally {
      setExporting(false);
    }
  };

  const canExport = !filenameInvalid && !isEmpty && !exporting && !busy;

  const section = "bg-white rounded-lg p-3 flex flex-col gap-2 border border-neutral-200";
  const sectionLabel = "text-xs font-semibold uppercase tracking-wider text-neutral-900";
  const btnOutline = "px-2 py-1 text-sm rounded border border-neutral-300 text-neutral-700 hover:bg-neutral-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";
  const btnPrimary = "px-3 py-1.5 text-sm rounded bg-[#7aaa60] text-white hover:bg-[#6a9a50] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";

  const isMobile = !!mobileSection;

  // Mobile export-only view
  if (mobileSection === "export") {
    return (
      <div className="flex flex-col h-full bg-[#e8d8d8]">
        <div className="relative z-10 flex items-center justify-center px-3 py-3 border-b border-[#c09090] font-semibold text-neutral-900 bg-[#b87878]">
          <span>Exporter</span>
        </div>
        <div className="p-4 flex flex-col gap-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              className={`flex-1 min-w-0 px-2 py-2 text-sm rounded border ${filenameInvalid ? "border-red-500 bg-red-50" : "border-neutral-300 bg-white"}`}
              placeholder="Nom du fichier"
            />
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="w-28 px-1 py-1 text-sm rounded border border-neutral-300 bg-white cursor-pointer"
            >
              {formats.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <button
            className="w-full py-3 text-sm rounded bg-[#a06060] text-white hover:bg-[#905050] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={handleExport}
            disabled={!canExport}
          >
            {exporting ? "Export en cours..." : "Exporter"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <aside className={`flex flex-col bg-[#e3ecdf] h-full ${isMobile ? "w-full" : "w-[260px] shrink-0"}`}>
      <div className="relative z-10 flex items-center justify-center px-3 py-3 border-b border-[#b0c8a0] font-semibold text-neutral-900 bg-[#9cc088] shadow-[0_2px_4px_-1px_rgba(0,0,0,0.06)]">
        <span>Outils</span>
      </div>
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-6">
        {/* Display */}
        <div className={section}>
          <p className={sectionLabel}>Affichage</p>
          <label className="flex items-center justify-between text-sm text-neutral-700">
            Colonnes
            <input
              type="number"
              min="1"
              max="10"
              inputMode="numeric"
              value={columnsText}
              // The field may be emptied while typing: the grid only follows
              // once it holds a valid number, and the field snaps back on blur.
              onChange={(e) => {
                setColumnsText(e.target.value);
                if (e.target.value === "" || !Number.isInteger(Number(e.target.value))) return;
                // Out of range: apply the nearest limit and say so.
                const columns = Math.max(1, Math.min(10, Number(e.target.value)));
                setGridColumns(columns);
                if (columns !== Number(e.target.value)) {
                  setColumnsText(String(columns));
                  setColumnsNotice(columns === 10 ? "Maximum : 10 colonnes" : "Minimum : 1 colonne");
                  window.setTimeout(() => setColumnsNotice(null), 3000);
                }
              }}
              onBlur={() => setColumnsText(String(gridColumns))}
              className="w-14 px-1 py-0.5 text-sm border border-neutral-300 rounded bg-white text-center"
            />
          </label>
          {columnsNotice && <p className="mt-1 text-xs text-right text-amber-700">{columnsNotice}</p>}
        </div>

        {/* Selection */}
        <div className={section}>
          <p className={sectionLabel}>Sélection</p>
          <div className="flex items-center justify-between text-sm text-neutral-700">
            <span>Pages sélectionnées</span>
            <span className="font-mono">{selectedPages.length}/{pages.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <button className={btnOutline} onClick={selectAll} disabled={isEmpty}>
              Tout
            </button>
            <button className={btnOutline} onClick={clearSelection} disabled={!hasSelection}>
              Aucun
            </button>
            <button className={btnOutline} onClick={invertSelection} disabled={isEmpty}>
              Inverser
            </button>
          </div>
        </div>

        {/* Pages */}
        <div className={section}>
          <p className={sectionLabel}>Pages</p>
          <div className="flex gap-2">
            <button
              className={`${btnPrimary} flex-1`}
              onClick={handleBatchDelete}
              disabled={!hasSelection || busy}
            >
              Supprimer
            </button>
            <button
              className={`${btnPrimary} flex-1`}
              onClick={handleKeepSelected}
              disabled={!hasSelection || busy || selectedPages.length === pages.length}
            >
              Garder
            </button>
          </div>
        </div>

        {/* Rotation */}
        <div className={section}>
          <p className={sectionLabel}>Rotation</p>
          <div className="flex gap-2">
            <button
              className={`${btnPrimary} flex-1`}
              onClick={() => handleBatchRotate(-90)}
              disabled={isEmpty || busy}
            >
              ↺ Gauche
            </button>
            <button
              className={`${btnPrimary} flex-1`}
              onClick={() => handleBatchRotate(90)}
              disabled={isEmpty || busy}
            >
              ↻ Droite
            </button>
          </div>
        </div>

        {/* Resize */}
        <div className={section}>
          <p className={sectionLabel}>Redimensionner</p>
          <select
            value={resizePreset}
            onChange={(e) => handlePresetChange(e.target.value)}
            className="w-full px-1 py-1 text-sm rounded border border-neutral-300 bg-white cursor-pointer"
          >
            {PRESETS.map((p) => (
              <option key={p.label} value={p.label}>{p.label}</option>
            ))}
          </select>
          <div className="flex gap-2 items-center">
            <input
              type="number"
              min="1"
              value={resizeW}
              onChange={(e) => { setResizeW(e.target.value); setResizePreset(""); }}
              className="flex-1 min-w-0 px-2 py-1 text-sm rounded border border-neutral-300 bg-white text-center"
            />
            <span className="text-sm text-neutral-500">×</span>
            <input
              type="number"
              min="1"
              value={resizeH}
              onChange={(e) => { setResizeH(e.target.value); setResizePreset(""); }}
              className="flex-1 min-w-0 px-2 py-1 text-sm rounded border border-neutral-300 bg-white text-center"
            />
          </div>
          <button
            className={`${btnPrimary} w-full`}
            onClick={handleBatchResize}
            disabled={isEmpty || busy || Number(resizeW) <= 0 || Number(resizeH) <= 0}
          >
            Appliquer
          </button>
        </div>

        {/* Compression */}
        <div className={section}>
          <p className={sectionLabel}>Compression</p>
          <div className="flex items-center justify-between text-sm text-neutral-700">
            <span>Taille {hasSelection ? `(${selectedPages.length} pages)` : "totale"}</span>
            <span className="font-mono">{formatSize(estimatedBytes)}</span>
          </div>
          <div className="flex gap-2 items-center">
            <input
              type="number"
              min="0.1"
              step="0.1"
              value={targetSizeMB}
              onChange={(e) => setTargetSizeMB(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1 text-sm rounded border border-neutral-300 bg-white text-center"
            />
            <span className="text-sm text-neutral-500 shrink-0">Mo</span>
          </div>
          <button
            className={`${btnPrimary} w-full`}
            onClick={handleBatchCompress}
            disabled={isEmpty || busy || targetBytes <= 0 || alreadyUnderTarget}
          >
            {alreadyUnderTarget && !isEmpty ? `Déjà sous ${targetSizeMB} Mo` : "Compresser"}
          </button>
        </div>

        {/* Watermark */}
        <div className={section}>
          <p className={sectionLabel}>Filigrane</p>
          <div className="flex gap-2">
            <input
              type="text"
              value={watermarkText}
              onChange={(e) => setWatermarkText(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1 text-sm rounded border border-neutral-300 bg-white"
              placeholder="Texte du filigrane"
            />
            <button
              className={btnPrimary}
              onClick={handleBatchWatermark}
              disabled={isEmpty || busy || !watermarkText.trim()}
            >
              Ajouter
            </button>
          </div>
        </div>
      </div>

      {/* Export — hidden on mobile (accessible via Export tab) */}
      {!isMobile && (
        <>
          <div className="relative z-10 flex items-center justify-center px-3 py-3 border-b border-[#c09090] font-semibold text-neutral-900 bg-[#b87878] shadow-[0_-3px_6px_-2px_rgba(0,0,0,0.1)]">
            <span>Exporter</span>
          </div>
          <div className="p-4 flex flex-col gap-2 bg-[#e8d8d8]">
            <div className="flex gap-2">
              <input
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                className={`flex-1 min-w-0 px-2 py-1 text-sm rounded border ${filenameInvalid ? "border-red-500 bg-red-50" : "border-neutral-300 bg-white"}`}
                placeholder="Nom du fichier"
              />
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-28 px-1 py-1 text-sm rounded border border-neutral-300 bg-white cursor-pointer"
              >
                {formats.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button
              className="w-full py-2 text-sm rounded bg-[#a06060] text-white hover:bg-[#905050] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={handleExport}
              disabled={!canExport}
            >
              {exporting ? "Export en cours..." : "Exporter"}
            </button>
          </div>
        </>
      )}
    </aside>
  );
}

export default ToolPanel;
