// PDF operations, run inside the worker with MuPDF compiled to WebAssembly.
// Every stored PDF page is a one-page document whose page box is
// [0 0 W H] with no /Rotate flag: each function below keeps it that way.

import type * as MuPDF from "mupdf";

type Lib = typeof MuPDF;
type Doc = MuPDF.PDFDocument;

export const PT_TO_PX = 96 / 72;
export const PX_TO_PT = 72 / 96;
const THUMBNAIL_DPI = 150;
const THUMBNAIL_MAX_WIDTH = 800;
const THUMBNAIL_JPEG_QUALITY = 88;
const EXPORT_JPEG_QUALITY = 95;
const WATERMARK_OPACITY = 0.3;

export interface PageData {
  data: Uint8Array;
  contentType: string;
  width: number; // CSS pixels
  height: number;
}

// The WebAssembly module weighs several MB: load it on first use, not at
// startup, so the interface shows up immediately.
let lib: Promise<Lib> | null = null;
export function loadMupdf(): Promise<Lib> {
  // A failed download must not stick: the next operation tries again.
  return (lib ??= import("mupdf").catch((err) => {
    lib = null;
    throw err;
  }));
}

const num = (n: number) => String(+n.toFixed(4));

function save(doc: Doc): Uint8Array {
  const buf = doc.saveToBuffer("garbage=yes,compress=yes");
  const out = buf.asUint8Array().slice();
  buf.destroy();
  return out;
}

function pageSize(doc: Doc): [number, number] {
  const page = doc.loadPage(0);
  const [x0, y0, x1, y1] = page.getBounds();
  page.destroy();
  return [x1 - x0, y1 - y0];
}

// Surround the page's content streams with two new ones.
function wrapContents(doc: Doc, before: string, after: string | Uint8Array): void {
  const pageObj = doc.loadPage(0).getObject();
  const contents = pageObj.get("Contents");
  const wrapped = doc.newArray();
  wrapped.push(doc.addStream(before, {}));
  if (contents.isArray()) {
    for (let i = 0; i < contents.length; i++) wrapped.push(contents.get(i));
  } else if (!contents.isNull()) {
    wrapped.push(contents);
  }
  wrapped.push(doc.addStream(after, {}));
  pageObj.put("Contents", wrapped);
}

// Draw the existing content through `matrix` on a page of w x h points.
function transformPage(doc: Doc, matrix: number[], w: number, h: number): void {
  wrapContents(doc, `q ${matrix.map(num).join(" ")} cm\n`, "\nQ\n");
  const pageObj = doc.loadPage(0).getObject();
  pageObj.put("MediaBox", [0, 0, w, h]);
  for (const key of ["CropBox", "BleedBox", "TrimBox", "ArtBox", "Rotate", "UserUnit", "Annots"]) {
    pageObj.delete(key);
  }
}

// Split a PDF into one-page documents. Each page is flattened: its crop box,
// its /Rotate flag and its annotations are baked into the content, so the
// stored page looks exactly as in a viewer.
export function* splitPdf(m: Lib, data: Uint8Array): Generator<PageData> {
  const src = new m.PDFDocument(data);
  if (src.needsPassword()) {
    src.destroy();
    throw new Error("Ce PDF est protégé par un mot de passe");
  }
  try {
    src.bake(true, true);
  } catch {
    // Annotations that cannot be baked are dropped with the page's /Annots.
  }
  const count = src.countPages();
  for (let i = 0; i < count; i++) {
    const single = new m.PDFDocument();
    single.graftPage(-1, src, i);
    const page = single.loadPage(0);
    const [x0, y0, x1, y1] = page.getBounds();
    const w = x1 - x0;
    const h = y1 - y0;
    // MuPDF's page transform maps PDF user space to a top-left origin with
    // the rotation applied. Flip it back to PDF's bottom-left origin.
    const t = page.getTransform();
    page.destroy();
    transformPage(single, [t[0], -t[1], t[2], -t[3], t[4] - x0, h - (t[5] - y0)], w, h);
    const out = save(single);
    single.destroy();
    yield { data: out, contentType: "application/pdf", width: w * PT_TO_PX, height: h * PT_TO_PX };
  }
  src.destroy();
}

