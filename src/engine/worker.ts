// The engine: holds the session (files, pages, undo history) and runs every
// operation, off the main thread. Nothing here talks to a server: files are
// read, transformed and stored on the user's device only.

import { compressImage, convertImage, imageThumbnail, readImage, resizeImage, rotateImage, watermarkImage } from "./image";
import {
  addPdfPage,
  compressPdf,
  loadMupdf,
  pdfThumbnail,
  renderPdf,
  resizePdf,
  rotatePdf,
  savePdf,
  splitPdf,
  watermarkPdf,
  type PageData,
} from "./pdf";
import { openStorage, type Storage } from "./storage";
import { wordToPdf } from "./word";
import { zip } from "./zip";

const PDF = "application/pdf";
const WORD_TYPES = [
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
];
const ACCEPTED_TYPES = [PDF, "image/png", "image/jpeg", ...WORD_TYPES];
const UNDO_LIMIT = 20;

// What changes when a page is transformed.
interface PageContent {
  dataKey: string;
  thumbKey: string;
  contentType: string;
  width: number;
  height: number;
  sizeBytes: number;
}

interface PageRecord extends PageContent {
  id: string;
  fileId: string;
  sourceIndex: number;
  position: number;
  version: number;
  deleted: boolean;
  original: PageContent;
}

interface Snapshot extends PageContent {
  id: string;
  position: number;
}

interface Operation {
  type: string;
  before: Snapshot[];
  after: Snapshot[];
}

interface State {
  files: { id: string; name: string; position: number }[];
  pages: PageRecord[];
  operations: Operation[];
  undoPointer: number; // number of operations currently applied
}

let storage: Storage;
let state: State;
// Thumbnails already handed to the page, which keeps them for the session.
const sentThumbnails = new Set<string>();

// --- Helpers shared by several operations ---

