import { useRef, useState } from "react";
import useStore from "../store";
import { uploadFile, deletePages } from "../api";
import { confirmWordFiles } from "./WordConfirm";
import type { AppFile } from "../models/AppFile";
import type { Page } from "../models/Page";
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
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

const ACCEPTED_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
];

function splitName(name: string): [string, string] {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return [name, ""];
  return [name.slice(0, dot), name.slice(dot)];
}

function EditableFileName({ fileId, name }: { fileId: string; name: string }) {
  const updateFile = useStore((s) => s.updateFile);
  const [editing, setEditing] = useState(false);
  const [base, ext] = splitName(name);
  const [editValue, setEditValue] = useState(base);

  const startEdit = () => {
    setEditValue(base);
    setEditing(true);
  };

  const commit = () => {
    const trimmed = editValue.trim();
    if (trimmed && trimmed !== base) {
      updateFile(fileId, { name: trimmed + ext });
    }
    setEditing(false);
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") commit();
    if (e.key === "Escape") setEditing(false);
  };

  if (editing) {
    return (
      <span className="break-all">
        <input
          autoFocus
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={commit}
          onKeyDown={handleKey}
          className="w-full px-0.5 text-sm border border-neutral-300 rounded bg-white"
        />
        <span className="text-neutral-400">{ext}</span>
      </span>
    );
  }

  return (
    <span className="break-all cursor-pointer hover:text-neutral-900" onClick={startEdit} title="Cliquer pour renommer">
      {base}<span className="text-neutral-400">{ext}</span>
    </span>
  );
}

function SortableFileItem({ file, onRemove }: { file: AppFile; onRemove: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: file.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`flex items-center rounded border overflow-hidden text-sm ${file.loading ? "bg-neutral-50 border-neutral-300 text-neutral-400" : "bg-white border-neutral-200 text-neutral-700"}`}
      {...attributes}
      {...listeners}
    >
      <span className="flex-1 min-w-0 px-2 py-1">
        {file.loading ? (
          <span className="break-all">{file.name}</span>
        ) : (
          <EditableFileName fileId={file.id} name={file.name} />
        )}
      </span>
      {!file.loading && (
        <button
          className="self-stretch px-2 border-l border-neutral-200 text-neutral-400 hover:bg-red-50 hover:text-red-500 cursor-pointer text-sm"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onRemove(file.id)}
          title="Supprimer le fichier"
        >
          ×
        </button>
      )}
    </li>
  );
}

function FilePanel({ mobile = false }: { mobile?: boolean }) {
  const files = useStore((s) => s.files);
  const pages = useStore((s) => s.pages);
  const addFile = useStore((s) => s.addFile);
  const replaceFileId = useStore((s) => s.replaceFileId);
  const reorderFiles = useStore((s) => s.reorderFiles);
  const removePagesLocally = useStore((s) => s.removePagesLocally);
  const setUndoRedo = useStore((s) => s.setUndoRedo);
  const setBusy = useStore((s) => s.setBusy);
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  );

  const handleRemoveFile = async (fileId: string) => {
    const filePages = pages.filter((p) => p.fileId === fileId);
    if (filePages.length === 0) {
      useStore.getState().removeFile(fileId);
      return;
    }
    setBusy(true);
    try {
      const result = await deletePages(filePages.map((p) => p.id));
      removePagesLocally(filePages.map((p) => p.id));
      setUndoRedo(result.can_undo, result.can_redo);
    } catch (err) {
      useStore.getState().setError(err instanceof Error ? err.message : "Une erreur est survenue");
    }
    setBusy(false);
  };

  const processFiles = async (fileList: File[]) => {
    setUploadError(null);
    const errors: string[] = [];

    const validFiles = await confirmWordFiles(
      fileList.filter((file) => {
        if (!ACCEPTED_TYPES.includes(file.type)) {
          errors.push(`${file.name}: type non supporté`);
          return false;
        }
        return true;
      }),
    );

    if (validFiles.length > 0) setBusy(true);

    for (const file of validFiles) {
      const tempId = crypto.randomUUID?.() ?? `tmp-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      addFile({ id: tempId, name: file.name, loading: true });
      try {
        const result = await uploadFile(file);
        const newPages: Page[] = result.pages.map((p) => ({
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
        replaceFileId(tempId, { id: result.file_id, name: result.filename }, newPages);
      } catch (err) {
        useStore.getState().removeFile(tempId);
        const msg = err instanceof Error ? err.message : "Échec de l'envoi";
        errors.push(`${file.name}: ${msg}`);
      }
    }

    if (validFiles.length > 0) useStore.getState().setBusy(false);

    if (errors.length > 0) setUploadError(errors.join(", "));
  };

  const handleInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    await processFiles(Array.from(e.target.files ?? []));
    e.target.value = "";
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const fromIndex = files.findIndex((f) => f.id === active.id);
    const toIndex = files.findIndex((f) => f.id === over.id);
    reorderFiles(fromIndex, toIndex);
  };

  return (
    <aside className={`flex flex-col bg-[#dce3ec] h-full ${mobile ? "w-full" : "w-[260px] shrink-0"}`}>
      <div className="relative z-10 flex items-center justify-center px-3 py-3 border-b border-[#a8b5c8] font-semibold text-neutral-900 bg-[#96a8c0] shadow-[0_2px_4px_-1px_rgba(0,0,0,0.06)]">
        <span>Fichiers</span>
        <button
          className="absolute right-3 px-2 py-0.5 bg-[#7a8fa8] text-white rounded cursor-pointer hover:bg-[#6a7f98]"
          onClick={() => inputRef.current?.click()}
        >
          +
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.docx,.doc"
          multiple
          className="hidden"
          onChange={handleInputChange}
        />
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {uploadError && (
          <p className="text-xs text-red-600 px-1 py-1">{uploadError}</p>
        )}
        {files.length === 0 ? (
          <p className="text-neutral-400 text-center mt-4 text-sm">
            Aucun fichier
          </p>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={files.map((f) => f.id)} strategy={verticalListSortingStrategy}>
              <ul className="space-y-1">
                {files.map((f) => (
                  <SortableFileItem key={f.id} file={f} onRemove={handleRemoveFile} />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </aside>
  );
}

export default FilePanel;
