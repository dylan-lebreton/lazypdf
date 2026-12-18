import { create } from "zustand";

const WORD_TYPES = [
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
];

// The pending question, if any: answering it resolves the promise below.
const useWordConfirm = create<{ answer: ((accepted: boolean) => void) | null }>(() => ({ answer: null }));

// Before Word files are added, ask the user to confirm the conversion: it
// downloads a large tool and its result is approximate. Returns the files to
// add: all of them if accepted, the non-Word ones if declined.
export async function confirmWordFiles(files: File[]): Promise<File[]> {
  if (!files.some((file) => WORD_TYPES.includes(file.type))) return files;
  const accepted = await new Promise<boolean>((resolve) => useWordConfirm.setState({ answer: resolve }));
  return accepted ? files : files.filter((file) => !WORD_TYPES.includes(file.type));
}

function WordConfirm() {
  const answer = useWordConfirm((s) => s.answer);
  if (!answer) return null;

  const reply = (accepted: boolean) => {
    useWordConfirm.setState({ answer: null });
    answer(accepted);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onMouseDown={() => reply(false)}>
      <div
        className="bg-white rounded-lg shadow-xl flex flex-col max-w-lg w-full mx-4 max-h-[80vh]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-neutral-200">
          <h2 className="text-lg font-semibold text-neutral-800">Convertir un document Word ?</h2>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 text-sm text-neutral-700 leading-relaxed">
          <p>
            Pour être ajouté, un document Word doit d'abord être converti en PDF. La conversion se fait sur votre
            appareil : le document n'est envoyé nulle part.
          </p>
          <ul className="list-disc pl-5 mt-3 space-y-2">
            <li>
              Un outil de conversion d'environ <strong>21 Mo</strong> doit être téléchargé la première fois. Cela peut
              prendre du temps selon votre connexion.
            </li>
            <li>
              Le résultat peut <strong>différer du document d'origine</strong> : mise en page, polices, et parfois du
              contenu manquant. Vérifiez les pages obtenues.
            </li>
          </ul>
          <p className="mt-3">
            Si vous le pouvez, exportez plutôt votre document en PDF depuis Word (Fichier &gt; Enregistrer sous &gt;
            PDF), puis ajoutez ce PDF : le résultat sera fidèle.
          </p>
        </div>
        <div className="px-5 py-3 border-t border-neutral-200 flex justify-end gap-2">
          <button
            className="px-4 py-1.5 text-sm rounded border border-neutral-300 text-neutral-700 hover:bg-neutral-100 cursor-pointer"
            onClick={() => reply(false)}
          >
            Annuler
          </button>
          <button
            className="px-4 py-1.5 text-sm rounded bg-neutral-700 text-white hover:bg-neutral-800 cursor-pointer"
            onClick={() => reply(true)}
          >
            Convertir
          </button>
        </div>
      </div>
    </div>
  );
}

export default WordConfirm;
