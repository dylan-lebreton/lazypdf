export interface Preset {
  label: string;
  w: number;
  h: number;
}

// Dimensions in pixels at 96 DPI (matches backend PT_TO_PX = 96/72)
// A4 = 210×297mm = 595×842pt → 794×1123px at 96dpi
export const PRESETS: Preset[] = [
  { label: "A3",        w: 1123, h: 1587 },
  { label: "A4",        w:  794, h: 1123 },
  { label: "A5",        w:  560, h:  794 },
  { label: "Lettre",    w:  816, h: 1056 },
  { label: "Légal",     w:  816, h: 1344 },
  { label: "Slide 16:9", w: 1280, h:  720 },
  { label: "Slide 4:3",  w: 1024, h:  768 },
];

export const DIMENSION_PRESETS: Preset[] = [
  { label: "Personnalisé", w: 0, h: 0 },
  { label: "Original", w: -1, h: -1 },
  ...PRESETS,
];

export function getPresetLabel(w: number, h: number, originalW?: number, originalH?: number): string {
  const rw = Math.round(w);
  const rh = Math.round(h);
  if (originalW != null && originalH != null && rw === Math.round(originalW) && rh === Math.round(originalH))
    return "Original";
  for (const p of PRESETS) {
    if ((p.w === rw && p.h === rh) || (p.h === rw && p.w === rh))
      return p.label;
  }
  return "Personnalisé";
}