// crypto.randomUUID only exists on HTTPS pages: build the id by hand.
function uuid(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function findPages(pageIds: string[]): PageRecord[] {
  const pages = state.pages.filter((p) => !p.deleted && pageIds.includes(p.id));
  if (pages.length !== pageIds.length) {
    const found = pages.map((p) => p.id);
    throw new Error(`Pages not found: ${pageIds.filter((id) => !found.includes(id)).join(", ")}`);
  }
  return pages;
}

function content(page: PageContent): PageContent {
  return {
    dataKey: page.dataKey,
    thumbKey: page.thumbKey,
    contentType: page.contentType,
    width: page.width,
    height: page.height,
    sizeBytes: page.sizeBytes,
  };
}

function snapshot(page: PageRecord): Snapshot {
  return { id: page.id, position: page.position, ...content(page) };
}

function pushOperation(type: string, before: Snapshot[], after: Snapshot[]): void {
  // A new operation discards whatever could still be redone.
  state.operations.length = state.undoPointer;
  state.operations.push({ type, before, after });
  if (state.operations.length > UNDO_LIMIT) state.operations.shift();
  state.undoPointer = state.operations.length;
}

// Store a page's data and its thumbnail under fresh keys.
async function storePage(page: PageData): Promise<PageContent> {
  const thumbnail =
    page.contentType === PDF
      ? pdfThumbnail(await loadMupdf(), page.data)
      : await imageThumbnail(page.data, page.contentType);
  const dataKey = `data/${uuid()}`;
  const thumbKey = `thumb/${uuid()}.${thumbnail.type === "image/png" ? "png" : "jpg"}`;
  await storage.put(dataKey, page.data);
  await storage.put(thumbKey, thumbnail.data);
  return {
    dataKey,
    thumbKey,
    contentType: page.contentType,
    width: page.width,
    height: page.height,
    sizeBytes: page.data.length,
  };
}

async function unsentThumbnails(pages: PageRecord[]): Promise<{ key: string; data: Uint8Array }[]> {
  const thumbnails = [];
  for (const page of pages) {
    if (sentThumbnails.has(page.thumbKey)) continue;
    thumbnails.push({ key: page.thumbKey, data: await storage.get(page.thumbKey) });
    sentThumbnails.add(page.thumbKey);
  }
  return thumbnails;
}

async function operationResponse(pages: PageRecord[]) {
  return {
    pages: pages.map((p) => ({
      id: p.id,
      content_type: p.contentType,
      width: p.width,
      height: p.height,
      size_bytes: p.sizeBytes,
      version: p.version,
      position: p.position,
      thumb_key: p.thumbKey,
    })),
    can_undo: state.undoPointer > 0,
    can_redo: state.undoPointer < state.operations.length,
    thumbnails: await unsentThumbnails(pages),
  };
}

async function sessionState() {
  const pages = state.pages.filter((p) => !p.deleted).sort((a, b) => a.position - b.position);
  return {
    files: state.files
      .filter((f) => pages.some((p) => p.fileId === f.id))
      .sort((a, b) => a.position - b.position),
    pages: pages.map((p) => ({
      id: p.id,
      file_id: p.fileId,
      source_index: p.sourceIndex,
      content_type: p.contentType,
      width: p.width,
      height: p.height,
      original_width: p.original.width,
      original_height: p.original.height,
      size_bytes: p.sizeBytes,
      version: p.version,
      position: p.position,
      thumb_key: p.thumbKey,
    })),
    can_undo: state.undoPointer > 0,
    can_redo: state.undoPointer < state.operations.length,
    thumbnails: await unsentThumbnails(pages),
  };
}

// Apply `change` to each page. Nothing is modified unless every page succeeds.
async function transform(
  type: string,
  pageIds: string[],
  change: (data: Uint8Array, contentType: string) => PageData | Promise<PageData>,
) {
  const pages = findPages(pageIds);
  const before = pages.map(snapshot);
  const changed: PageContent[] = [];
  for (const page of pages) {
    changed.push(await storePage(await change(await storage.get(page.dataKey), page.contentType)));
  }
  pages.forEach((page, i) => {
    Object.assign(page, changed[i]);
    page.version += 1;
  });
  pushOperation(type, before, pages.map(snapshot));
  return operationResponse(pages);
}

// --- Operations, called by name from the page ---

const methods: Record<string, (...args: any[]) => Promise<unknown>> = {
  async getState() {
    return sessionState();
  },

  async upload(file: File) {
    const type = file.type;
    if (!ACCEPTED_TYPES.includes(type)) throw new Error(`Unsupported file type: ${type}`);
    const data = new Uint8Array(await file.arrayBuffer());

    // The declared type comes from the file name: check the first bytes too.
    const starts = (bytes: number[], at = 0) => bytes.every((b, i) => data[at + i] === b);
    let firstByte = 0;
    while (firstByte < data.length && [0x09, 0x0a, 0x0c, 0x0d, 0x20].includes(data[firstByte])) firstByte++;
    const signatureOk =
      data.length >= 8 &&
      ((type === PDF && starts([0x25, 0x50, 0x44, 0x46, 0x2d], firstByte)) ||
        (type === "image/png" && starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ||
        (type === "image/jpeg" && starts([0xff, 0xd8, 0xff])) ||
        (WORD_TYPES.includes(type) &&
          (starts([0x50, 0x4b, 0x03, 0x04]) || starts([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))));
    if (!signatureOk) throw new Error("File content does not match its declared type");

    // A Word document is converted to PDF first, then handled like any PDF.
    // Only .docx (a ZIP container) can be converted, not the legacy .doc.
    let pdfData: Uint8Array = data;
    if (WORD_TYPES.includes(type)) {
      if (!starts([0x50, 0x4b, 0x03, 0x04])) {
        throw new Error("Les anciens fichiers .doc ne sont pas pris en charge : enregistrez le document en .docx ou en PDF");
      }
      pdfData = await wordToPdf(data);
    }

    const extracted =
      type === "image/png" || type === "image/jpeg"
        ? [await readImage(data, type)]
        : splitPdf(await loadMupdf(), pdfData);
    const fileId = uuid();
    const visible = state.pages.filter((p) => !p.deleted);
    let position = visible.reduce((max, p) => Math.max(max, p.position), -1) + 1;
    const pages: PageRecord[] = [];
    for (const page of extracted) {
      const stored = await storePage(page);
      pages.push({
        ...stored,
        id: uuid(),
        fileId,
        sourceIndex: pages.length,
        position: position++,
        version: 1,
        deleted: false,
        original: content(stored),
      });
    }
    if (pages.length === 0) throw new Error("Ce fichier ne contient aucune page");

    const name = file.name || "file";
    state.files.push({
      id: fileId,
      name,
      position: state.files.reduce((max, f) => Math.max(max, f.position), -1) + 1,
    });
    state.pages.push(...pages);

    return {
      file_id: fileId,
      filename: name,
      pages: pages.map((p) => ({
        id: p.id,
        source_index: p.sourceIndex,
        content_type: p.contentType,
        width: p.width,
        height: p.height,
        original_width: p.original.width,
        original_height: p.original.height,
        size_bytes: p.sizeBytes,
        version: p.version,
        position: p.position,
        thumb_key: p.thumbKey,
      })),
      thumbnails: await unsentThumbnails(pages),
    };
  },

  async rotate(pageIds: string[], angle: number) {
    return transform("rotate", pageIds, async (data, type) =>
      type === PDF ? rotatePdf(await loadMupdf(), data, angle) : rotateImage(data, type, angle),
    );
  },

  async resize(pageIds: string[], width: number, height: number) {
    return transform("resize", pageIds, async (data, type) =>
      type === PDF ? resizePdf(await loadMupdf(), data, width, height) : resizeImage(data, type, width, height),
    );
  },

  async watermark(pageIds: string[], text: string) {
    return transform("watermark", pageIds, async (data, type) =>
      type === PDF ? watermarkPdf(await loadMupdf(), data, text) : watermarkImage(data, type, text),
    );
  },

  async compress(pageIds: string[], targetSizeBytes: number) {
    const pages = findPages(pageIds);
    const currentTotal = pages.reduce((sum, p) => sum + p.sizeBytes, 0);
    if (currentTotal <= targetSizeBytes) return operationResponse(pages);

    const compressAt = async (page: PageRecord, quality: number): Promise<PageData> => {
      const data = await storage.get(page.dataKey);
      return page.contentType === PDF
        ? compressPdf(await loadMupdf(), data, quality)
        : compressImage(data, page.contentType, quality);
    };

    // Search on a few sample pages (up to 4, evenly spread) for the highest
    // quality whose extrapolated total fits under the target.
    const sampleCount = Math.min(4, pages.length);
    const samples = Array.from({ length: sampleCount }, (_, i) => pages[Math.floor((i * pages.length) / sampleCount)]);
    const sampleTotal = samples.reduce((sum, p) => sum + p.sizeBytes, 0);
    let low = 5;
    let high = 95;
    while (high - low > 5) {
      const mid = Math.floor((low + high) / 2);
      let size = 0;
      for (const sample of samples) size += (await compressAt(sample, mid)).data.length;
      const estimated = sampleTotal > 0 ? Math.floor((size / sampleTotal) * currentTotal) : size;
      if (estimated <= targetSizeBytes) low = mid;
      else high = mid;
    }

    // Compress every page at that quality; if the real total is still over
    // the target, try once more a notch lower and keep the smaller result.
    let results: PageData[] = [];
    for (const page of pages) results.push(await compressAt(page, low));
    const total = results.reduce((sum, r) => sum + r.data.length, 0);
    if (total > targetSizeBytes && low > 5) {
      const lower: PageData[] = [];
      for (const page of pages) lower.push(await compressAt(page, Math.max(5, low - 10)));
      if (lower.reduce((sum, r) => sum + r.data.length, 0) < total) results = lower;
    }

    // Keep only the pages that actually got smaller.
    const changed: [PageRecord, PageContent][] = [];
    for (let i = 0; i < pages.length; i++) {
      if (results[i].data.length < pages[i].sizeBytes) changed.push([pages[i], await storePage(results[i])]);
    }
    const before = changed.map(([page]) => snapshot(page));
    for (const [page, stored] of changed) {
      Object.assign(page, stored);
      page.version += 1;
    }
    if (changed.length > 0) pushOperation("compress", before, changed.map(([page]) => snapshot(page)));
    return operationResponse(pages);
  },

  async remove(pageIds: string[]) {
    const pages = findPages(pageIds);
    const before = pages.map(snapshot);
    for (const page of pages) page.deleted = true;
    pushOperation("delete", before, []);
    return operationResponse([]);
  },

  async reorder(pageId: string, newPosition: number) {
    const pages = state.pages.filter((p) => !p.deleted).sort((a, b) => a.position - b.position);
    const before = pages.map(snapshot);
    const index = pages.findIndex((p) => p.id === pageId);
    if (index < 0) throw new Error(`Page not found: ${pageId}`);
    const [moved] = pages.splice(index, 1);
    pages.splice(Math.max(0, Math.min(pages.length, newPosition)), 0, moved);
    pages.forEach((page, i) => (page.position = i));
    pushOperation("reorder", before, pages.map(snapshot));
    return operationResponse(pages);
  },

  async reset(pageIds: string[]) {
    const pages = findPages(pageIds);
    const before = pages.map(snapshot);
    for (const page of pages) {
      Object.assign(page, page.original);
      page.version += 1;
    }
    pushOperation("reset", before, pages.map(snapshot));
    return operationResponse(pages);
  },

  async undo() {
    if (state.undoPointer <= 0) throw new Error("Nothing to undo");
    const operation = state.operations[state.undoPointer - 1];
    for (const { id, position, ...saved } of operation.before) {
      const page = state.pages.find((p) => p.id === id);
      if (!page) continue;
      Object.assign(page, saved);
      page.position = position;
      page.version += 1;
      if (operation.type === "delete") page.deleted = false;
    }
    state.undoPointer -= 1;
    return sessionState();
  },

  async redo() {
    if (state.undoPointer >= state.operations.length) throw new Error("Nothing to redo");
    const operation = state.operations[state.undoPointer];
    if (operation.type === "delete") {
      for (const { id } of operation.before) {
        const page = state.pages.find((p) => p.id === id);
        if (page) page.deleted = true;
      }
    } else {
      for (const { id, position, ...saved } of operation.after) {
        const page = state.pages.find((p) => p.id === id);
        if (!page) continue;
        Object.assign(page, saved);
        page.position = position;
        page.version += 1;
      }
    }
    state.undoPointer += 1;
    return sessionState();
  },

  async exportFile(format: string, filename: string, pageIds: string[] | null) {
    const pages = state.pages
      .filter((p) => !p.deleted && (!pageIds || pageIds.length === 0 || pageIds.includes(p.id)))
      .sort((a, b) => a.position - b.position);
    if (pages.length === 0) throw new Error("No pages to export");
    const name = [...filename].filter((c) => /[\p{L}\p{N} _-]/u.test(c)).join("").trim() || "export";

    if (format === "pdf") {
      const m = await loadMupdf();
      const output = new m.PDFDocument();
      for (const page of pages) {
        addPdfPage(m, output, {
          data: await storage.get(page.dataKey),
          contentType: page.contentType,
          width: page.width,
          height: page.height,
        });
      }
      const data = savePdf(output);
      output.destroy();
      return { data, filename: `${name}.pdf`, type: PDF };
    }

    const asImage = async (page: PageRecord, fmt: "png" | "jpg") => {
      const data = await storage.get(page.dataKey);
      return page.contentType === PDF
        ? renderPdf(await loadMupdf(), data, fmt)
        : convertImage(data, page.contentType, fmt);
    };
    if (format === "png" || format === "jpg") {
      return {
        data: await asImage(pages[0], format),
        filename: `${name}.${format}`,
        type: format === "png" ? "image/png" : "image/jpeg",
      };
    }
    if (format === "zip-png" || format === "zip-jpg") {
      const fmt = format === "zip-png" ? "png" : "jpg";
      const files = [];
      for (let i = 0; i < pages.length; i++) {
        files.push({ name: `page_${i + 1}.${fmt}`, data: await asImage(pages[i], fmt) });
      }
      return { data: zip(files), filename: `${name}.zip`, type: "application/zip" };
    }
    throw new Error(`Unknown format: ${format}`);
  },
};

// --- Message loop ---

interface Request {
  id: number;
  sessionId: string;
  method: string;
  args: unknown[];
}

async function handle(request: Request): Promise<void> {
  try {
    if (!storage) {
      storage = await openStorage(request.sessionId);
      state = (await storage.loadState()) ?? { files: [], pages: [], operations: [], undoPointer: 0 };
      await storage.saveState(state);
    }
    const result: any = await methods[request.method](...request.args);
    if (request.method !== "getState" && request.method !== "exportFile") {
      await storage.saveState(state);
      // Drop the page versions nothing can reach any more: not shown, not
      // an original, and out of the undo history.
      const keep = new Set<string>();
      const reachable = [
        ...state.pages,
        ...state.pages.map((p) => p.original),
        ...state.operations.flatMap((op) => [...op.before, ...op.after]),
      ];
      for (const page of reachable) keep.add(page.dataKey).add(page.thumbKey);
      await storage.prune(keep);
    }
    const transfer: ArrayBuffer[] = (result.thumbnails ?? []).map((t: { data: Uint8Array }) => t.data.buffer);
    if (request.method === "exportFile") transfer.push(result.data.buffer);
    (self as any).postMessage({ id: request.id, ok: true, result }, transfer);
  } catch (err) {
    (self as any).postMessage({ id: request.id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
}

// Requests run one at a time, in the order they arrive.
let queue: Promise<void> = Promise.resolve();
self.onmessage = (event: MessageEvent<Request>) => {
  queue = queue.then(() => handle(event.data));
};