export function pdfThumbnail(m: Lib, data: Uint8Array): { data: Uint8Array; type: string } {
  const doc = new m.PDFDocument(data);
  const page = doc.loadPage(0);
  const [x0, , x1] = page.getBounds();
  const scale = Math.min(THUMBNAIL_DPI / 72, THUMBNAIL_MAX_WIDTH / (x1 - x0));
  const pix = page.toPixmap(m.Matrix.scale(scale, scale), m.ColorSpace.DeviceRGB, false, true);
  const out = pix.asJPEG(THUMBNAIL_JPEG_QUALITY, false).slice();
  pix.destroy();
  page.destroy();
  doc.destroy();
  return { data: out, type: "image/jpeg" };
}

// Rotate clockwise by a multiple of 90 degrees.
export function rotatePdf(m: Lib, data: Uint8Array, angle: number): PageData {
  const doc = new m.PDFDocument(data);
  const [w, h] = pageSize(doc);
  const effective = ((angle % 360) + 360) % 360;
  let newW = w;
  let newH = h;
  if (effective === 90) {
    transformPage(doc, [0, -1, 1, 0, 0, w], h, w);
    [newW, newH] = [h, w];
  } else if (effective === 180) {
    transformPage(doc, [-1, 0, 0, -1, w, h], w, h);
  } else if (effective === 270) {
    transformPage(doc, [0, 1, -1, 0, h, 0], h, w);
    [newW, newH] = [h, w];
  }
  const out = save(doc);
  doc.destroy();
  return { data: out, contentType: "application/pdf", width: newW * PT_TO_PX, height: newH * PT_TO_PX };
}

// Fit the page into a new page of the target size (CSS pixels), keeping its
// proportions and centering it.
export function resizePdf(m: Lib, data: Uint8Array, targetW: number, targetH: number): PageData {
  const doc = new m.PDFDocument(data);
  const [w, h] = pageSize(doc);
  const tw = targetW * PX_TO_PT;
  const th = targetH * PX_TO_PT;
  const s = Math.min(tw / w, th / h);
  transformPage(doc, [s, 0, 0, s, (tw - w * s) / 2, (th - h * s) / 2], tw, th);
  const out = save(doc);
  doc.destroy();
  return { data: out, contentType: "application/pdf", width: targetW, height: targetH };
}

// Windows-1252 codes for the characters outside Latin-1 (0x80-0x9F block).
const CP1252: Record<number, number> = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86,
  0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c,
  0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95,
  0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b,
  0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f,
};

// Tile the text over the whole page, tilted 45 degrees, in translucent black.
export function watermarkPdf(m: Lib, data: Uint8Array, text: string): PageData {
  const doc = new m.PDFDocument(data);
  const [w, h] = pageSize(doc);
  const fontSize = Math.max(8, (Math.min(w, h) * 12) / 595);

  // Encode the text for a standard Helvetica font (WinAnsi), measuring it on
  // the way. Characters the font cannot show become "?".
  const font = new m.Font("Helvetica");
  const bytes: number[] = [];
  let textWidth = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    let code = 0x3f;
    if ((cp >= 0x20 && cp <= 0x7e) || (cp >= 0xa0 && cp <= 0xff)) code = cp;
    else if (CP1252[cp]) code = CP1252[cp];
    textWidth += font.advanceGlyph(font.encodeCharacter(code === 0x3f ? 0x3f : cp), 0) * fontSize;
    if (code === 0x28 || code === 0x29 || code === 0x5c) bytes.push(0x5c);
    bytes.push(code);
  }
  font.destroy();
  const literal = String.fromCharCode(0x28, ...bytes, 0x29);

  let spacingX = textWidth + fontSize * 2;
  let spacingY = fontSize * 4;
  const margin = Math.sqrt(w * w + h * h) * 0.75;
  const cells = ((w + 2 * margin) / spacingX) * ((h + 2 * margin) / spacingY);
  if (cells > 2000) {
    const scale = Math.sqrt(cells / 2000);
    spacingX *= scale;
    spacingY *= scale;
  }

  // Rotation of 45 degrees counter-clockwise around the page center.
  const c = Math.SQRT1_2;
  const cx = w / 2;
  const cy = h / 2;
  const parts = [
    `\nQ\nq /LzGs gs 0 g ${[c, c, -c, c, cx - c * cx + c * cy, cy - c * cx - c * cy].map(num).join(" ")} cm\n`,
    `BT /LzWm ${num(fontSize)} Tf\n`,
  ];
  for (let y = -margin; y < h + margin; y += spacingY) {
    for (let x = -margin; x < w + margin; x += spacingX) {
      parts.push(`1 0 0 1 ${num(x)} ${num(h - y)} Tm ${literal} Tj\n`);
    }
  }
  parts.push("ET\nQ\n");
  // The literal holds raw byte values: write the stream byte for byte.
  const stream = Uint8Array.from(parts.join(""), (s) => s.charCodeAt(0));
  wrapContents(doc, "q\n", stream);

  const pageObj = doc.loadPage(0).getObject();
  if (pageObj.get("Resources").isNull()) pageObj.put("Resources", doc.newDictionary());
  const resources = pageObj.get("Resources");
  if (resources.get("Font").isNull()) resources.put("Font", doc.newDictionary());
  resources.get("Font").put(
    "LzWm",
    doc.addObject({ Type: "Font", Subtype: "Type1", BaseFont: "Helvetica", Encoding: "WinAnsiEncoding" }),
  );
  if (resources.get("ExtGState").isNull()) resources.put("ExtGState", doc.newDictionary());
  resources.get("ExtGState").put(
    "LzGs",
    doc.addObject({ Type: "ExtGState", ca: WATERMARK_OPACITY, CA: WATERMARK_OPACITY }),
  );

  const out = save(doc);
  doc.destroy();
  return { data: out, contentType: "application/pdf", width: w * PT_TO_PX, height: h * PT_TO_PX };
}

