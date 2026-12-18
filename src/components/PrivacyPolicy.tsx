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

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Données collectées et finalités</h3>
      <p>
        <strong>Fichiers importés par l'utilisateur</strong> — Les fichiers (PDF, images) importés sur le Site sont
        stockés temporairement sur nos serveurs pour la seule exécution du service demandé (rotation, compression,
        redimensionnement, ajout de filigrane, réorganisation de pages, export). Les fichiers sont automatiquement et
        définitivement supprimés au plus tard vingt-quatre (24) heures après leur importation. Aucun fichier n'est
        conservé de manière permanente. L'éditeur n'accède pas au contenu des fichiers traités. Base légale :
        exécution du service demandé par l'utilisateur (article 6.1.b du RGPD).
      </p>
      <p className="mt-2">
        <strong>Jeton de session</strong> — Lors de votre première utilisation, un jeton de session anonyme est
        généré pour associer vos fichiers à votre session de travail. Ce jeton ne contient aucune donnée personnelle
        (uniquement un identifiant technique aléatoire et un horodatage de création). Il est stocké dans le
        sessionStorage de votre navigateur et est automatiquement supprimé à la fermeture de l'onglet. Le
        sessionStorage n'est pas un cookie au sens de la directive 2002/58/CE (directive ePrivacy) et ne nécessite pas
        de consentement. Base légale : exécution du service (article 6.1.b du RGPD).
      </p>
      <p className="mt-2">
        <strong>Préférences d'affichage</strong> — Le Site utilise le sessionStorage du navigateur pour conserver
        vos préférences d'affichage (nombre de colonnes de la grille). Ces données sont stockées uniquement dans
        votre navigateur, ne sont jamais transmises au serveur, et sont automatiquement supprimées à la fermeture de
        l'onglet.
      </p>
      <p className="mt-2">
        <strong>Données de connexion</strong> — Le serveur et le prestataire Cloudflare enregistrent des journaux
        techniques (logs) pouvant contenir l'adresse IP, la date et l'heure de connexion, le type de navigateur et la
        page demandée. Ces journaux sont conservés pour des raisons de sécurité et de diagnostic technique, pour une
        durée maximale de 12 mois, conformément aux recommandations de la CNIL. Base légale : intérêt légitime de
        l'éditeur (article 6.1.f du RGPD) — sécurité et maintenance du service.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Cookies</h3>
      <p>Le Site ne dépose aucun cookie et n'utilise aucun traceur, outil d'analyse d'audience ou pixel de suivi.</p>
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
        Le Site utilise les services de Cloudflare, Inc. en tant que réseau de diffusion de contenu (CDN) et proxy de
        sécurité. Cloudflare peut traiter certaines données de connexion (adresse IP, en-têtes HTTP) dans le cadre de
        la fourniture de ses services. Politique de confidentialité de Cloudflare :
        https://www.cloudflare.com/privacypolicy/.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Transfert de données hors Union européenne</h3>
      <p>
        L'utilisation des services de Cloudflare peut impliquer un transfert de données vers les États-Unis. Ce
        transfert est encadré par le EU–U.S. Data Privacy Framework (DPF) et les clauses contractuelles types
        approuvées par la Commission européenne.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Durée de conservation</h3>
      <ul className="list-disc pl-5 mt-2 space-y-1">
        <li>Fichiers importés : supprimés automatiquement et définitivement au plus tard 24 heures après importation.</li>
        <li>Jeton de session : supprimé automatiquement à la fermeture de l'onglet du navigateur.</li>
        <li>Préférences d'affichage : supprimées automatiquement à la fermeture de l'onglet du navigateur.</li>
        <li>Journaux de connexion (logs serveur) : 12 mois maximum.</li>
      </ul>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Sécurité</h3>
      <p>
        L'éditeur met en œuvre des mesures techniques et organisationnelles appropriées pour protéger vos données :
      </p>
      <ul className="list-disc pl-5 mt-2 space-y-1">
        <li>Chiffrement des échanges via HTTPS (TLS).</li>
        <li>Suppression automatique et programmée des fichiers après traitement.</li>
        <li>Identifiants de session aléatoires et non prédictibles (UUID v4).</li>
        <li>Limitation du débit des requêtes pour prévenir les abus.</li>
        <li>Aucun accès humain au contenu des fichiers traités.</li>
      </ul>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Vos droits</h3>
      <p>
        Conformément au RGPD et à la loi Informatique et Libertés, vous disposez des droits suivants :
      </p>
      <ul className="list-disc pl-5 mt-2 space-y-1">
        <li>Droit d'accès (article 15 du RGPD) : obtenir la confirmation que vos données sont ou ne sont pas traitées, et en recevoir une copie.</li>
        <li>Droit de rectification (article 16) : demander la correction de données inexactes ou incomplètes.</li>
        <li>Droit à l'effacement (article 17) : demander la suppression de vos données, sous réserve des obligations légales de conservation.</li>
        <li>Droit à la limitation du traitement (article 18) : demander la suspension du traitement dans certains cas.</li>
        <li>Droit à la portabilité (article 20) : recevoir vos données dans un format structuré, couramment utilisé et lisible par machine.</li>
        <li>Droit d'opposition (article 21) : vous opposer au traitement de vos données fondé sur l'intérêt légitime.</li>
      </ul>
      <p className="mt-2">
        Pour exercer l'un de ces droits, contactez-nous par e-mail à l'adresse lazypdf.contact@proton.me.
        Une réponse vous sera apportée dans un délai d'un mois à compter de la réception de la demande. Ce délai peut
        être prolongé de deux mois en cas de demande complexe, conformément à l'article 12.3 du RGPD.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Réclamation auprès de la CNIL</h3>
      <p>
        Si vous estimez que le traitement de vos données ne respecte pas la réglementation en vigueur, vous avez le
        droit d'introduire une réclamation auprès de la Commission Nationale de l'Informatique et des Libertés (CNIL) :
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

      <p className="mt-4 text-xs text-neutral-400">Dernière mise à jour : mars 2026</p>
    </>
  );
}

export default PrivacyPolicy;
