import { useEffect, useState } from "react";
import Header from "./components/Header";
import Footer from "./components/Footer";
import FilePanel from "./components/FilePanel";
import ThumbnailGrid from "./components/ThumbnailGrid";
import ToolPanel from "./components/ToolPanel";
import BottomNav, { type MobileTab } from "./components/BottomNav";
import useStore from "./store";
import { getState, uploadFile } from "./api";
import WordConfirm, { confirmWordFiles } from "./components/WordConfirm";
import useIsMobile from "./hooks/useIsMobile";
import type { Page } from "./models/Page";

const ACCEPTED_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
];

function App() {
  const busy = useStore((s) => s.busy);
  const ready = useStore((s) => s.ready);
  const error = useStore((s) => s.error);
  const setError = useStore((s) => s.setError);
  const [dragging, setDragging] = useState(false);
  const [cookieDismissed, setCookieDismissed] = useState(() => localStorage.getItem("lazypdf-cookies") === "ok");
  const [mobileTab, setMobileTab] = useState<MobileTab>("files");
  const isMobile = useIsMobile();

  // Initialize session on mount
  useEffect(() => {
    (async () => {
      try {
        const state = await getState();
        const { hydrate } = useStore.getState();
        hydrate(
          state.files.map((f) => ({ id: f.id, name: f.name, loading: false })),
          state.pages.map((p) => ({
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
      } catch {
        useStore.getState().setReady(true);
      }
    })();
  }, []);

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const files = await confirmWordFiles(
      Array.from(e.dataTransfer.files).filter((f) => ACCEPTED_TYPES.includes(f.type)),
    );
    const { addFile, replaceFileId, removeFile, setBusy } =
      useStore.getState();
    if (files.length === 0) return;
    setBusy(true);
    for (const file of files) {
      const tempId = crypto.randomUUID?.() ?? `tmp-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      addFile({ id: tempId, name: file.name, loading: true });
      try {
        const result = await uploadFile(file);
        const pages: Page[] = result.pages.map((p) => ({
          id: p.id,
          fileId: result.file_id,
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
        }));
        replaceFileId(tempId, { id: result.file_id, name: result.filename }, pages);
      } catch (err) {
        removeFile(tempId);
        useStore.getState().setError(err instanceof Error ? err.message : "Une erreur est survenue");
      }
    }
    useStore.getState().setBusy(false);
  };

  if (!ready) {
    return (
      <div className="flex items-center justify-center h-screen bg-white">
        <span className="w-8 h-8 border-3 border-neutral-300 border-t-neutral-600 rounded-full animate-spin" />
      </div>
    );
  }

  const errorBar = error && (
    <div className="flex items-center justify-between px-4 py-2 bg-red-100 border-b border-red-300 text-red-800 text-sm">
      <span>{error}</span>
      <button
        className="ml-4 px-2 py-0.5 text-red-600 hover:text-red-800 cursor-pointer font-semibold"
        onClick={() => setError(null)}
      >
        ×
      </button>
    </div>
  );

  const cookieNotice = !cookieDismissed && (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center">
      <div className="bg-white rounded-lg shadow-xl max-w-md mx-4 p-6 text-center">
        <p className="text-sm text-neutral-700 mb-4">
          Ce site ne d&eacute;pose aucun cookie publicitaire ni traceur. Seuls des cookies techniques strictement n&eacute;cessaires (s&eacute;curit&eacute; Cloudflare) peuvent &ecirc;tre utilis&eacute;s.
        </p>
        <button
          className="px-5 py-2 rounded bg-neutral-800 text-white font-medium hover:bg-neutral-700 cursor-pointer"
          onClick={() => { localStorage.setItem("lazypdf-cookies", "ok"); setCookieDismissed(true); }}
        >
          Compris
        </button>
      </div>
    </div>
  );

  // Mobile layout
  if (isMobile) {
    return (
      <div className="flex flex-col h-dvh">
        <Header />
        {errorBar}
        <div className={`flex flex-col flex-1 overflow-hidden ${busy ? "pointer-events-none" : ""}`}>
          {mobileTab === "files"  && <FilePanel mobile />}
          {mobileTab === "pages"  && <ThumbnailGrid isMobile />}
          {mobileTab === "tools"  && <ToolPanel mobileSection="tools" />}
          {mobileTab === "export" && <ToolPanel mobileSection="export" />}
        </div>
        <BottomNav active={mobileTab} onChange={setMobileTab} />
        {cookieNotice}
      <WordConfirm />
      </div>
    );
  }

  // Desktop layout
  return (
    <div className="flex flex-col h-screen">
      <Header />
      {errorBar}
      <div
        className={`relative flex flex-1 overflow-hidden ${busy ? "pointer-events-none" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false); }}
        onDrop={handleDrop}
      >
        <FilePanel />
        <ThumbnailGrid />
        <ToolPanel />
        {dragging && (
          <div className="absolute inset-0 z-50 bg-black/40 flex items-center justify-center pointer-events-none">
            <span className="text-white text-2xl font-semibold">Déposez vos fichiers ici</span>
          </div>
        )}
      </div>
      <Footer />
      {cookieNotice}
      <WordConfirm />
    </div>
  );
}

export default App;
