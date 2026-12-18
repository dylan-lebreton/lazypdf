// Image operations (PNG and JPEG pages), run inside the worker on an
// OffscreenCanvas.

import type { PageData } from "./pdf";

const THUMBNAIL_MAX_WIDTH = 800;
const JPEG_QUALITY = 0.95;
const WATERMARK_OPACITY = 0.3;

function decode(data: Uint8Array, type: string): Promise<ImageBitmap> {
  return createImageBitmap(new Blob([data as BlobPart], { type }));
}

async function encode(canvas: OffscreenCanvas, type: string, quality = JPEG_QUALITY): Promise<Uint8Array> {
  const blob = await canvas.convertToBlob(type === "image/jpeg" ? { type, quality } : { type: "image/png" });
  return new Uint8Array(await blob.arrayBuffer());
}

// Read an uploaded image. A JPEG whose EXIF orientation is not "upright"
// (most phone photos taken in portrait) is redrawn upright, so that its
// pixels match what every viewer shows.
export async function readImage(data: Uint8Array, type: string): Promise<PageData> {
  let orientation = 1;
  if (type === "image/jpeg") {
    // Walk the JPEG segments up to the EXIF block and read tag 0x0112.
    let p = 2;
    while (p + 12 < data.length && data[p] === 0xff && data[p + 1] !== 0xda) {
      const length = (data[p + 2] << 8) | data[p + 3];
      if (data[p + 1] === 0xe1 && data[p + 4] === 0x45 && data[p + 5] === 0x78) {
        const tiff = p + 10;
        const little = data[tiff] === 0x49;
        const u16 = (o: number) => (little ? data[o] | (data[o + 1] << 8) : (data[o] << 8) | data[o + 1]);
        const ifd = tiff + (little
          ? data[tiff + 4] | (data[tiff + 5] << 8) | (data[tiff + 6] << 16)
          : (data[tiff + 5] << 16) | (data[tiff + 6] << 8) | data[tiff + 7]);
        const entries = u16(ifd);
        for (let i = 0; i < entries; i++) {
          const entry = ifd + 2 + i * 12;
          if (u16(entry) === 0x0112) orientation = u16(entry + 8);
        }
        break;
      }
      p += 2 + length;
    }
  }

  const bitmap = await decode(data, type);
  const { width, height } = bitmap;
  if (orientation <= 1 || orientation > 8) {
    bitmap.close();
    return { data, contentType: type, width, height };
  }
  // createImageBitmap applies the orientation: drawing it yields upright pixels.
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  bitmap.close();
  return { data: await encode(canvas, type), contentType: type, width, height };
}

export async function imageThumbnail(data: Uint8Array, type: string): Promise<{ data: Uint8Array; type: string }> {
  const bitmap = await decode(data, type);
  const scale = Math.min(1, THUMBNAIL_MAX_WIDTH / bitmap.width);
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { data: await encode(canvas, type, 0.88), type };
}

// Rotate clockwise by a multiple of 90 degrees.
export async function rotateImage(data: Uint8Array, type: string, angle: number): Promise<PageData> {
  const bitmap = await decode(data, type);
  const effective = ((angle % 360) + 360) % 360;
  const swap = effective === 90 || effective === 270;
  const canvas = new OffscreenCanvas(swap ? bitmap.height : bitmap.width, swap ? bitmap.width : bitmap.height);
  const ctx = canvas.getContext("2d")!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((effective * Math.PI) / 180);
  ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
  bitmap.close();
  return { data: await encode(canvas, type), contentType: type, width: canvas.width, height: canvas.height };
}

// Stretch the image to the target size in pixels.
export async function resizeImage(data: Uint8Array, type: string, targetW: number, targetH: number): Promise<PageData> {
  const bitmap = await decode(data, type);
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(targetW)), Math.max(1, Math.round(targetH)));
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { data: await encode(canvas, type), contentType: type, width: canvas.width, height: canvas.height };
}

// Tile the text over the whole image, tilted 45 degrees, in translucent black.
export async function watermarkImage(data: Uint8Array, type: string, text: string): Promise<PageData> {
  const bitmap = await decode(data, type);
  const { width, height } = bitmap;
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const fontSize = Math.max(8, Math.floor((Math.min(width, height) * 12) / 800));
  ctx.font = `bold ${fontSize}px "DejaVu Sans", "Liberation Sans", Arial, Helvetica, sans-serif`;
  ctx.textBaseline = "top";
  ctx.fillStyle = `rgba(0, 0, 0, ${WATERMARK_OPACITY})`;

  // The text is laid on a square larger than the image, turned around the
  // image center, so that the tilted grid covers every corner.
  const size = Math.floor(Math.sqrt(width * width + height * height) * 1.5);
  let spacingX = ctx.measureText(text).width + fontSize * 2;
  let spacingY = fontSize * 4;
  const cells = (size / spacingX) * (size / spacingY);
  if (cells > 2000) {
    const scale = Math.sqrt(cells / 2000);
    spacingX = Math.floor(spacingX * scale);
    spacingY = Math.floor(spacingY * scale);
  }
  ctx.translate(width / 2, height / 2);
  ctx.rotate(-Math.PI / 4);
  ctx.translate(-size / 2, -size / 2);
  for (let y = 0; y < size; y += spacingY) {
    for (let x = 0; x < size; x += spacingX) ctx.fillText(text, x, y);
  }
  return { data: await encode(canvas, type), contentType: type, width, height };
}

// Re-encode the image as a JPEG. quality 1-100 maps to a JPEG quality of 20-85.
export async function compressImage(data: Uint8Array, type: string, quality: number): Promise<PageData> {
  const bitmap = await decode(data, type);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d")!;
  // JPEG has no transparency: put the image on white.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const jpegQuality = Math.max(20, Math.floor(20 + (quality / 100) * 65));
  return {
    data: await encode(canvas, "image/jpeg", jpegQuality / 100),
    contentType: "image/jpeg",
    width: canvas.width,
    height: canvas.height,
  };
}

// Convert an image page to PNG or JPEG, for image exports.
export async function convertImage(data: Uint8Array, type: string, fmt: "png" | "jpg"): Promise<Uint8Array> {
  const bitmap = await decode(data, type);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  bitmap.close();
  return encode(canvas, fmt === "jpg" ? "image/jpeg" : "image/png");
}
