import React from "react";

export type MobileTab = "files" | "pages" | "tools" | "export";

interface Props {
  active: MobileTab;
  onChange: (tab: MobileTab) => void;
}

function IconFiles() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4a1 1 0 011-1h6l4 4v9a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
      <path d="M11 3v5h5" />
    </svg>
  );
}

function IconPages() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.5" y="2.5" width="6" height="6" rx="1" />
      <rect x="11.5" y="2.5" width="6" height="6" rx="1" />
      <rect x="2.5" y="11.5" width="6" height="6" rx="1" />
      <rect x="11.5" y="11.5" width="6" height="6" rx="1" />
    </svg>
  );
}

function IconTools() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 14.5l7.5-7.5" />
      <circle cx="15" cy="5" r="2.5" />
      <path d="M5 17.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
    </svg>
  );
}

function IconExport() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 3v9" />
      <path d="M7 9l3 3 3-3" />
      <path d="M3 14v2a1 1 0 001 1h12a1 1 0 001-1v-2" />
    </svg>
  );
}

const TABS: { id: MobileTab; label: string; Icon: () => React.ReactElement }[] = [
  { id: "files",  label: "Fichiers", Icon: IconFiles  },
  { id: "pages",  label: "Pages",    Icon: IconPages  },
  { id: "tools",  label: "Outils",   Icon: IconTools  },
  { id: "export", label: "Exporter", Icon: IconExport },
];

export default function BottomNav({ active, onChange }: Props) {
  return (
    <nav className="flex border-t border-neutral-200 bg-white shrink-0">
      {TABS.map(({ id, label, Icon }) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          className={`flex-1 flex flex-col items-center justify-center py-2 gap-1 text-xs cursor-pointer transition-colors ${
            active === id
              ? "text-neutral-900 border-t-2 border-neutral-700 -mt-px bg-neutral-50"
              : "text-neutral-400 hover:text-neutral-600"
          }`}
        >
          <Icon />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
