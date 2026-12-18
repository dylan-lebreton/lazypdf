import { useState } from "react";
import useStore from "../store";
import { undoOperation, redoOperation, clearToken } from "../api";
import Modal from "./Modal";
import LegalMentions from "./LegalMentions";
import PrivacyPolicy from "./PrivacyPolicy";
import TermsOfUse from "./TermsOfUse";

type LegalModal = "legal" | "privacy" | "terms" | null;

function Header() {
  const reset = useStore((s) => s.reset);
  const busy = useStore((s) => s.busy);
  const canUndo = useStore((s) => s.canUndo);
  const canRedo = useStore((s) => s.canRedo);
  const gridColumns = useStore((s) => s.gridColumns);
  const setGridColumns = useStore((s) => s.setGridColumns);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState<LegalModal>(null);

  const handleUndo = async () => {
    useStore.getState().setBusy(true);
    try {
      const state = await undoOperation();
      useStore.getState().hydrate(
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
    } catch (err) {
      useStore.getState().setError(err instanceof Error ? err.message : "Échec de l'annulation");
    }
    useStore.getState().setBusy(false);
  };

  const handleRedo = async () => {
    useStore.getState().setBusy(true);
    try {
      const state = await redoOperation();
      useStore.getState().hydrate(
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
    } catch (err) {
      useStore.getState().setError(err instanceof Error ? err.message : "Échec du rétablissement");
    }
    useStore.getState().setBusy(false);
  };

  const handleReset = () => {
    clearToken();
    reset();
    window.location.reload();
  };

  const openModal = (m: LegalModal) => {
    setMenuOpen(false);
    setModal(m);
  };

  return (
    <>
      <header className="relative flex items-center justify-between px-4 py-3 bg-neutral-700 text-white">
        <span className="text-xl font-bold tracking-tight cursor-pointer" onClick={handleReset}>LazyPDF</span>
        <div className="flex gap-2">
          {/* Number of columns of the page grid */}
          <div className="flex items-center mr-1 sm:mr-3" title="Colonnes de la grille">
            <svg className="hidden sm:block mr-1.5 text-neutral-400" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="2" y="2" width="5" height="5" rx="1" />
              <rect x="9" y="2" width="5" height="5" rx="1" />
              <rect x="2" y="9" width="5" height="5" rx="1" />
              <rect x="9" y="9" width="5" height="5" rx="1" />
            </svg>
            <button
              className="w-7 py-1 bg-neutral-700 text-white rounded cursor-pointer hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed text-base leading-none"
              aria-label="Moins de colonnes"
              disabled={gridColumns <= 1}
              onClick={() => setGridColumns(gridColumns - 1)}
            >
              &minus;
            </button>
            <span className="w-5 text-center text-sm tabular-nums">{gridColumns}</span>
            <button
              className="w-7 py-1 bg-neutral-700 text-white rounded cursor-pointer hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed text-base leading-none"
              aria-label="Plus de colonnes"
              disabled={gridColumns >= 10}
              onClick={() => setGridColumns(gridColumns + 1)}
            >
              +
            </button>
          </div>
          <button
            className="px-2.5 py-1 bg-neutral-700 text-white rounded cursor-pointer hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
            title="Annuler"
            disabled={busy || !canUndo}
            onClick={handleUndo}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2.5 6.5h7a3 3 0 010 6H6" />
              <path d="M2.5 6.5l3-3M2.5 6.5l3 3" />
            </svg>
          </button>
          <button
            className="px-2.5 py-1 bg-neutral-700 text-white rounded cursor-pointer hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
            title="R&eacute;tablir"
            disabled={busy || !canRedo}
            onClick={handleRedo}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M13.5 6.5h-7a3 3 0 000 6H10" />
              <path d="M13.5 6.5l-3-3M13.5 6.5l-3 3" />
            </svg>
          </button>
          <button
            className="hidden sm:inline px-3 py-1 bg-neutral-700 text-white rounded cursor-pointer hover:bg-neutral-800 text-base disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={busy}
            onClick={handleReset}
          >
            R&eacute;initialiser
          </button>
          {/* Mobile-only ··· menu */}
          <div className="relative sm:hidden">
            <button
              className="px-2.5 py-1 bg-neutral-700 text-white rounded cursor-pointer hover:bg-neutral-800 text-base leading-none"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Menu"
            >
              ···
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-full mt-1 z-50 bg-white rounded shadow-lg border border-neutral-200 py-1 text-sm text-neutral-800 min-w-[160px]">
                  <button className="w-full text-left px-4 py-2.5 hover:bg-neutral-100 cursor-pointer" onClick={handleReset}>
                    R&eacute;initialiser
                  </button>
                  <div className="border-t border-neutral-100 my-1" />
                  <button className="w-full text-left px-4 py-2.5 hover:bg-neutral-100 cursor-pointer" onClick={() => openModal("legal")}>
                    Mentions l&eacute;gales
                  </button>
                  <button className="w-full text-left px-4 py-2.5 hover:bg-neutral-100 cursor-pointer" onClick={() => openModal("privacy")}>
                    Confidentialit&eacute;
                  </button>
                  <button className="w-full text-left px-4 py-2.5 hover:bg-neutral-100 cursor-pointer" onClick={() => openModal("terms")}>
                    CGU
                  </button>
                  <a href="mailto:lazypdf.contact@proton.me" className="block px-4 py-2.5 hover:bg-neutral-100 cursor-pointer" onClick={() => setMenuOpen(false)}>
                    Contact
                  </a>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {modal === "legal" && (
        <Modal title="Mentions l&eacute;gales" onClose={() => setModal(null)}>
          <LegalMentions />
        </Modal>
      )}
      {modal === "privacy" && (
        <Modal title="Politique de confidentialit&eacute;" onClose={() => setModal(null)}>
          <PrivacyPolicy />
        </Modal>
      )}
      {modal === "terms" && (
        <Modal title="Conditions G&eacute;n&eacute;rales d'Utilisation" onClose={() => setModal(null)}>
          <TermsOfUse />
        </Modal>
      )}
    </>
  );
}

export default Header;
