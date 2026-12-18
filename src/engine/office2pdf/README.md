# office2pdf

Word (.docx) to PDF conversion, compiled to WebAssembly.

- Source: https://github.com/developer0hye/office2pdf, tag `v0.12.1`, Apache-2.0
  (licence in `public/word/LICENSE-office2pdf.txt`). It embeds the fonts
  bundled with Typst, each under its own licence.
- Built with: `wasm-pack build crates/office2pdf --target web --features wasm --locked`
- `office2pdf.js` and `office2pdf.d.ts` are the generated bindings. One line
  of `office2pdf.js` is changed: the default path to the `.wasm` file is
  removed, since the module is always handed to `init()`.
- The compiled module is `public/word/office2pdf-0.12.1.wasm.gz` (gzip -9).
  It is downloaded only when a Word file is added.

To update: rebuild from a newer tag, replace the three files, and rename
the `.wasm.gz` with the new version (its name is referenced in `../word.ts`).
