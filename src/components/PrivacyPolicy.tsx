function PrivacyPolicy() {
  return (
    <>
      <p>
        La présente politique de confidentialité a pour objet d'informer les utilisateurs du site LazyPDF, accessible
        à l'adresse lazypdf.net (ci-après « le Site »), sur la manière dont leurs données sont traitées, conformément
        au Règlement (UE) 2016/679 du 27 avril 2016 relatif à la protection des données à caractère personnel (RGPD)
        et à la loi n° 78-17 du 6 janvier 1978 modifiée relative à l'informatique, aux fichiers et aux libertés.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Responsable du traitement</h3>
      <p>Dylan LEBRETON, personne physique, éditeur du site LazyPDF.</p>
      <p className="mt-2">
        Pour exercer vos droits ou pour toute question relative à la présente politique, vous pouvez nous contacter
        par e-mail à l'adresse lazypdf.contact@proton.me.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Vos fichiers ne quittent pas votre appareil</h3>
      <p>
        Les fichiers (PDF, images) que vous ouvrez sur le Site sont lus et transformés dans votre navigateur, sur
        votre propre appareil. Ils ne sont transmis ni à l'éditeur, ni à l'hébergeur, ni à aucun tiers. L'éditeur ne
        collecte donc ni vos fichiers, ni leur nom, ni leur contenu, et n'a aucun moyen technique d'y accéder.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Données enregistrées sur votre appareil</h3>
      <p>
        Pour fonctionner, le Site enregistre des informations dans votre navigateur. Elles restent sur votre appareil
        et ne sont jamais transmises.
      </p>
      <p className="mt-2">
        <strong>Session de travail</strong> — Les pages de vos fichiers, leurs miniatures et l'historique
        d'annulation sont conservés dans le stockage local de votre navigateur (IndexedDB) pendant votre session de
        travail, ce qui permet de la retrouver après un rechargement de la page. Un identifiant de session technique
        et aléatoire est conservé dans le sessionStorage. Ces données sont effacées lorsque vous cliquez sur
        « Réinitialiser » ; après la fermeture de l'onglet, elles sont effacées automatiquement à votre visite
        suivante du Site. Vous pouvez aussi les effacer à tout moment en supprimant les données du Site dans les
        réglages de votre navigateur.
      </p>
      <p className="mt-2">
        <strong>Préférences d'affichage</strong> — Le nombre de colonnes de la grille est conservé dans le
        sessionStorage et supprimé à la fermeture de l'onglet. Le fait d'avoir fermé le bandeau d'information est
        conservé dans le localStorage.
      </p>
      <p className="mt-2">
        Ces enregistrements sont strictement nécessaires à la fourniture du service que vous demandez. À ce titre, ils
        sont exemptés de consentement, conformément à l'article 82 de la loi Informatique et Libertés.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Données de connexion</h3>
      <p>
        Comme pour tout site internet, l'hébergeur du Site, Cloudflare, traite des données techniques de connexion
        lorsque votre navigateur charge les pages : adresse IP, date et heure, type de navigateur, page demandée. Ces
        données servent à acheminer les pages et à protéger le Site contre les attaques. L'éditeur a accès, depuis
        son compte Cloudflare, à des statistiques de fréquentation et à des données techniques de connexion,
        conservées pour une durée limitée fixée par Cloudflare. L'éditeur ne tient aucun autre journal de connexion.
      </p>
      <p className="mt-2">
        Base légale : intérêt légitime de l'éditeur (article 6.1.f du RGPD) — sécurité et maintenance du service.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Cookies</h3>
      <p>
        Le Site ne dépose aucun cookie et n'utilise aucun traceur, outil d'analyse d'audience ou pixel de suivi.
      </p>
      <p className="mt-2">
        Cloudflare peut déposer des cookies strictement nécessaires à la sécurité et au bon fonctionnement du service
        (protection contre les attaques, gestion du trafic). Ces cookies techniques sont exemptés de consentement
        conformément aux recommandations de la CNIL.
      </p>
      <p className="mt-2">
        En cas d'évolution de ces pratiques, la présente politique sera mise à jour et un mécanisme de recueil du
        consentement sera mis en place.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Partage des données</h3>
      <p>
        Aucune donnée personnelle n'est vendue, cédée, louée ou communiquée à des tiers à des fins commerciales.
      </p>
      <p className="mt-2">
        Le Site utilise les services de Cloudflare, Inc. en tant qu'hébergeur, réseau de diffusion de contenu (CDN)
        et proxy de sécurité. Cloudflare peut traiter certaines données de connexion (adresse IP, en-têtes HTTP) dans
        le cadre de la fourniture de ses services. Politique de confidentialité de Cloudflare :
        https://www.cloudflare.com/privacypolicy/.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Transfert de données hors Union européenne</h3>
      <p>
        L'utilisation des services de Cloudflare peut impliquer un transfert de données de connexion vers les
        États-Unis. Ce transfert est encadré par le EU–U.S. Data Privacy Framework (DPF) et les clauses
        contractuelles types approuvées par la Commission européenne.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Durée de conservation</h3>
      <ul className="list-disc pl-5 mt-2 space-y-1">
        <li>Fichiers : jamais transmis ni conservés par l'éditeur.</li>
        <li>
          Session de travail (sur votre appareil) : jusqu'à la réinitialisation, ou jusqu'à votre visite suivante du
          Site après la fermeture de l'onglet.
        </li>
        <li>Identifiant de session et nombre de colonnes : supprimés à la fermeture de l'onglet du navigateur.</li>
        <li>Fermeture du bandeau d'information : jusqu'à la suppression des données du Site dans votre navigateur.</li>
        <li>Données de connexion : durée limitée, fixée par Cloudflare.</li>
      </ul>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Sécurité</h3>
      <ul className="list-disc pl-5 mt-2 space-y-1">
        <li>Traitement des fichiers sur votre appareil uniquement, sans aucun envoi.</li>
        <li>Chiffrement des échanges avec le Site via HTTPS (TLS).</li>
        <li>Aucun compte, aucun mot de passe, aucune donnée d'identification demandée.</li>
        <li>Code source public, que chacun peut vérifier : https://github.com/dylan-lebreton/lazypdf.</li>
      </ul>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Vos droits</h3>
      <p>Conformément au RGPD et à la loi Informatique et Libertés, vous disposez des droits suivants :</p>
      <ul className="list-disc pl-5 mt-2 space-y-1">
        <li>
          <strong>Droit d'accès</strong> (article 15 du RGPD) : obtenir la confirmation que vos données sont ou ne
          sont pas traitées, et en recevoir une copie.
        </li>
        <li>
          <strong>Droit de rectification</strong> (article 16) : demander la correction de données inexactes ou
          incomplètes.
        </li>
        <li>
          <strong>Droit à l'effacement</strong> (article 17) : demander la suppression de vos données, sous réserve
          des obligations légales de conservation.
        </li>
        <li>
          <strong>Droit à la limitation du traitement</strong> (article 18) : demander la suspension du traitement
          dans certains cas.
        </li>
        <li>
          <strong>Droit à la portabilité</strong> (article 20) : recevoir vos données dans un format structuré,
          couramment utilisé et lisible par machine.
        </li>
        <li>
          <strong>Droit d'opposition</strong> (article 21) : vous opposer au traitement de vos données fondé sur
          l'intérêt légitime.
        </li>
      </ul>
      <p className="mt-2">
        Ces droits portent sur les données de connexion. L'éditeur ne détenant aucun de vos fichiers, il ne peut ni
        vous en fournir une copie ni les supprimer : ils se trouvent uniquement sur votre appareil.
      </p>
      <p className="mt-2">
        Pour exercer l'un de ces droits, contactez-nous par e-mail à l'adresse lazypdf.contact@proton.me. Une réponse
        vous sera apportée dans un délai d'un mois à compter de la réception de la demande. Ce délai peut être
        prolongé de deux mois en cas de demande complexe, conformément à l'article 12.3 du RGPD.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Réclamation auprès de la CNIL</h3>
      <p>
        Si vous estimez que le traitement de vos données ne respecte pas la réglementation en vigueur, vous avez le
        droit d'introduire une réclamation auprès de la Commission Nationale de l'Informatique et des Libertés
        (CNIL) :
      </p>
      <p className="mt-2">
        CNIL — 3 Place de Fontenoy, TSA 80715, 75334 Paris Cedex 07<br />
        Téléphone : 01 53 73 22 22<br />
        Site internet : https://www.cnil.fr
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Modifications</h3>
      <p>
        La présente politique peut être modifiée à tout moment pour tenir compte des évolutions législatives,
        réglementaires ou techniques. La date de dernière mise à jour est indiquée ci-dessous. Il est conseillé aux
        utilisateurs de la consulter régulièrement.
      </p>

      <p className="mt-4 text-xs text-neutral-400">Dernière mise à jour : décembre 2026</p>
    </>
  );
}

export default PrivacyPolicy;
