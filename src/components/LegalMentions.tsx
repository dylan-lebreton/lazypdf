function LegalMentions() {
  return (
    <>
      <h3 className="font-semibold text-neutral-900 mt-0 mb-2">Éditeur</h3>
      <p>
        Le site LazyPDF, accessible à l'adresse lazypdf.net, est édité à titre non professionnel par Dylan LEBRETON,
        personne physique, conformément à la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l'économie
        numérique (LCEN).
      </p>
      <p className="mt-2">Directeur de la publication : Dylan LEBRETON</p>
      <p className="mt-2">
        Comme le prévoit la LCEN pour les éditeurs agissant à titre non professionnel, l'éditeur a communiqué ses
        éléments d'identification personnelle à son prestataire d'hébergement.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Hébergement</h3>
      <p>Le site est hébergé par l'intermédiaire des services de :</p>
      <p className="mt-2">
        Cloudflare, Inc.<br />
        101 Townsend Street<br />
        San Francisco, CA 94107, États-Unis<br />
        https://www.cloudflare.com
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Propriété intellectuelle</h3>
      <p>
        Le code source du site est un logiciel libre, publié par Dylan LEBRETON sous la licence GNU Affero General
        Public License, version 3 (AGPL-3.0). Il peut être consulté, réutilisé et modifié dans les conditions de cette
        licence, à l'adresse https://github.com/dylan-lebreton/lazypdf.
      </p>
      <p className="mt-2">
        Le site s'appuie sur des logiciels libres tiers, notamment MuPDF (Artifex Software, Inc.), distribué sous la
        même licence AGPL-3.0. Chacun reste soumis à sa propre licence.
      </p>
      <p className="mt-2">
        Le nom « LazyPDF », le logo et les textes du site ne sont pas couverts par cette licence. Ils restent la
        propriété de Dylan LEBRETON, conformément aux articles L.111-1 et suivants du Code de la propriété
        intellectuelle.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Limitation de responsabilité</h3>
      <p>Le service est fourni « en l'état », sans garantie d'aucune sorte.</p>
      <p className="mt-2">
        Les fichiers ouverts par les utilisateurs sont traités dans leur navigateur, sur leur propre appareil. Ils ne
        sont transmis ni à l'éditeur ni à l'hébergeur. L'éditeur n'a donc aucun accès à ces fichiers, ne peut ni les
        consulter ni les restituer, et décline toute responsabilité en cas de perte de données, d'altération de
        fichiers ou d'indisponibilité temporaire du service.
      </p>
      <p className="mt-2">
        Il est recommandé aux utilisateurs de conserver une copie de leurs fichiers originaux avant tout traitement.
      </p>
      <p className="mt-2">
        Le site peut contenir des liens hypertextes vers des sites tiers. L'éditeur n'exerce aucun contrôle sur ces
        sites et décline toute responsabilité les concernant.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Droit applicable et juridiction</h3>
      <p>
        Les présentes mentions légales sont régies par le droit français. En cas de litige, et à défaut de résolution
        amiable, les tribunaux français seront seuls compétents.
      </p>

      <h3 className="font-semibold text-neutral-900 mt-5 mb-2">Contact</h3>
      <p>
        Pour toute question relative au site ou aux présentes mentions légales, vous pouvez nous contacter par e-mail
        à l'adresse lazypdf.contact@proton.me.
      </p>

      <p className="mt-4 text-xs text-neutral-400">Dernière mise à jour : décembre 2026</p>
    </>
  );
}

export default LegalMentions;
