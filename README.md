# LazyPDF

Outil PDF en ligne : rotation, redimensionnement, compression, filigrane,
réorganisation des pages et export, sur des PDF et des images.

Tout le traitement se fait dans le navigateur. Les fichiers ne sont envoyés à
aucun serveur : ils sont lus, transformés et conservés sur l'appareil de
l'utilisateur (IndexedDB), le temps de la session.

## Fonctionnement

- `src/` : l'interface (React, TypeScript, Tailwind).
- `src/api.ts` : la porte unique entre l'interface et le moteur.
- `src/engine/` : le moteur, exécuté dans un worker.
  - `worker.ts` : la session (fichiers, pages, historique d'annulation) et les opérations.
  - `pdf.ts` : les opérations sur les PDF, avec [MuPDF.js](https://mupdf.readthedocs.io/en/latest/mupdf-js.html) (WebAssembly).
  - `image.ts` : les opérations sur les images (canvas).
  - `storage.ts` : le stockage local de la session.
  - `zip.ts` : l'écriture des archives ZIP.

## Développement

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # site statique dans dist/
```

Le site construit est un dossier de fichiers statiques : n'importe quel
hébergement statique convient.

## Licence

AGPL-3.0, comme MuPDF dont le projet dépend.
