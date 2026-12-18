// Word (.docx) to PDF conversion, with office2pdf compiled to WebAssembly.
// The converter weighs about 21 MB: it is downloaded on the first Word file
// only, never at startup.

type Converter = typeof import("./office2pdf/office2pdf.js");

const MODULE_URL = "/word/office2pdf-0.12.1.wasm.gz";

let converter: Promise<Converter> | null = null;

export async function wordToPdf(data: Uint8Array): Promise<Uint8Array> {
  converter ??= (async () => {
    const lib = await import("./office2pdf/office2pdf.js");
    const response = await fetch(MODULE_URL);
    if (!response.ok) throw new Error("Le téléchargement de l'outil de conversion Word a échoué");
    let module = await response.arrayBuffer();
    // The file is stored gzipped. Some servers decompress it on the way:
    // only decompress when the gzip signature is still there.
    const head = new Uint8Array(module, 0, 2);
    if (head[0] === 0x1f && head[1] === 0x8b) {
      const stream = new Blob([module]).stream().pipeThrough(new DecompressionStream("gzip"));
      module = await new Response(stream).arrayBuffer();
    }
    await lib.default({ module_or_path: module });
    return lib;
  })().catch((err) => {
    // A failed download must not stick: the next Word file tries again.
    converter = null;
    throw err;
  });
  const lib = await converter;
  try {
    return lib.convertDocxToPdf(data);
  } catch (err) {
    throw new Error(`La conversion du document Word a échoué (${err instanceof Error ? err.message : String(err)})`);
  }
}