// Compress a page by rendering it and storing the picture as one JPEG.
// quality 1-100 drives both the resolution (72-200 dpi) and the JPEG quality
// (20-85).
export function compressPdf(m: Lib, data: Uint8Array, quality: number): PageData {
  const doc = new m.PDFDocument(data);
  const page = doc.loadPage(0);
  const [x0, y0, x1, y1] = page.getBounds();
  const w = x1 - x0;
  const h = y1 - y0;
  const dpi = Math.max(72, Math.floor(72 + (quality / 100) * 128));
  const jpegQuality = Math.max(20, Math.floor(20 + (quality / 100) * 65));
  const pix = page.toPixmap(m.Matrix.scale(dpi / 72, dpi / 72), m.ColorSpace.DeviceRGB, false, true);
  const jpeg = pix.asJPEG(jpegQuality, false).slice();
  pix.destroy();
  page.destroy();
  doc.destroy();

  const out = new m.PDFDocument();
  const image = out.addImage(new m.Image(jpeg));
  out.insertPage(-1, out.addPage([0, 0, w, h], 0, { XObject: { Im0: image } }, `q ${num(w)} 0 0 ${num(h)} 0 0 cm /Im0 Do Q`));
  const bytes = save(out);
  out.destroy();
  return { data: bytes, contentType: "application/pdf", width: w * PT_TO_PX, height: h * PT_TO_PX };
}

// Render a PDF page as a PNG or JPEG picture, for image exports.
export function renderPdf(m: Lib, data: Uint8Array, fmt: "png" | "jpg"): Uint8Array {
  const doc = new m.PDFDocument(data);
  const page = doc.loadPage(0);
  const scale = THUMBNAIL_DPI / 72;
  const pix = page.toPixmap(m.Matrix.scale(scale, scale), m.ColorSpace.DeviceRGB, false, true);
  const out = (fmt === "jpg" ? pix.asJPEG(EXPORT_JPEG_QUALITY, false) : pix.asPNG()).slice();
  pix.destroy();
  page.destroy();
  doc.destroy();
  return out;
}

// Append one page to the exported document. Image pages are embedded as they
// are, on a page of their own size.
export function addPdfPage(m: Lib, output: Doc, page: PageData): void {
  if (page.contentType === "application/pdf") {
    const src = new m.PDFDocument(page.data);
    output.graftPage(-1, src, 0);
    src.destroy();
    return;
  }
  const w = page.width * PX_TO_PT;
  const h = page.height * PX_TO_PT;
  const image = output.addImage(new m.Image(page.data));
  output.insertPage(-1, output.addPage([0, 0, w, h], 0, { XObject: { Im0: image } }, `q ${num(w)} 0 0 ${num(h)} 0 0 cm /Im0 Do Q`));
}

export function savePdf(doc: Doc): Uint8Array {
  const buf = doc.saveToBuffer("garbage=deduplicate,compress=yes");
  const out = buf.asUint8Array().slice();
  buf.destroy();
  return out;
}
