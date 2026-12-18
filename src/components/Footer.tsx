import { useState } from "react";
import Modal from "./Modal";
import LegalMentions from "./LegalMentions";
import PrivacyPolicy from "./PrivacyPolicy";
import TermsOfUse from "./TermsOfUse";

type ModalType = "legal" | "privacy" | "terms" | null;

function Footer() {
  const [modal, setModal] = useState<ModalType>(null);

  const linkClass = "cursor-pointer hover:underline";

  return (
    <>
      <footer className="hidden sm:flex px-6 py-2 bg-neutral-700 text-sm text-white/60 items-center justify-between">
        <span>&copy; 2026 LazyPDF</span>
        <nav className="flex items-center gap-1">
          <span className={linkClass} onClick={() => setModal("legal")}>Mentions l&eacute;gales</span>
          <span>&middot;</span>
          <span className={linkClass} onClick={() => setModal("privacy")}>Confidentialit&eacute;</span>
          <span>&middot;</span>
          <span className={linkClass} onClick={() => setModal("terms")}>CGU</span>
          <span>&middot;</span>
          <a className="hover:underline" href="mailto:lazypdf.contact@proton.me">Contact</a>
        </nav>
      </footer>

      {modal === "legal" && (
        <Modal title="Mentions l&eacute;gales" onClose={() => setModal(null)}>
          <LegalMentions />
        </Modal>
      )}
      {modal === "privacy" && (
        <Modal title="Politique de confidentialit&eacute;" onClose={() => setModal(null)}>
          <PrivacyPolicy />
        </Modal>
      )}
      {modal === "terms" && (
        <Modal title="Conditions G&eacute;n&eacute;rales d'Utilisation" onClose={() => setModal(null)}>
          <TermsOfUse />
        </Modal>
      )}
    </>
  );
}

export default Footer;
