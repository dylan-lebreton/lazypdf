// The interface's single door to the engine. Every call below is handled by
// a worker running in this browser: no file ever leaves the device.

const TOKEN_KEY = "lazypdf-token";

// --- Session ---

// The session id lives in sessionStorage: a reload finds the same session
// again, a new tab starts a new one.
function sessionId(): string {
  let id = sessionStorage.getItem(TOKEN_KEY);
  if (!id) {
    id = crypto.randomUUID?.() ?? `s-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    sessionStorage.setItem(TOKEN_KEY, id);
  }
  return id;
}

export function clearToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}

// --- Engine calls ---

const worker = new Worker(new URL("./engine/worker.ts", import.meta.url), { type: "module" });
const pending = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void; fallbackError: string }>();
let lastRequestId = 0;

// Thumbnails arrive with the engine's answers and are kept as object URLs.
const thumbnailUrls = new Map<string, string>(); // thumbnail key -> URL
const pageThumbnails = new Map<string, string>(); // "pageId:version" -> thumbnail key

worker.onmessage = (event) => {
  const { id, ok, result, error } = event.data;
  const request = pending.get(id);
  if (!request) return;
  pending.delete(id);
  if (!ok) {
    request.reject(new Error(error || request.fallbackError));
    return;
  }
  for (const thumbnail of result.thumbnails ?? []) {
    const type = thumbnail.key.endsWith(".png") ? "image/png" : "image/jpeg";
    thumbnailUrls.set(thumbnail.key, URL.createObjectURL(new Blob([thumbnail.data as BlobPart], { type })));
  }
  for (const page of result.pages ?? []) {
    pageThumbnails.set(`${page.id}:${page.version}`, page.thumb_key);
  }
  request.resolve(result);
};

worker.onerror = () => {
  for (const request of pending.values()) request.reject(new Error(request.fallbackError));
  pending.clear();
};

function call<T>(method: string, args: unknown[], fallbackError: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = ++lastRequestId;
    pending.set(id, { resolve, reject, fallbackError });
    worker.postMessage({ id, sessionId: sessionId(), method, args });
  });
}

// --- Thumbnail URL helper ---

export function thumbnailUrl(pageId: string, version: number): string {
  return thumbnailUrls.get(pageThumbnails.get(`${pageId}:${version}`) ?? "") ?? "";
}

// --- API types ---

export interface PageData {
  id: string;
  source_index: number;
  content_type: string;
  width: number;
  height: number;
  original_width: number;
  original_height: number;
  size_bytes: number;
  version: number;
  position: number;
}

export interface UploadResponse {
  file_id: string;
  filename: string;
  pages: PageData[];
}

export interface PageResult {
  id: string;
  content_type: string;
  width: number;
  height: number;
  size_bytes: number;
  version: number;
  position: number;
}

export interface OperationResponse {
  pages: PageResult[];
  can_undo: boolean;
  can_redo: boolean;
}

export interface StateFile {
  id: string;
  name: string;
  position: number;
}

export interface StatePage {
  id: string;
  file_id: string;
  source_index: number;
  content_type: string;
  width: number;
  height: number;
  original_width: number;
  original_height: number;
  size_bytes: number;
  version: number;
  position: number;
}

export interface SessionState {
  files: StateFile[];
  pages: StatePage[];
  can_undo: boolean;
  can_redo: boolean;
}

// --- API calls ---

export async function uploadFile(file: File): Promise<UploadResponse> {
  return call("upload", [file], "Échec de l'envoi");
}

export async function getState(): Promise<SessionState> {
  return call("getState", [], "Échec du chargement");
}

export async function rotatePages(pageIds: string[], angle: number): Promise<OperationResponse> {
  return call("rotate", [pageIds, angle], "Échec de la rotation");
}

export async function resizePages(pageIds: string[], width: number, height: number): Promise<OperationResponse> {
  return call("resize", [pageIds, width, height], "Échec du redimensionnement");
}

export async function watermarkPages(pageIds: string[], text: string): Promise<OperationResponse> {
  return call("watermark", [pageIds, text], "Échec du filigrane");
}

export async function compressPages(pageIds: string[], targetSizeBytes: number): Promise<OperationResponse> {
  return call("compress", [pageIds, targetSizeBytes], "Échec de la compression");
}

export async function deletePages(pageIds: string[]): Promise<OperationResponse> {
  return call("remove", [pageIds], "Échec de la suppression");
}

export async function reorderPage(pageId: string, newPosition: number): Promise<OperationResponse> {
  return call("reorder", [pageId, newPosition], "Échec du déplacement");
}

export async function resetPages(pageIds: string[]): Promise<OperationResponse> {
  return call("reset", [pageIds], "Échec de la réinitialisation");
}

export async function undoOperation(): Promise<SessionState> {
  return call("undo", [], "Échec de l'annulation");
}

export async function redoOperation(): Promise<SessionState> {
  return call("redo", [], "Échec du rétablissement");
}

export async function exportFile(format: string, filename: string, pageIds?: string[]): Promise<void> {
  const result = await call<{ data: Uint8Array; filename: string; type: string }>(
    "exportFile",
    [format, filename, pageIds || null],
    "Échec de l'export",
  );
  const url = URL.createObjectURL(new Blob([result.data as BlobPart], { type: result.type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = result.filename;
  // The anchor must be in the DOM for click() to work in some mobile
  // browsers, and iOS Safari only reads the blob URL after the user
  // confirms its download prompt — revoking right after click() cancels
  // the download silently. Keep the URL alive well past that prompt.
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 60_000);
}
