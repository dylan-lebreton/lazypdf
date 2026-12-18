interface ModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

function Modal({ title, onClose, children }: ModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onMouseDown={onClose}>
      <div
        className="bg-white rounded-lg shadow-xl flex flex-col max-w-2xl w-full mx-4 max-h-[80vh]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200">
          <h2 className="text-lg font-semibold text-neutral-800">{title}</h2>
          <button
            className="text-neutral-400 hover:text-neutral-600 cursor-pointer text-xl leading-none"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 text-sm text-neutral-700 leading-relaxed">
          {children}
        </div>
        <div className="px-5 py-3 border-t border-neutral-200 flex justify-end">
          <button
            className="px-4 py-1.5 text-sm rounded bg-neutral-500 text-white hover:bg-neutral-600 cursor-pointer"
            onClick={onClose}
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}

export default Modal;
